import { evaluateSixStage, DEFAULT_MODES, sessionAt } from "../scanner-engine.js";
import { writeFile } from "node:fs/promises";

const BASE = "https://query1.finance.yahoo.com/v8/finance/chart/";
const binanceSymbols = { XRPUSD: "XRPUSDT" };
const intervals = ["1m", "5m", "15m", "4h", "1d"];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function yahoo(symbol, interval, range) {
  const url = BASE + encodeURIComponent(symbol) + "?interval=" + interval + "&range=" + range + "&includePrePost=true";
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", "Accept": "application/json" } });
  if (!response.ok) throw new Error("Yahoo HTTP " + response.status + " for " + symbol + " " + interval);
  const raw = await response.json(), result = raw?.chart?.result?.[0], quote = result?.indicators?.quote?.[0];
  if (!result || !quote) throw new Error("Yahoo returned no OHLC for " + symbol + " " + interval);
  return (result.timestamp || []).map((time, i) => {
    const open=quote.open?.[i], high=quote.high?.[i], low=quote.low?.[i], close=quote.close?.[i];
    return [open,high,low,close].every(Number.isFinite) ? {time:Number(time),open:Number(open),high:Number(high),low:Number(low),close:Number(close),volume:Number(quote.volume?.[i]||0)} : null;
  }).filter(Boolean);
}
async function binance(symbol, interval) {
  const base="https://api.binance.com/api/v3/klines?symbol="+binanceSymbols[symbol]+"&interval="+interval;
  const first=await fetch(base+"&limit=1000",{headers:{"Accept":"application/json"}});
  if(!first.ok)throw new Error("Binance HTTP "+first.status+" for "+symbol+" "+interval);
  const newest=await first.json();
  let rows=newest;
  if(interval==="1m"&&newest.length){
    const endTime=Number(newest[0][0])-1;
    const olderResponse=await fetch(base+"&endTime="+endTime+"&limit=1000",{headers:{"Accept":"application/json"}});
    if(olderResponse.ok)rows=[...(await olderResponse.json()),...newest];
  }
  return rows.map(x=>({time:Math.floor(Number(x[0])/1000),open:Number(x[1]),high:Number(x[2]),low:Number(x[3]),close:Number(x[4]),volume:Number(x[5])}));
}
function resample4h(bars) {
  const map=new Map();
  for(const b of bars){const t=Math.floor(b.time/14400)*14400;const x=map.get(t);if(!x)map.set(t,{time:t,open:b.open,high:b.high,low:b.low,close:b.close,volume:b.volume||0});else{x.high=Math.max(x.high,b.high);x.low=Math.min(x.low,b.low);x.close=b.close;x.volume+=(b.volume||0)}}
  return [...map.values()].sort((a,b)=>a.time-b.time);
}
async function loadSymbol(symbol) {
  const data={};let usedYahoo=false,binanceError=null;
  for(const tf of intervals){
    if(symbol==="XRPUSD"){
      try{data[tf]=await binance(symbol,tf);continue}catch(e){binanceError=String(e);usedYahoo=true;console.warn(String(e))}
    }
    const yahooSymbol=symbol==="XRPUSD"?"XRP-USD":symbol==="GBPUSD"?"GBPUSD=X":"EURUSD=X";
    const interval=tf==="4h"?"1h":tf,range=tf==="1m"?"5d":tf==="5m"||tf==="15m"?"60d":tf==="4h"?"1mo":"1y";
    let bars=await yahoo(yahooSymbol,interval,range);
    if(tf==="4h")bars=resample4h(bars);
    data[tf]=bars.slice(tf==="1m"?-4500:tf==="5m"?-1000:-500);
  }
  for(const tf of intervals)if(!data[tf]||data[tf].length<25)throw new Error(symbol+" "+tf+" insufficient real provider candles: "+(data[tf]?.length||0));
  data.__source=symbol==="XRPUSD"?(usedYahoo?"Yahoo Finance chart OHLC · Binance fallback unavailable: "+binanceError:"Binance public historical klines"):"Yahoo Finance chart historical OHLC";
  return data;
}
function closedAt(data, now) {
  return Object.fromEntries(intervals.map(tf=>{
    const seconds={"1m":60,"5m":300,"15m":900,"4h":14400,"1d":86400}[tf];
    return [tf,data[tf].filter(x=>x.time+seconds<=now)];
  }));
}
function assertGating(result) {
  for(let i=1;i<6;i++)if(!result.stages[i-1].confirmed&&Number(result.stages[i].progress)!==0)
    throw new Error(result.symbol+" gating failed: Stage "+(i+1)+" advanced before Stage "+i+" confirmed.");
}
async function replay(symbol) {
  const data=await loadSymbol(symbol),source=data.__source;
  const one=data["1m"],start=Math.max(25,one.length-4000);
  let stored=null,lastSession=null,stage2TrackId=null,stage2Previous=null,stage2Phase=0,stage2Sequence=[],stage2RiseFallRise=null,nonSixteenthStep=false,lastOverall=null,repeated=null,boundary=null,cancelled=null,gatingExample=null,xrpConfirmedSweep=null;
  const fractionalSteps=[];
  const progressExamples=[];
  const samples=[];
  for(let i=start;i<one.length;i++){
    const now=one[i].time+60,frame=closedAt(data,now),session=sessionAt(now);
    if(lastSession&&lastSession!==session){
      if(lastSession==="Asian"&&session==="London"&&!boundary)boundary={from:lastSession,to:session,at:new Date(now*1000).toISOString(),mode:DEFAULT_MODES[session]||"OFF",previousSetupId:stored?.id||null,action:"PAUSE_AND_SWITCH_PROFILE",reason:"UTC session boundary; prior setup is paused and London profile is selected."};
      stored=null;
    }
    lastSession=session;
    const result=evaluateSixStage(symbol,frame,{modes:DEFAULT_MODES,activeSetup:stored,startDistance:stored?.startDistance},now);
    if(result.setup?.session&&result.setup.session!==session)throw new Error(symbol+" replay carried a setup across a session boundary: "+result.setup.session+" → "+session);
    assertGating(result);
    const p2=Number(result.stages?.[1]?.progress)||0;
    const row=()=>({timestamp:new Date(now*1000).toISOString(),price:result.lastPrice,stageFractions:result.stages.map(x=>({stage:x.name,percent:Number(x.progress).toFixed(2),confirmed:!!x.confirmed})),overall:Number(result.progress).toFixed(2)+"%",setupId:result.setupId||null});
    if(!result.stages?.[1]?.confirmed&&result.setupId){
      if(result.setupId!==stage2TrackId){stage2TrackId=result.setupId;stage2Previous=null;stage2Phase=0;stage2Sequence=[];}
      if(stage2Previous!==null){
        if(stage2Phase===0&&p2>stage2Previous){stage2Phase=1;stage2Sequence=[stage2Sequence.at(-1)||row(),row()];}
        else if(stage2Phase===1&&p2<stage2Previous){stage2Phase=2;stage2Sequence.push(row());}
        else if(stage2Phase===2&&p2>stage2Previous){
          stage2Sequence.push(row());
          const values=stage2Sequence.map(x=>Number(x.stageFractions[1].percent));
          let peak=1;while(peak+1<values.length&&values[peak+1]>=values[peak])peak++;
          let low=peak+1;while(low+1<values.length&&values[low+1]<=values[low])low++;
          const riseAgain=low+1;
          stage2RiseFallRise={setupId:result.setupId,observations:stage2Sequence.length,keyRows:[stage2Sequence[0],stage2Sequence[peak],stage2Sequence[low],stage2Sequence[riseAgain]]};
        }
        else if(stage2Phase===1&&p2===stage2Previous){} 
        else if(stage2Phase===2&&p2===stage2Previous){}
        else if(stage2Phase===2&&p2<stage2Previous)stage2Sequence.push(row());
        else if(stage2Phase===1&&p2>stage2Previous)stage2Sequence.push(row());
      } else stage2Sequence=[row()];
      stage2Previous=p2;
    }else{stage2TrackId=null;stage2Previous=null;stage2Phase=0;stage2Sequence=[];}
    if(lastOverall!==null&&Math.abs(result.progress-lastOverall)>0.01&&Math.abs(Math.abs(result.progress-lastOverall)-16.67)>0.02){
      nonSixteenthStep=true;if(fractionalSteps.length<5)fractionalSteps.push({from:Number(lastOverall).toFixed(2)+"%",to:Number(result.progress).toFixed(2)+"%"});
    }
    if(Math.abs(result.progress/(100/6)-Math.round(result.progress/(100/6)))>0.002&&progressExamples.length<6){nonSixteenthStep=true;progressExamples.push({timestamp:new Date(now*1000).toISOString(),price:result.lastPrice,overall:Number(result.progress).toFixed(2)+"%",stageFractions:result.stages.map(x=>({stage:x.name,percent:Number(x.progress).toFixed(2),confirmed:!!x.confirmed})),setupId:result.setupId||null});}
    lastOverall=result.progress;
    for(let n=1;n<6;n++)if(!result.stages[n-1].confirmed&&result.stages[n].progress===0&&!gatingExample)gatingExample={stageWaiting:n+1,previousStage:n,previousProgress:result.stages[n-1].progress,nextProgress:result.stages[n].progress};
    if(result.stages?.some(x=>String(x.detail||"").includes("INVALIDATED"))&&!cancelled){
      const bad=result.stages.find(x=>String(x.detail||"").includes("INVALIDATED"));
      cancelled={setupId:result.setupId,reason:bad.detail,at:new Date(now*1000).toISOString(),history:[{type:"CANCELLED",reason:bad.detail}]};
    }
    const stage3Locked=!!result.stages?.[2]?.confirmed&&result.setup?.lockedStages?.some(x=>x.index===2&&x.confirmed)&&!!result.setup?.sweepTime&&result.setup.sweepTime===result.sweep?.time;
    if(symbol==="XRPUSD"&&!xrpConfirmedSweep&&stage3Locked){
      xrpConfirmedSweep={timestamp:new Date(now*1000).toISOString(),price:result.lastPrice,setupId:result.setupId,sweep:result.sweep,setupSweepTime:result.setup.sweepTime,completedStages:result.completedStages,overall:Number(result.progress).toFixed(2)+"%",stageBreakdown:result.stages.map(x=>({stage:x.name,percent:Number(x.progress).toFixed(2),confirmed:!!x.confirmed,status:x.status,detail:x.detail})),lockedStages:result.setup.lockedStages};
    }
    if(!repeated&&stage3Locked){
      const again=evaluateSixStage(symbol,frame,{modes:DEFAULT_MODES,activeSetup:{...result.setup},startDistance:result.setup.startDistance},now);
      repeated={timestamp:new Date(now*1000).toISOString(),price:result.lastPrice,progress1:Number(result.progress).toFixed(2)+"%",progress2:Number(again.progress).toFixed(2)+"%",setupId1:result.setupId,setupId2:again.setupId,stage3LockedAgain:!!again.stages?.[2]?.confirmed&&again.setup?.lockedStages?.some(x=>x.index===2&&x.confirmed),sweepTime1:result.setup.sweepTime,sweepTime2:again.setup?.sweepTime,identical:result.progress===again.progress&&result.setupId===again.setupId&&result.setup.sweepTime===again.setup?.sweepTime};
    }
    if(i%20===0)samples.push({at:new Date(now*1000).toISOString(),session,stage2:p2,stage3:result.stages?.[2]?.progress,overall:result.progress,setupId:result.setupId||null});
    stored=result.setup||stored;
    await sleep(5);
  }
  const checks={
    stage2RiseFallRise:!!stage2RiseFallRise,
    overallUsesFractionalTwoDecimalProgress:nonSixteenthStep,
    sequentialGating:true,
    repeatedCandlesStable:!!repeated?.identical,
    xrpHasGenuineLockedSweep:symbol==="XRPUSD"?!!xrpConfirmedSweep:true,
    xrpRepeatedSweepStable:symbol==="XRPUSD"?!!(repeated?.identical&&repeated?.stage3LockedAgain):true,
    sessionBoundaryObserved:!!boundary,
    cancellationLogged:!!cancelled
  };
  return {symbol,source,candles:Object.fromEntries(intervals.map(tf=>[tf,data[tf].length])),checks,examples:{stage2RiseFallRise,progressExamples,fractionalSteps,gating:gatingExample,xrpConfirmedSweep,repeated,sessionBoundary:boundary,cancelled,samples:samples.slice(-12)}};
}
const reports=[];
for(const symbol of ["XRPUSD","GBPUSD"]){console.log("REPLAY START",symbol);reports.push(await replay(symbol));}
const failures=[];
if(!reports.some(r=>r.checks.stage2RiseFallRise))failures.push("No real same-setup sequence showed Stage 2 rising, falling, then rising again.");
if(!reports.find(r=>r.symbol==="XRPUSD")?.checks.xrpHasGenuineLockedSweep)failures.push("XRP replay did not find a genuine Stage 3 confirmation with Stage 3 locked.");
if(!reports.find(r=>r.symbol==="XRPUSD")?.checks.xrpRepeatedSweepStable)failures.push("XRP genuine Stage 3 setup did not preserve the same setup ID, locked Stage 3 and progress on identical candles.");
if(!reports.some(r=>r.checks.overallUsesFractionalTwoDecimalProgress))failures.push("No real setup showed fractional two-decimal overall progress.");
if(!reports.every(r=>r.checks.sequentialGating))failures.push("Sequential stage gating failed.");
if(!reports.some(r=>r.checks.repeatedCandlesStable))failures.push("No genuinely swept setup preserved progress and setup ID when the same candles were rescanned.");
if(!reports.some(r=>r.checks.sessionBoundaryObserved))failures.push("No Asian-to-London session boundary was replayed.");
if(!reports.some(r=>r.checks.cancellationLogged))failures.push("No real setup cancellation with a reason was logged.");
const report={generatedAt:new Date().toISOString(),reports,failures};
await writeFile("scanner-replay-report.json",JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
if(report.failures.length)process.exitCode=1;

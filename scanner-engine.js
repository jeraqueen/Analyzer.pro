// Analyzer Pro — New York Opening Range Breakout engine.
// Strategy: first M15 candle (09:30–09:45 America/New_York), M5 close breakout,
// M5 retest, M1 confirmation, structural stop, fixed 2R target, execution gate.
// No liquidity pools, liquidity sweeps, PDH/PDL, session highs/lows, or swing-liquidity logic.
export const STAGE_NAMES = [
  "New York Opening Range (M15)",
  "M5 Breakout Close",
  "M5 Break-and-Retest",
  "M1 Entry Confirmation",
  "Structural Trade Plan",
  "Risk & Execution Validation"
];
export const DEFAULT_MODES = { Asian: "OFF", London: "OFF", "New York": "LIVE" };
export const PROFILE = { "New York": { minRR: 2, sizeMultiplier: 1, minGrade: "B" } };
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : 0));
const avg = (a, fn) => a.length ? a.reduce((s, x) => s + fn(x), 0) / a.length : 0;
const atrOf = bars => avg((bars || []).slice(-14), x => Math.max(Number(x.high)-Number(x.low), Math.abs(Number(x.high)-Number(x.close)), Math.abs(Number(x.low)-Number(x.close))));
const nyFormatter = new Intl.DateTimeFormat("en-GB", { timeZone:"America/New_York", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23" });
const nyParts = seconds => {
  const parts = Object.create(null);
  for (const p of nyFormatter.formatToParts(new Date(Number(seconds)*1000))) if (p.type !== "literal") parts[p.type] = p.value;
  return { day:(parts.year||"0000")+"-"+(parts.month||"00")+"-"+(parts.day||"00"), hour:Number(parts.hour||0), minute:Number(parts.minute||0) };
};
export function sessionAt(seconds) {
  const p = nyParts(seconds);
  return (p.hour > 9 || (p.hour === 9 && p.minute >= 30)) && p.hour < 12 ? "New York" : "Dead zone";
}
const candleAgeSeconds = { "1m":180, "5m":600, "15m":1800 };
const stage = (name, progress, confirmed, detail, timeframe) => ({
  name, progress:confirmed?100:Math.min(99,Math.round(clamp(progress)*100)),
  confirmed:!!confirmed, status:confirmed?"CONFIRMED":progress>0?"BUILDING":"WAITING", detail, timeframe
});
export function calculateProgress(stages) {
  let completedStages=0,currentFraction=0;
  for(let i=0;i<6;i++){
    if(stages[i]?.confirmed) completedStages++;
    else { currentFraction=clamp((Number(stages[i]?.progress)||0)/100); break; }
  }
  return { completedStages, progress:Number(((100/6)*(completedStages+currentFraction)).toFixed(2)) };
}
const validBars = bars => (bars||[]).filter(x=>x&&Number.isFinite(Number(x.time))&&Number.isFinite(Number(x.open))&&Number.isFinite(Number(x.high))&&Number.isFinite(Number(x.low))&&Number.isFinite(Number(x.close))).sort((a,b)=>a.time-b.time);
const fmt = n => Number(n).toPrecision(8);
const isCompleted = (bar, duration, now) => Number(bar.time)+duration<=now;
function makeResult(symbol, session, mode, stages, extra={}) {
  const p=calculateProgress(stages);
  return { ...extra, symbol,session,mode,status:extra.status||"MONITORING",
    direction:extra.planReady?extra.direction:"WAIT",setupDirection:extra.direction||"WAIT",
    grade:extra.planReady?"A":stages[2]?.confirmed?"B":"C",
    progress:p.progress,completedStages:p.completedStages,stages,planReady:!!extra.planReady,
    plan:extra.plan||null,alertEligible:!!extra.planReady&&mode==="LIVE",
    lastPrice:extra.lastPrice??null,lastCandleTime:extra.lastCandleTime??null,
    spread:extra.spread??null,reason:extra.reason||"Waiting for the New York opening-range setup.",
    setupId:extra.setupId||null,setup:extra.setup||null,entryZone:extra.entryZone||null,
    entryWindowExpired:!!extra.entryWindowExpired,feedAvailable:extra.feedAvailable!==false };
}
export function evaluateSixStage(symbol, data, stored, nowSeconds=Math.floor(Date.now()/1000)) {
  const d=data||{}, m1=validBars(d["1m"]), m5=validBars(d["5m"]), m15=validBars(d["15m"]);
  const latest=m1.at(-1)||m5.at(-1)||m15.at(-1);
  const live=Number(d.livePrice), liveTime=Number(d.livePriceTime);
  const price=Number.isFinite(live)&&live>0&&liveTime>0&&nowSeconds-liveTime<=90?live:(latest?.close??null);
  const ny=nyParts(nowSeconds), active=sessionAt(nowSeconds)==="New York", sessionName=active?"New York":"Outside ORB", mode=active?"LIVE":"OFF";
  const spreadValue=Number(d.spread??(Number.isFinite(Number(d.ask))&&Number.isFinite(Number(d.bid))?Number(d.ask)-Number(d.bid):NaN));
  const spread=Number.isFinite(spreadValue)&&spreadValue>=0?spreadValue:null;
  const missing=["1m","5m","15m"].filter(tf=>!d[tf]?.length||nowSeconds-Number(d[tf].at(-1).time)>candleAgeSeconds[tf]);
  const stages=STAGE_NAMES.map(n=>stage(n,0,false,"Waiting for the previous stage to confirm.",""));
  if(missing.length){
    stages[0]=stage(STAGE_NAMES[0],0,false,"Feed delayed · missing or stale "+missing.join(", ")+" candles.","M15");
    for(let i=1;i<6;i++) stages[i]=stage(STAGE_NAMES[i],0,false,"LOCKED · opening-range data is unavailable.","");
    return makeResult(symbol,sessionName,mode,stages,{status:"FEED DELAYED",feedAvailable:false,reason:"Stale or missing candles: "+missing.join(", "),lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread});
  }
  const day=ny.day;
  const rangeBar=m15.find(x=>{const p=nyParts(x.time);return p.day===day&&p.hour===9&&p.minute===30&&isCompleted(x,900,nowSeconds);})||null;
  if(!rangeBar){
    const openBar=m15.find(x=>{const p=nyParts(x.time);return p.day===day&&p.hour===9&&p.minute===30;});
    const detail=openBar?"The 09:30–09:45 New York M15 candle is still forming. Do not trade before it closes.":"Waiting for today's first New York M15 candle (09:30–09:45).";
    stages[0]=stage(STAGE_NAMES[0],openBar?0.5:0,false,detail,"M15");
    for(let i=1;i<6;i++) stages[i]=stage(STAGE_NAMES[i],0,false,"LOCKED · the opening range is not complete.","");
    return makeResult(symbol,sessionName,mode,stages,{reason:detail,lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread,setupId:[symbol,day,"ORB-WAIT"].join("|")});
  }
  const rangeHigh=Number(rangeBar.high), rangeLow=Number(rangeBar.low), rangeWidth=rangeHigh-rangeLow;
  const rangeValid=rangeHigh>rangeLow&&rangeLow>0;
  stages[0]=stage(STAGE_NAMES[0],1,rangeValid,"CONFIRMED · first New York M15 candle closed. Opening-range high "+fmt(rangeHigh)+" · low "+fmt(rangeLow)+" · width "+fmt(rangeWidth)+".","M15");
  if(!rangeValid){
    for(let i=1;i<6;i++) stages[i]=stage(STAGE_NAMES[i],0,false,"LOCKED · invalid opening-range candle.","");
    return makeResult(symbol,sessionName,mode,stages,{reason:"Opening-range candle has invalid high/low values.",lastPrice:price,spread});
  }
  const atr5=atrOf(m5), atr1=atrOf(m1);
  const postRangeM5=m5.filter(x=>x.time>=rangeBar.time+900&&isCompleted(x,300,nowSeconds));
  const breakout=postRangeM5.find(x=>Number(x.close)>rangeHigh||Number(x.close)<rangeLow)||null;
  if(!breakout){
    const near=Math.min(Math.abs(Number(price)-rangeHigh),Math.abs(Number(price)-rangeLow));
    stages[1]=stage(STAGE_NAMES[1],near<=Math.max(atr5*0.5,rangeWidth*0.08)?0.45:0,false,"WAIT · require a completed M5 candle to CLOSE above "+fmt(rangeHigh)+" or below "+fmt(rangeLow)+". A wick through the range is not a breakout.","M5");
    for(let i=2;i<6;i++) stages[i]=stage(STAGE_NAMES[i],0,false,"LOCKED · M5 breakout close is not confirmed.","");
    return makeResult(symbol,sessionName,mode,stages,{reason:"Waiting for a confirmed M5 close outside the 09:30–09:45 opening range.",lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:[symbol,day,"ORB",rangeHigh,rangeLow].join("|"),setup:{id:[symbol,day,"ORB",rangeHigh,rangeLow].join("|"),symbol,strategy:"NY_ORB",session:"New York",day,rangeHigh,rangeLow,planReady:false,status:"ACTIVE",updatedAt:nowSeconds}});
  }
  const direction=Number(breakout.close)>rangeHigh?"BUY":"SELL";
  const brokenLevel=direction==="BUY"?rangeHigh:rangeLow;
  stages[1]=stage(STAGE_NAMES[1],1,true,(direction==="BUY"?"BULLISH":"BEARISH")+" BREAKOUT CONFIRMED · completed M5 candle closed "+(direction==="BUY"?"above ":"below ")+fmt(brokenLevel)+" at "+fmt(Number(breakout.close))+".","M5");
  const afterBreak=postRangeM5.filter(x=>x.time>breakout.time);
  const tolerance=Math.max((atr5||rangeWidth*0.05)*0.18,Math.abs(brokenLevel)*0.00002);
  const retest=afterBreak.find(x=>direction==="BUY"
    ?Number(x.low)<=brokenLevel+tolerance&&Number(x.close)>brokenLevel
    :Number(x.high)>=brokenLevel-tolerance&&Number(x.close)<brokenLevel) || null;
  if(!retest){
    const last=afterBreak.at(-1)||m5.at(-1);
    const near=Math.abs(Number(price)-brokenLevel);
    stages[2]=stage(STAGE_NAMES[2],near<=Math.max(tolerance*3,(atr5||tolerance)*0.5)?0.55:0,false,"WAIT · price must return to the broken opening-range boundary and a completed M5 candle must hold beyond it. No chasing the breakout.","M5");
    for(let i=3;i<6;i++) stages[i]=stage(STAGE_NAMES[i],0,false,"LOCKED · M5 retest is not confirmed.","");
    const id=[symbol,day,direction,breakout.time].join("|");
    return makeResult(symbol,sessionName,mode,stages,{direction,reason:"M5 breakout confirmed; waiting for the retest of "+fmt(brokenLevel)+".",lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:id,setup:{id,symbol,direction,strategy:"NY_ORB",session:"New York",day,rangeHigh,rangeLow,breakoutTime:breakout.time,breakoutClose:breakout.close,brokenLevel,planReady:false,status:"ACTIVE",updatedAt:nowSeconds}});
  }
  stages[2]=stage(STAGE_NAMES[2],1,true,"RETEST CONFIRMED · M5 returned to "+fmt(brokenLevel)+" and closed back "+(direction==="BUY"?"above":"below")+" the boundary at "+fmt(Number(retest.close))+".","M5");
  const postRetestM1=m1.filter(x=>x.time>=retest.time+300&&isCompleted(x,60,nowSeconds));
  let confirmation=null;
  for(let i=1;i<postRetestM1.length;i++){
    const c=postRetestM1[i],prev=postRetestM1[i-1];
    const ok=direction==="BUY"?Number(c.close)>Number(c.open)&&Number(c.close)>Number(prev.high):Number(c.close)<Number(c.open)&&Number(c.close)<Number(prev.low);
    if(ok){confirmation=c;break;}
  }
  if(!confirmation){
    const lastM1=m1.at(-1);
    const building=lastM1&& (direction==="BUY"?Number(lastM1.close)>Number(lastM1.open):Number(lastM1.close)<Number(lastM1.open));
    stages[3]=stage(STAGE_NAMES[3],building?0.45:0,false,"WAIT · after the M5 retest, require a completed M1 candle to close in the breakout direction beyond the previous M1 candle's high/low.","M1");
    for(let i=4;i<6;i++) stages[i]=stage(STAGE_NAMES[i],0,false,"LOCKED · M1 confirmation is not complete.","");
    const id=[symbol,day,direction,breakout.time,retest.time].join("|");
    return makeResult(symbol,sessionName,mode,stages,{direction,reason:"M5 retest confirmed; waiting for M1 entry confirmation.",lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:id,entryZone:{low:brokenLevel-tolerance,high:brokenLevel+tolerance,source:"M5 opening-range retest"},setup:{id,symbol,direction,strategy:"NY_ORB",session:"New York",day,rangeHigh,rangeLow,breakoutTime:breakout.time,retestTime:retest.time,brokenLevel,entryZone:{low:brokenLevel-tolerance,high:brokenLevel+tolerance,source:"M5 opening-range retest"},planReady:false,status:"ACTIVE",updatedAt:nowSeconds}});
  }
  stages[3]=stage(STAGE_NAMES[3],1,true,"M1 CONFIRMED · "+(direction==="BUY"?"bullish":"bearish")+" candle closed beyond the previous M1 candle's "+(direction==="BUY"?"high":"low")+". Entry reference "+fmt(Number(confirmation.close))+".","M1");
  const entry=Number(confirmation.close);
  const stopBuffer=Math.max((atr1||atr5||rangeWidth*0.02)*0.12,Math.abs(entry)*0.000015);
  const stop=direction==="BUY"?Number(retest.low)-stopBuffer:Number(retest.high)+stopBuffer;
  const risk=Math.abs(entry-stop),target=direction==="BUY"?entry+2*risk:entry-2*risk;
  const geometryOk=risk>0&&Number.isFinite(entry)&&Number.isFinite(stop)&&Number.isFinite(target)&&((direction==="BUY"&&stop<entry&&target>entry)||(direction==="SELL"&&target<entry&&stop>entry));
  const rr=geometryOk?Math.abs(target-entry)/risk:0;
  const plan=geometryOk?{direction,entry,stopLoss:stop,takeProfit:target,riskReward:rr,sizeMultiplier:1,orderType:"MARKET",entryTime:confirmation.time,timeframe:"M1",targets:[{label:"TP1 · 1R",price:direction==="BUY"?entry+risk:entry-risk,riskReward:1},{label:"TP2 · 1.5R",price:direction==="BUY"?entry+1.5*risk:entry-1.5*risk,riskReward:1.5},{label:"TP3 · 2R",price:target,riskReward:2}]}:null;
  stages[4]=stage(STAGE_NAMES[4],geometryOk?1:0,geometryOk,geometryOk?"PLAN BUILT · entry "+fmt(entry)+" · structural stop beyond M5 retest extreme "+fmt(stop)+" · fixed 2R target "+fmt(target)+".":"REJECTED · structural entry/stop geometry is invalid.","M1");
  const spreadLimit=Math.max((atr1||atr5||0)*0.35,Math.abs(entry)*0.00008);
  const spreadOk=spread===null||spread<=spreadLimit;
  const sessionOk=active;
  const filtersOk=!!plan&&sessionOk&&spreadOk;
  const filterText=(sessionOk?"New York ORB window active":"outside the 09:30–12:00 New York ORB window")+" · "+(spread===null?"broker spread not supplied; verify before execution":spreadOk?"spread within limit":"spread exceeds limit");
  stages[5]=stage(STAGE_NAMES[5],filtersOk?1:geometryOk?0.5:0,filtersOk,filtersOk?"VALIDATED · "+filterText+".":"BLOCKED · "+filterText+". No trade plan is issued until execution conditions pass.","M1");
  const planReady=filtersOk;
  const id=[symbol,day,direction,breakout.time,retest.time,confirmation.time].join("|");
  const entryZone={low:brokenLevel-tolerance,high:brokenLevel+tolerance,source:"M5 opening-range retest"};
  const setup={id,symbol,direction,strategy:"NY_ORB",session:"New York",day,rangeHigh,rangeLow,breakoutTime:breakout.time,breakoutClose:breakout.close,retestTime:retest.time,retestHigh:retest.high,retestLow:retest.low,brokenLevel,confirmationTime:confirmation.time,entryZone,plan:planReady?plan:null,planReady,lockedStages:stages.filter(x=>x.confirmed),lastProgress:calculateProgress(stages).progress,status:planReady?"VALIDATED":"BLOCKED",createdAt:breakout.time,updatedAt:nowSeconds};
  return makeResult(symbol,sessionName,mode,stages,{direction,plan:planReady?plan:null,planReady,status:planReady?"ENTRY READY":active?"MONITORING":"OUTSIDE ORB WINDOW",reason:planReady?"All six ORB stages confirmed. Manual execution only; verify broker spread and position risk.":stages[5].detail,lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:id,setup,entryZone,entryWindowExpired:false});
}

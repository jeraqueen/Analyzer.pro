// Analyzer Pro — Daily Range + New York Breakout & Retest engine.
// Six sequential stages. No liquidity pools, sweeps, OB/FVG, or swing-liquidity logic.
export const STAGE_NAMES = [
  "Daily H4 Opening Range",
  "H1 Breakout Close",
  "H1 Break-and-Retest",
  "Automatic PDH/PDL + Pre-Market References",
  "New York M15 Range + M5 Breakout",
  "M5 Retest → M1 Confirmation · Entry & SL/TP"
];
export const DEFAULT_MODES = { Asian:"OFF", London:"OFF", "New York":"LIVE" };
export const PROFILE = { "New York": { minRR:2, sizeMultiplier:1, minGrade:"B" } };
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(Number(v))?Number(v):0));
const avg=(a,fn)=>a.length?a.reduce((s,x)=>s+fn(x),0)/a.length:0;
const atrOf=bars=>avg((bars||[]).slice(-14),x=>Math.max(Number(x.high)-Number(x.low),Math.abs(Number(x.high)-Number(x.close)),Math.abs(Number(x.low)-Number(x.close))));
const nyFormatter=new Intl.DateTimeFormat("en-GB",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const nyParts=seconds=>{const p=Object.create(null);for(const x of nyFormatter.formatToParts(new Date(Number(seconds)*1000)))if(x.type!=="literal")p[x.type]=x.value;return{day:(p.year||"0000")+"-"+(p.month||"00")+"-"+(p.day||"00"),hour:Number(p.hour||0),minute:Number(p.minute||0)}};
export function sessionAt(seconds){const p=nyParts(seconds);return (p.hour>9||(p.hour===9&&p.minute>=30))&&p.hour<16?"New York":p.hour>=16?"After New York":"Pre-New York";}
const candleAgeSeconds={"1m":180,"5m":600,"15m":1800,"1h":7200};
const stage=(name,progress,confirmed,detail,timeframe)=>({name,progress:confirmed?100:Math.min(99,Math.round(clamp(progress)*100)),confirmed:!!confirmed,status:confirmed?"CONFIRMED":progress>0?"BUILDING":"WAITING",detail,timeframe});
export function calculateProgress(stages){let completedStages=0,currentFraction=0;for(let i=0;i<6;i++){if(stages[i]?.confirmed)completedStages++;else{currentFraction=clamp((Number(stages[i]?.progress)||0)/100);break}}return{completedStages,progress:Number(((100/6)*(completedStages+currentFraction)).toFixed(2))}}
const validBars=bars=>(bars||[]).filter(x=>x&&Number.isFinite(Number(x.time))&&Number.isFinite(Number(x.open))&&Number.isFinite(Number(x.high))&&Number.isFinite(Number(x.low))&&Number.isFinite(Number(x.close))).sort((a,b)=>a.time-b.time);
const completed=(b,d,n)=>Number(b.time)+d<=n;
const fmt=n=>Number(n).toPrecision(8);
const sameDay=(b,day)=>nyParts(b.time).day===day;
function makeResult(symbol,session,mode,stages,extra={}){const p=calculateProgress(stages);return{...extra,symbol,session,mode,status:extra.status||"MONITORING",direction:extra.planReady?extra.direction:"WAIT",setupDirection:extra.direction||"WAIT",grade:extra.planReady?"A":stages[4]?.confirmed?"B":"C",progress:p.progress,completedStages:p.completedStages,stages,planReady:!!extra.planReady,plan:extra.plan||null,alertEligible:!!extra.planReady&&mode==="LIVE",lastPrice:extra.lastPrice??null,lastCandleTime:extra.lastCandleTime??null,spread:extra.spread??null,reason:extra.reason||"Waiting for the daily range breakout-and-retest sequence.",setupId:extra.setupId||null,setup:extra.setup||null,entryZone:extra.entryZone||null,entryWindowExpired:false,feedAvailable:extra.feedAvailable!==false}}
function lockAfter(stages,from,detail){for(let i=from;i<6;i++)stages[i]=stage(STAGE_NAMES[i],0,false,detail,"")}
export function evaluateSixStage(symbol,data,stored,nowSeconds=Math.floor(Date.now()/1000)){
 const d=data||{},m1=validBars(d["1m"]),m5=validBars(d["5m"]),m15=validBars(d["15m"]),h1=validBars(d["1h"]),h4=validBars(d["4h"]);
 const latest=m1.at(-1)||m5.at(-1)||m15.at(-1)||h1.at(-1);
 const live=Number(d.livePrice),liveTime=Number(d.livePriceTime);
 const price=Number.isFinite(live)&&live>0&&liveTime>0&&nowSeconds-liveTime<=90?live:(latest?.close??null);
 const nowNY=nyParts(nowSeconds),inNY=nowNY.hour>9||(nowNY.hour===9&&nowNY.minute>=30),active=inNY&&nowNY.hour<16;
 const sessionName=active?"New York":nowNY.hour>=16?"After New York":"Pre-New York",mode=active?"LIVE":"OFF";
 const spreadValue=Number(d.spread??(Number.isFinite(Number(d.ask))&&Number.isFinite(Number(d.bid))?Number(d.ask)-Number(d.bid):NaN));
 const spread=Number.isFinite(spreadValue)&&spreadValue>=0?spreadValue:null;
 const alignedH4Available=h4.some(b=>{const p=nyParts(b.time);return p.day===nowNY.day&&p.hour===0&&p.minute===0&&completed(b,14400,nowSeconds)});const missing=["1h"].filter(tf=>(!d[tf]?.length||nowSeconds-Number(d[tf].at(-1).time)>candleAgeSeconds[tf])&&!alignedH4Available);
 const stages=STAGE_NAMES.map(n=>stage(n,0,false,"Waiting for the previous stage to confirm.",""));
 if(symbol!=="BTCUSD"&&nowNY.day.endsWith("-12-25")){
  const detail="MARKET CLOSED · Christmas Day in New York. No new FX, index, gold or silver candles are expected today. The scanner will resume from fresh broker/provider candles when the market reopens; no stale candle is being treated as live.";
  for(let i=0;i<6;i++)stages[i]=stage(STAGE_NAMES[i],0,false,detail,i===0?"H4":i===1||i===2?"H1":i===3?"H1/M15":i===4?"M15/M5":"M5/M1");
  return makeResult(symbol,sessionName,"OFF",stages,{status:"MARKET CLOSED",feedAvailable:false,reason:detail,lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread});
 }
 if(missing.length){stages[0]=stage(STAGE_NAMES[0],0,false,"Feed delayed · missing or stale "+missing.join(", ")+" candles.","H1");lockAfter(stages,1,"LOCKED · required market data is unavailable.");return makeResult(symbol,sessionName,mode,stages,{status:"FEED DELAYED",feedAvailable:false,reason:"Stale or missing candles: "+missing.join(", "),lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread})}
 const day=nowNY.day,dayH1=h1.filter(b=>sameDay(b,day)),firstFour=dayH1.filter(b=>{const p=nyParts(b.time);return p.hour>=0&&p.hour<4&&p.minute===0&&completed(b,3600,nowSeconds)}).slice(0,4);
 // Prefer a provider H4 candle only when it opens exactly at 00:00 New York time.
 // Otherwise construct the NY-aligned 00:00–04:00 range from four completed H1 candles.
 const alignedH4=h4.find(b=>{const p=nyParts(b.time);return sameDay(b,day)&&p.hour===0&&p.minute===0&&completed(b,14400,nowSeconds)})||null;
 const h1RangeComplete=firstFour.length===4&&firstFour.every((b,i)=>i===0||b.time===firstFour[i-1].time+3600);
 if(!alignedH4&&!h1RangeComplete){
  const count=firstFour.length,rangeWindowClosed=nowNY.hour>=4;
  // Show genuine elapsed progress for the currently forming NY-aligned H1
  // candle, but only when the provider has supplied that candle. Closed
  // candles remain the only inputs used to confirm the H4 range.
  const formingHour=dayH1.find(b=>{
   const p=nyParts(b.time);
   return nowNY.hour<4&&p.hour===nowNY.hour&&p.minute===0&&!completed(b,3600,nowSeconds);
  })||null;
  // Some free providers omit the still-forming H1 bar. In that case, use
  // fresh, completed M1 candles in the current NY hour to show observed
  // formation progress without pretending that the H1 candle has closed.
  const formingM1=m1.filter(b=>{
   const p=nyParts(b.time);
   return nowNY.hour<4&&p.day===day&&p.hour===nowNY.hour&&completed(b,60,nowSeconds);
  });
  const freshM1=!!m1.length&&nowSeconds-Number(m1.at(-1).time)<=180;
  const elapsedInHour=nowNY.minute*60+new Date(nowSeconds*1000).getUTCSeconds();
  const observedM1Fraction=freshM1?clamp(new Set(formingM1.map(b=>Math.floor(Number(b.time)/60))).size/60,0,0.999):0;
  const formingFraction=formingHour?clamp(elapsedInHour/3600,0,0.999):observedM1Fraction;
  const rangeProgress=clamp((count+formingFraction)/4);
  const formingText=formingHour
   ?" · H1 candle "+(nowNY.hour+1)+" forming "+Math.round(formingFraction*100)+"%"
   :freshM1&&formingM1.length
    ?" · H1 candle "+(nowNY.hour+1)+" forming "+Math.round(formingFraction*100)+"% from "+new Set(formingM1.map(b=>Math.floor(Number(b.time)/60))).size+"/60 fresh M1 candles"
    :" · current H1 candle not yet present in fresh provider data";
  const detail=rangeWindowClosed
   ?"FEED DELAYED · the 00:00–04:00 New York H4 candle has closed, but the provider supplied only "+count+"/4 required H1 candles and no NY-aligned H4 candle. High/low cannot be marked safely until the missing candle data arrives."
   :"BUILDING · NY 00:00–04:00 H4 range. "+count+"/4 H1 candles closed"+(formingHour?formingText:"")+". The live candle contributes display progress only; its high/low is not confirmed until the candle closes.";
  stages[0]=stage(STAGE_NAMES[0],rangeWindowClosed?0:rangeProgress,false,detail,"H1");
  lockAfter(stages,1,"LOCKED · first daily H4 range data is incomplete.");
  return makeResult(symbol,sessionName,mode,stages,{status:rangeWindowClosed?"FEED DELAYED":"MONITORING",feedAvailable:!rangeWindowClosed,reason:detail,lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread,setupId:[symbol,day,"DAILY-RANGE-WAIT"].join("|")});
}
 const rangeHigh=alignedH4?Number(alignedH4.high):Math.max(...firstFour.map(x=>Number(x.high))),rangeLow=alignedH4?Number(alignedH4.low):Math.min(...firstFour.map(x=>Number(x.low)));
 const rangeValid=rangeHigh>rangeLow&&rangeLow>0;
 stages[0]=stage(STAGE_NAMES[0],1,rangeValid,"CONFIRMED · first daily H4 candle closed (00:00–04:00 New York). Resistance "+fmt(rangeHigh)+" · support "+fmt(rangeLow)+". Range source: "+(alignedH4?"NY-aligned H4 candle":"four completed NY-aligned H1 candles")+".","H4");
 if(!rangeValid){lockAfter(stages,1,"LOCKED · invalid daily H4 range.");return makeResult(symbol,sessionName,mode,stages,{reason:"Invalid daily H4 range.",lastPrice:price,spread})}
 const postRangeH1=dayH1.filter(b=>b.time>=firstFour[3].time+3600&&completed(b,3600,nowSeconds));
 const breakout=postRangeH1.find(b=>Number(b.close)>rangeHigh||Number(b.close)<rangeLow)||null;
 if(!breakout){const near=Math.min(Math.abs(Number(price)-rangeHigh),Math.abs(Number(price)-rangeLow));stages[1]=stage(STAGE_NAMES[1],near<=Math.max(atrOf(h1)*.5,(rangeHigh-rangeLow)*.08) ? 0.4 : 0,false,"WAIT · require a completed H1 candle BODY CLOSE above "+fmt(rangeHigh)+" or below "+fmt(rangeLow)+". A wick alone is not a breakout.","H1");lockAfter(stages,2,"LOCKED · H1 breakout close is not confirmed.");return makeResult(symbol,sessionName,mode,stages,{reason:"Waiting for an H1 close outside the daily H4 opening range.",lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:[symbol,day,"H4-RANGE",rangeHigh,rangeLow].join("|"),setup:{id:[symbol,day,"H4-RANGE",rangeHigh,rangeLow].join("|"),symbol,strategy:"BREAK_RETEST",day,rangeHigh,rangeLow,planReady:false,status:"ACTIVE",updatedAt:nowSeconds}})}
 const direction=Number(breakout.close)>rangeHigh?"BUY":"SELL",brokenH4=direction==="BUY"?rangeHigh:rangeLow;
 stages[1]=stage(STAGE_NAMES[1],1,true,(direction==="BUY"?"BULLISH":"BEARISH")+" H1 BREAKOUT · completed H1 candle closed beyond "+fmt(brokenH4)+".","H1");
 const afterBreakH1=postRangeH1.filter(x=>x.time>breakout.time),h1Tol=Math.max(atrOf(h1)*.12,Math.abs(brokenH4)*.00002);
 const h1Retest=afterBreakH1.find(x=>direction==="BUY"?Number(x.low)<=brokenH4+h1Tol&&Number(x.close)>brokenH4:Number(x.high)>=brokenH4-h1Tol&&Number(x.close)<brokenH4)||null;
 if(!h1Retest){
  // Stage 3 progress is continuous, not a fixed 50% proximity flag.
  // It advances as live price approaches the broken H4 boundary from the
  // breakout side; only a completed H1 retest/hold can confirm 100%.
  const retestDistance=direction==="BUY"?Math.max(0,Number(price)-brokenH4):Math.max(0,brokenH4-Number(price));
  const retestProgress=clamp(1-retestDistance/Math.max(h1Tol*3,Number.EPSILON),0,0.95);
  const retestPercent=Math.min(95,Math.round(retestProgress*100));
  const retestDetail=retestPercent>0
   ?"RETEST APPROACH · "+retestPercent+"% · live price is "+fmt(Math.abs(Number(price)-brokenH4))+" from the broken H4 boundary. A completed H1 candle must touch/revisit the level and close back beyond it to confirm."
   :"WAIT · price must approach the broken H4 boundary from the breakout side. A completed H1 candle must revisit the level and hold beyond it to confirm.";
  stages[2]=stage(STAGE_NAMES[2],retestProgress,false,retestDetail,"H1");lockAfter(stages,3,"LOCKED · H1 retest is not confirmed.");const id=[symbol,day,direction,breakout.time].join("|");return makeResult(symbol,sessionName,mode,stages,{direction,reason:"H1 breakout confirmed; waiting for H1 retest of "+fmt(brokenH4)+".",lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:id,setup:{id,symbol,strategy:"BREAK_RETEST",day,direction,rangeHigh,rangeLow,breakoutTime:breakout.time,brokenH4,planReady:false,status:"ACTIVE",updatedAt:nowSeconds}})}
 stages[2]=stage(STAGE_NAMES[2],1,true,"H1 RETEST CONFIRMED · price returned to "+fmt(brokenH4)+" and closed back in the breakout direction. Daily bias: "+direction+".","H1");
 const priorDayKey=[...new Set(h1.map(b=>nyParts(b.time).day).filter(x=>x<day))].sort().at(-1)||null;
 const priorBars=priorDayKey?h1.filter(b=>sameDay(b,priorDayKey)):[];
 const pdh=priorBars.length?Math.max(...priorBars.map(x=>Number(x.high))):null;
 const pdl=priorBars.length?Math.min(...priorBars.map(x=>Number(x.low))):null;
 // Reference levels are context, never a sequential condition. Calculate them
 // whenever candle history permits and keep the strategy moving if unavailable.
 const premarket=m15.filter(b=>{const p=nyParts(b.time);return p.day===day&&(p.hour>4||(p.hour===4&&p.minute>=0))&&(p.hour<9||(p.hour===9&&p.minute<30))&&completed(b,900,nowSeconds)});
 const pmh=premarket.length?Math.max(...premarket.map(x=>Number(x.high))):null;
 const pml=premarket.length?Math.min(...premarket.map(x=>Number(x.low))):null;
 const pmReady=nowNY.hour>9||(nowNY.hour===9&&nowNY.minute>=30);
 const refText=(pdh!==null&&pdl!==null?"PDH "+fmt(pdh)+" · PDL "+fmt(pdl):"PDH/PDL unavailable from current history")
  +" · "+(pmReady&&premarket.length?"Pre-market high "+fmt(pmh)+" · low "+fmt(pml):"Pre-market high/low collecting until 09:29 New York");
 stages[3]=stage(STAGE_NAMES[3],1,true,"AUTO-MARKED · "+refText+". Reference levels are context/targets only and do not block the scanner.","H1/M15");
 const dailySetupId=[symbol,day,direction,breakout.time].join("|");
 if(!active){stages[4]=stage(STAGE_NAMES[4],0,false,"WAIT · New York opening range begins at 09:30 ET (5:30 p.m. EAT in winter; 4:30 p.m. in summer).","M15");lockAfter(stages,5,"LOCKED · waiting for the New York opening range.");return makeResult(symbol,sessionName,mode,stages,{direction,reason:"Daily H4/H1 structure is confirmed. Waiting for the 09:30 New York opening range.",lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread,setupId:dailySetupId,setup:{id:dailySetupId,symbol,strategy:"BREAK_RETEST",session:"New York",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,status:"ACTIVE",planReady:false,updatedAt:nowSeconds}})}
 const intradayMissing=["15m","5m"].filter(tf=>!d[tf]?.length||nowSeconds-Number(d[tf].at(-1).time)>candleAgeSeconds[tf]);
 if(intradayMissing.length){const detail="FEED DELAYED · daily H4 range and H1 structure are retained; waiting for fresh "+intradayMissing.join(" and ")+" candles before evaluating the New York opening range.";stages[4]=stage(STAGE_NAMES[4],0,false,detail,"M15/M5");lockAfter(stages,5,"LOCKED · intraday candles are stale or missing.");return makeResult(symbol,sessionName,mode,stages,{status:"FEED DELAYED",feedAvailable:false,direction,reason:detail,lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread,setupId:dailySetupId,setup:{id:dailySetupId,symbol,strategy:"BREAK_RETEST",session:"New York",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,status:"ACTIVE",planReady:false,updatedAt:nowSeconds}})}
 const opening=m15.find(b=>{const p=nyParts(b.time);return p.day===day&&p.hour===9&&p.minute===30&&completed(b,900,nowSeconds)})||null;
 if(!opening){stages[4]=stage(STAGE_NAMES[4],.25,false,"WAIT · first New York M15 candle (09:30–09:45) is still forming. Do not trade before it closes.","M15");lockAfter(stages,5,"LOCKED · M15 opening range is not complete.");return makeResult(symbol,sessionName,mode,stages,{direction,reason:"Waiting for the 09:30–09:45 New York M15 candle to close.",lastPrice:price,spread})}
 const orHigh=Number(opening.high),orLow=Number(opening.low),orValid=orHigh>orLow;
 if(!orValid){stages[4]=stage(STAGE_NAMES[4],0,false,"REJECTED · invalid first M15 opening-range candle.","M15");lockAfter(stages,5,"LOCKED · invalid M15 range.");return makeResult(symbol,sessionName,mode,stages,{direction,reason:"Invalid New York M15 opening range.",lastPrice:price,spread})}
 const postOpenM5=m5.filter(b=>b.time>=opening.time+900&&completed(b,300,nowSeconds));
 const m5Break=postOpenM5.find(b=>direction==="BUY"?Number(b.close)>orHigh:Number(b.close)<orLow)||null;
 if(!m5Break){const requiredClose=direction==="BUY"?orHigh:orLow;const bestM5=postOpenM5.length?(direction==="BUY"?Math.max(...postOpenM5.map(b=>Number(b.close))):Math.min(...postOpenM5.map(b=>Number(b.close)))):null;const lastM5=postOpenM5.at(-1)||null;const checkedText=lastM5?" · "+postOpenM5.length+" completed M5 candles checked since 09:45 ET · latest close "+fmt(lastM5.close)+" at "+nyFormatter.format(new Date(lastM5.time*1000))+" ET · best close "+fmt(bestM5)+" · "+(direction==="BUY"?"still "+fmt(Math.max(0,requiredClose-bestM5))+" below breakout level":"still "+fmt(Math.max(0,bestM5-requiredClose))+" above breakout level"):" · no completed M5 candles found after 09:45 ET";stages[4]=stage(STAGE_NAMES[4],.5,false,"M15 OPENING RANGE CONFIRMED · high "+fmt(orHigh)+" · low "+fmt(orLow)+". WAIT · require M5 body close "+(direction==="BUY"?"above "+fmt(orHigh):"below "+fmt(orLow))+" in the already-confirmed H1 direction "+direction+checkedText+".","M15/M5");lockAfter(stages,5,"LOCKED · aligned M5 breakout is not confirmed.");return makeResult(symbol,sessionName,mode,stages,{direction,reason:"Waiting for M5 close beyond the New York M15 range, aligned with H1 bias.",lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:[symbol,day,direction,"NY-ORB",orHigh,orLow].join("|"),setup:{symbol,strategy:"BREAK_RETEST",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,orHigh,orLow,status:"ACTIVE",planReady:false,updatedAt:nowSeconds}})}
 const orLevel=direction==="BUY"?orHigh:orLow;
 stages[4]=stage(STAGE_NAMES[4],1,true,"NY M15 RANGE + M5 BREAKOUT CONFIRMED · opening range "+fmt(orLow)+"–"+fmt(orHigh)+"; M5 closed "+(direction==="BUY"?"above ":"below ")+fmt(orLevel)+".","M5");
 const postBreakM5=postOpenM5.filter(x=>x.time>m5Break.time),atr5=atrOf(m5),tol=Math.max((atr5||orHigh-orLow)*.15,Math.abs(orLevel)*.00002);
 const retest=postBreakM5.find(x=>direction==="BUY"?Number(x.low)<=orLevel+tol&&Number(x.close)>orLevel:Number(x.high)>=orLevel-tol&&Number(x.close)<orLevel)||null;
 if(!retest){stages[5]=stage(STAGE_NAMES[5],Math.abs(Number(price)-orLevel)<=tol*3?.4:0,false,"WAIT · price must retest the broken M15 boundary on M5 and close back beyond it. No chasing. SL/TP are calculated only after the retest confirms.","M5");const id=[symbol,day,direction,"NY",m5Break.time].join("|");return makeResult(symbol,sessionName,mode,stages,{direction,reason:"M5 breakout confirmed; waiting for the M5 retest.",lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:id,setup:{id,symbol,strategy:"BREAK_RETEST",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,orHigh,orLow,orLevel,m5BreakTime:m5Break.time,status:"ACTIVE",planReady:false,updatedAt:nowSeconds}})}
 if(!m1.length||nowSeconds-Number(m1.at(-1).time)>candleAgeSeconds["1m"]){const detail="FEED DELAYED · M5 retest is confirmed, but fresh M1 candles are unavailable. No entry can be validated until the M1 confirmation feed recovers.";stages[5]=stage(STAGE_NAMES[5],0,false,detail,"M1");return makeResult(symbol,sessionName,mode,stages,{status:"FEED DELAYED",feedAvailable:false,direction,reason:detail,lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread,setupId:[symbol,day,direction,"NY",m5Break.time,retest.time].join("|"),setup:{symbol,strategy:"BREAK_RETEST",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,orHigh,orLow,orLevel,m5BreakTime:m5Break.time,retestTime:retest.time,status:"ACTIVE",planReady:false,updatedAt:nowSeconds}})}
 const m1AfterRetest=m1.filter(b=>b.time>=retest.time+300&&completed(b,60,nowSeconds));
 let m1Confirmation=null;
 for(let i=1;i<m1AfterRetest.length;i++){const prev=m1AfterRetest[i-1],bar=m1AfterRetest[i];if(direction==="BUY"?Number(bar.close)>Number(prev.high):Number(bar.close)<Number(prev.low))m1Confirmation=bar}
 const structuralBuffer=Math.max((atr5||Math.abs(Number(retest.close))*.0001)*.12,Math.abs(Number(retest.close))*.000015);
 const stop=direction==="BUY"?Number(retest.low)-structuralBuffer:Number(retest.high)+structuralBuffer;
 const signalEntry=Number(m1Confirmation?.close),signalRisk=Math.abs(signalEntry-stop),currentEntry=Number(price);
 const confirmationAge=m1Confirmation?nowSeconds-(Number(m1Confirmation.time)+60):Infinity;
 const confirmationWithinWindow=!!m1Confirmation&&confirmationAge>=0&&confirmationAge<=300;
 const maxEntryDrift=Math.max(signalRisk*.25,Math.abs(signalEntry)*.00002);
 const executionPriceValid=Number.isFinite(currentEntry)&&currentEntry>0&&signalRisk>0&&Math.abs(currentEntry-signalEntry)<=maxEntryDrift;
 const m1ConfirmationFresh=confirmationWithinWindow&&executionPriceValid;
 if(!m1ConfirmationFresh){const confirmationExpired=!!m1Confirmation&&!confirmationWithinWindow;const detail=confirmationExpired?"NO VALID ENTRY · the M1 continuation confirmation is older than five minutes. Waiting for a fresh M1 continuation. Structural M5 stop: "+fmt(stop)+".":m1Confirmation&&!executionPriceValid?"ENTRY TOO FAR · price moved more than 0.25R from the M1 confirmation. Wait for a fresh M5 retest; do not chase. Structural M5 stop: "+fmt(stop)+".":"M5 RETEST CONFIRMED · price held "+fmt(orLevel)+" on the M5 retest. WAIT · require a completed M1 continuation close, then enter only while live price remains within 0.25R of that confirmation. Structural stop remains beyond the M5 retest wick at "+fmt(stop)+".";stages[5]={...stage(STAGE_NAMES[5],0.72,false,detail,"M5/M1"),status:confirmationExpired?"NO VALID ENTRY":m1Confirmation?"ENTRY TOO FAR":"BUILDING"};const id=[symbol,day,direction,"NY",m5Break.time,retest.time].join("|");return makeResult(symbol,sessionName,mode,stages,{direction,status:confirmationExpired?"NO VALID ENTRY":m1Confirmation?"ENTRY TOO FAR":"MONITORING",reason:detail,lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:id,setup:{id,symbol,strategy:"BREAK_RETEST",session:"New York",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,orHigh,orLow,orLevel,m5BreakTime:m5Break.time,retestTime:retest.time,retestHigh:retest.high,retestLow:retest.low,structuralStop:stop,status:confirmationExpired?"NO VALID ENTRY":"ACTIVE",planReady:false,updatedAt:nowSeconds}})}
 const entry=currentEntry,risk=Math.abs(entry-stop),minimumStructuralRisk=Math.max((atr5||0)*.35,Math.abs(entry)*.00002);
 if(!(risk>=minimumStructuralRisk)){const detail="NO ENTRY · structural M5 stop distance is too small for current volatility (risk "+fmt(risk)+"; minimum "+fmt(minimumStructuralRisk)+"). Keep the M5 retest wick as the anchor and wait for a fresh valid setup; do not widen the stop artificially." ;stages[5]={...stage(STAGE_NAMES[5],.9,false,detail,"M5/M1"),status:"INVALID STOP DISTANCE"};const id=[symbol,day,direction,"NY",m5Break.time,retest.time].join("|");return makeResult(symbol,sessionName,mode,stages,{direction,status:"INVALID STOP DISTANCE",reason:detail,lastPrice:price,lastCandleTime:new Date(latest.time*1000).toISOString(),spread,setupId:id,setup:{id,symbol,strategy:"BREAK_RETEST",session:"New York",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,orHigh,orLow,orLevel,m5BreakTime:m5Break.time,retestTime:retest.time,retestHigh:retest.high,retestLow:retest.low,structuralStop:stop,status:"INVALID STOP DISTANCE",planReady:false,updatedAt:nowSeconds}})}
 const targets=[{label:"Pre-market high",price:pmh},{label:"Pre-market low",price:pml},{label:"Previous day high",price:pdh},{label:"Previous day low",price:pdl}].filter(x=>Number.isFinite(Number(x.price))&&(direction==="BUY"?Number(x.price)>entry:Number(x.price)<entry)).map(x=>({...x,riskReward:risk>0?Math.abs(Number(x.price)-entry)/risk:0})).filter(x=>x.riskReward>=2).sort((a,b)=>a.riskReward-b.riskReward);
 const target=targets[0]||{label:"2R structural projection",price:direction==="BUY"?entry+2*risk:entry-2*risk,riskReward:2};
 const geometryOk=risk>0&&!!target&&((direction==="BUY"&&stop<entry&&Number(target.price)>entry)||(direction==="SELL"&&stop>entry&&Number(target.price)<entry));
 const plan=geometryOk?{direction,entry,stopLoss:stop,takeProfit:Number(target.price),riskReward:target.riskReward,sizeMultiplier:1,orderType:"MARKET",entryTime:m1Confirmation.time,timeframe:"M1",confirmationTime:m1Confirmation.time,retestTime:retest.time,stopTimeframe:"M5",targetReference:target.label,targets:[{label:"TP1 · 1R",price:direction==="BUY"?entry+risk:entry-risk,riskReward:1},{label:"TP2 · 1.5R",price:direction==="BUY"?entry+1.5*risk:entry-1.5*risk,riskReward:1.5},{label:"TP3 · "+target.label,price:Number(target.price),riskReward:target.riskReward}]}:null;
 const spreadLimit=Math.max((atrOf(m1)||atr5)*.35,Math.abs(entry)*.00008),spreadOk=stored?.historicalReplay===true||spread===null||spread<=spreadLimit,filtersOk=!!plan&&(stored?.historicalReplay===true||active)&&spreadOk;
 stages[5]=stage(STAGE_NAMES[5],filtersOk?1:geometryOk?0.9:0.8,filtersOk,filtersOk?"VALIDATED · M5 retest held and M1 continuation candle confirmed. Entry "+fmt(entry)+" · structural M5 stop "+fmt(stop)+" · TP "+fmt(target.price)+" at "+target.label+" ("+target.riskReward.toFixed(2)+"R).":"BLOCKED · "+(!target?"no PDH/PDL or pre-market target offers at least 2R from the structural stop":!spreadOk?"broker spread unavailable or above execution limit":"New York execution window is closed")+". M1 confirmation: "+new Date(m1Confirmation.time*1000).toISOString()+". No trade plan is issued until all filters pass.","M5/M1");
 const planReady=filtersOk,id=[symbol,day,direction,"NY",m5Break.time,retest.time,m1Confirmation.time].join("|");
 const setup={id,symbol,strategy:"BREAK_RETEST",session:"New York",day,direction,rangeHigh,rangeLow,brokenH4,breakoutTime:breakout.time,h1RetestTime:h1Retest.time,pdh,pdl,pmh,pml,orHigh,orLow,orLevel,m5BreakTime:m5Break.time,retestTime:retest.time,retestHigh:retest.high,retestLow:retest.low,m1ConfirmationTime:m1Confirmation.time,m1ConfirmationHigh:m1Confirmation.high,m1ConfirmationLow:m1Confirmation.low,plan:planReady?plan:null,planReady,status:planReady?"VALIDATED":"BLOCKED",lastProgress:calculateProgress(stages).progress,createdAt:breakout.time,updatedAt:nowSeconds};
 return makeResult(symbol,sessionName,mode,stages,{direction,plan:planReady?plan:null,planReady,status:planReady?"ENTRY READY":active?"MONITORING":"OUTSIDE NEW YORK WINDOW",reason:planReady?"All six stages confirmed, including M1 continuation after the M5 retest. Manual execution only; verify broker risk.":stages[5].detail,lastPrice:price,lastCandleTime:latest?new Date(latest.time*1000).toISOString():null,spread,setupId:id,setup,entryZone:{low:entry-tol,high:entry+tol,source:"M1 confirmation after M5 opening-range retest"},entryWindowExpired:false});
}

const STAGE_NAMES = [
  "Context",
  "Six Liquidity Levels",
  "Liquidity Sweep",
  "Swing Break Confirmation (M5)",
  "Next-Candle Entry (M1)",
  "Risk & Execution Validation"
];
const DEFAULT_MODES = { Asian: "MONITOR", London: "LIVE", "New York": "LIVE" };
const PROFILE = {
  Asian: { minRR: 1.5, minRangeATR: 0.65, displacementATR: 0.48, minGrade: "A", sizeMultiplier: 0.5, developingAsianMinHours: 2, poolSources: ["PDH/PDL","pre-market high/low","day high/low"] },
  London: { minRR: 1.5, minRangeATR: 0.8, displacementATR: 0.58, minGrade: "B", sizeMultiplier: 1, poolSources: ["PDH/PDL","pre-market high/low","day high/low"] },
  "New York": { minRR: 1.5, minRangeATR: 0.8, displacementATR: 0.58, minGrade: "B", sizeMultiplier: 1, poolSources: ["PDH/PDL","pre-market high/low","day high/low"] }
};
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : 0));
const round2 = v => Number((clamp(v, 0, 1) * 100).toFixed(2));
const avg = (a, fn) => a.length ? a.reduce((s, x) => s + fn(x), 0) / a.length : 0;
const utcDay = t => new Date(t * 1000).toISOString().slice(0, 10);
// Reuse Intl formatters and cache exchange-local candle timestamps. The scanner
// evaluates hundreds of candles per market; rebuilding Intl.DateTimeFormat for
// every candle can exceed the Workers Free 10 ms CPU budget and produce HTTP 503.
const ZONED_FORMATTERS = new Map();
const ZONED_PARTS_CACHE = new Map();
const zonedParts = (t, zone) => {
  const timestamp = Number(t);
  const key = zone + "|" + timestamp;
  const cached = ZONED_PARTS_CACHE.get(key);
  if (cached) return cached;
  let formatter = ZONED_FORMATTERS.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    ZONED_FORMATTERS.set(zone, formatter);
  }
  const parts = formatter.formatToParts(new Date(timestamp * 1000));
  const values = Object.create(null);
  for (const part of parts) if (part.type !== "literal") values[part.type] = part.value;
  const result = { day: (values.year || "0000")+"-"+(values.month || "00")+"-"+(values.day || "00"), hour: Number(values.hour || "00"), minute: Number(values.minute || "00") };
  if (ZONED_PARTS_CACHE.size >= 12000) ZONED_PARTS_CACHE.clear();
  ZONED_PARTS_CACHE.set(key, result);
  return result;
};
const zonedSessionBars = (bars, zone, day, start, end) => (bars || []).filter(x => {
  const p = zonedParts(x.time, zone);
  return p.day === day && p.hour >= start && p.hour < end;
});
const sessionAt = t => {
  // Use exchange-local wall clocks so London/NY killzones follow DST automatically.
  const london = zonedParts(t, "Europe/London");
  const newYork = zonedParts(t, "America/New_York");
  const tokyo = zonedParts(t, "Asia/Tokyo");
  if (london.hour >= 8 && london.hour < 17) return "London";
  if (newYork.hour >= 8 && newYork.hour < 17) return "New York";
  if (tokyo.hour >= 9 && tokyo.hour < 17) return "Asian";
  return "Dead zone";
};
const candleAgeSeconds = { "1m": 180, "5m": 600, "15m": 1800, "1h": 7200, "4h": 32400, "1d": 172800 };
const biasOf = bars => {
  if (!bars || bars.length < 8) return "UNKNOWN";
  const recent = bars.slice(-8);
  const first = recent[0].close, last = recent.at(-1).close;
  const highs = recent.slice(-4).map(x => x.high), lows = recent.slice(-4).map(x => x.low);
  if (last > first && Math.max(...highs.slice(-2)) >= Math.max(...highs.slice(0, 2)) && Math.min(...lows.slice(-2)) >= Math.min(...lows.slice(0, 2))) return "BULLISH";
  if (last < first && Math.min(...lows.slice(-2)) <= Math.min(...lows.slice(0, 2)) && Math.max(...highs.slice(-2)) <= Math.max(...highs.slice(0, 2))) return "BEARISH";
  return last > first ? "BULLISH" : last < first ? "BEARISH" : "NEUTRAL";
};
const atrOf = bars => avg((bars || []).slice(-14), x => Math.max(x.high - x.low, Math.abs(x.high - x.close), Math.abs(x.low - x.close)));
const stage = (name, progress, confirmed, detail, timeframe) => ({
  // An unconfirmed stage must never display 100%. This prevents a near-perfect
  // M1 validation score from masquerading as a completed trade and then
  // appearing to regress on the next scan. Only confirmed stages are 100%.
  name, progress: confirmed ? 100 : Math.min(99, Math.round(clamp(progress) * 100)),
  confirmed: !!confirmed, status: confirmed ? "CONFIRMED" : progress > 0 ? "BUILDING" : "WAITING",
  detail, timeframe
});
export function calculateProgress(stages) {
  let completedStages=0,currentFraction=0;
  for(let i=0;i<6;i++){
    if(stages[i]?.confirmed)completedStages++;
    else{currentFraction=clamp((Number(stages[i]?.progress)||0)/100);break;}
  }
  return {completedStages,progress:Number(((100/6)*(completedStages+currentFraction)).toFixed(2))};
}
const utcSessionBars = (bars, day, start, end) => (bars || []).filter(x => utcDay(x.time) === day && new Date(x.time * 1000).getUTCHours() >= start && new Date(x.time * 1000).getUTCHours() < end);
function sessionWindowForNow(bars, now) {
  const definitions = [
    {name:"New York",zone:"America/New_York",start:8,end:17,priority:3},
    {name:"London",zone:"Europe/London",start:8,end:17,priority:2},
    {name:"Asia",zone:"Asia/Tokyo",start:9,end:18,priority:1}
  ];
  const active=definitions.filter(s=>{const p=zonedParts(now,s.zone);return p.hour>=s.start&&p.hour<s.end;});
  let selected=active.sort((a,b)=>b.priority-a.priority)[0]||null;
  if(!selected){
    const candidates=definitions.map(s=>{
      const day=zonedParts(now,s.zone).day;
      const matching=(bars||[]).filter(x=>{const p=zonedParts(x.time,s.zone);return p.day===day&&p.hour>=s.start&&p.hour<s.end;});
      return {...s,matching,last:matching.at(-1)?.time||0};
    }).filter(x=>x.matching.length).sort((a,b)=>b.last-a.last||b.priority-a.priority);
    selected=candidates[0]||null;
  }
  if(!selected)return null;
  const day=zonedParts(now,selected.zone).day;
  const matching=(bars||[]).filter(x=>{const p=zonedParts(x.time,selected.zone);return p.day===day&&p.hour>=selected.start&&p.hour<selected.end;});
  return matching.length?{...selected,day,bars:matching}:null;
}
function confirmedSwings(bars, lookback=5) {
  const highs=[],lows=[];
  for(let i=lookback;i<bars.length-lookback;i++){
    const c=bars[i],left=bars.slice(i-lookback,i),right=bars.slice(i+1,i+lookback+1);
    if(left.every(x=>c.high>x.high)&&right.every(x=>c.high>=x.high))
      highs.push({candle:c,confirmedAt:bars[i+lookback].time});
    if(left.every(x=>c.low<x.low)&&right.every(x=>c.low<=x.low))
      lows.push({candle:c,confirmedAt:bars[i+lookback].time});
  }
  return {high:highs.at(-1)||null,low:lows.at(-1)||null};
}
function makePools(d, price, now) {
  const pools=[];
  const add=(label,side,value,formedAt,timeframe,priority)=>{
    if(Number.isFinite(Number(value))&&Number(value)>0)
      pools.push({label,side,price:Number(value),quality:1,touches:1,formedAt:Number(formedAt)||0,timeframe,priority,distance:Math.abs(price-Number(value))});
  };
  const m5=d["5m"]||[],m15=d["15m"]||[],daily=d["1d"]||[];
  const previousDaily=daily.filter(x=>Number(x.time)+86400<=now).at(-1);
  if(previousDaily){
    add("Previous Day High · PDH","HIGH",previousDaily.high,previousDaily.time+86400,"D1",1);
    add("Previous Day Low · PDL","LOW",previousDaily.low,previousDaily.time+86400,"D1",1);
  }else{
    const today=zonedParts(now,"America/New_York").day;
    const dated=m5.map(x=>({bar:x,parts:zonedParts(x.time,"America/New_York")})).filter(x=>x.parts.day);
    const priorDay=[...new Set(dated.map(x=>x.parts.day).filter(day=>day<today))].sort().at(-1);
    const priorBars=priorDay?dated.filter(x=>x.parts.day===priorDay).map(x=>x.bar):[];
    if(priorBars.length){
      add("Previous Day High · PDH","HIGH",Math.max(...priorBars.map(x=>x.high)),priorBars.at(-1).time+300,"D1",1);
      add("Previous Day Low · PDL","LOW",Math.min(...priorBars.map(x=>x.low)),priorBars.at(-1).time+300,"D1",1);
    }
  }
  const sessionSource=m5.length?m5:m15;
  const session=sessionWindowForNow(sessionSource,now);
  if(session?.bars?.length){
    const sessionStart=session.bars[0].time;
    const tf=m5.length?"M5":"M15";
    add("Session High · "+session.name+" · SessionHigh","HIGH",Math.max(...session.bars.map(x=>x.high)),sessionStart,tf,2);
    pools.at(-1).sessionZone=session.zone;pools.at(-1).sessionStart=sessionStart;pools.at(-1).sessionDay=session.day;pools.at(-1).sessionStartHour=session.start;pools.at(-1).sessionEndHour=session.end;
    add("Session Low · "+session.name+" · SessionLow","LOW",Math.min(...session.bars.map(x=>x.low)),sessionStart,tf,2);
    pools.at(-1).sessionZone=session.zone;pools.at(-1).sessionStart=sessionStart;
  }
  const swings=confirmedSwings(m5,5);
  if(swings.high)add("Swing High · SwingHigh","HIGH",swings.high.candle.high,swings.high.confirmedAt,"M5",3);
  if(swings.low)add("Swing Low · SwingLow","LOW",swings.low.candle.low,swings.low.confirmedAt,"M5",3);
  const tolerance=Math.max(atrOf(m5.slice(-100))*0.12,Math.abs(price||1)*0.00002);
  return pools.map(x=>({...x,zoneLow:x.price-tolerance*0.35,zoneHigh:x.price+tolerance*0.35}));
}
function buildMainLiquidityPools(pools) {
  const pick=label=>pools.find(x=>x.label===label);
  const pack=(key,label,timeframe,high,low)=>({key,label,timeframe,high:high?{label:high.label,price:high.price}:null,low:low?{label:low.label,price:low.price}:null});
  const sessionPool=pools.find(x=>x.label.startsWith("Session High ·"));
  const sessionLow=pools.find(x=>x.label.startsWith("Session Low ·"));
  return [
    pack("previous-day","Previous Day High / Low","D1",pick("Previous Day High · PDH"),pick("Previous Day Low · PDL")),
    pack("session","Current Trading Session High / Low",sessionPool?.timeframe||"M15",sessionPool,sessionLow),
    pack("swing","Latest Confirmed 5-Bar Swing High / Low","M5",pick("Swing High · SwingHigh"),pick("Swing Low · SwingLow"))
  ];
}
function flattenMainLiquidityPools(groups) {
  const out=[];
  for(let i=0;i<(groups||[]).length;i++){
    const g=groups[i],priority=i+1;
    out.push({label:g.high?.label||g.label+" high unavailable",side:"HIGH",price:g.high?.price??null,timeframe:g.timeframe,priority});
    out.push({label:g.low?.label||g.label+" low unavailable",side:"LOW",price:g.low?.price??null,timeframe:g.timeframe,priority});
  }
  return out;
}
function buildLiquidityActivity(levels, pools, bars, price, atr, biasDirection, contextOk, minRR) {
  const latest=bars.at(-1),approachRadius=Math.max(atr*2,Math.abs(price||1)*0.0001);
  return (levels||[]).map(level=>{
    const pool=(pools||[]).find(p=>p.label===level.label&&p.side===level.side);
    if(!pool)return {...level,status:"UNAVAILABLE",distance:null,setupPotential:false,detail:"This level has not formed from available candles."};
    const direction=level.side==="LOW"?"BUY":"SELL",distance=Math.abs(price-pool.price);
    const sweep=findLiquiditySweep(bars,pool,direction,atr);
    const invalid=!!sweep&&!!latest&&latest.time>sweep.candle.time&&(direction==="BUY"?latest.close<sweep.extreme:latest.close>sweep.extreme);
    const swept=!!sweep&&!invalid,approaching=!swept&&distance<=approachRadius;
    const targets=(levels||[]).filter(x=>x.price!==null&&x.price!==undefined&&Number.isFinite(Number(x.price))&&(direction==="BUY"?x.price>price:x.price<price));
    const target=targets.sort((x,y)=>(x.priority||9)-(y.priority||9)||(direction==="BUY"?x.price-y.price:y.price-x.price))[0];
    const sweepLevel=Number(sweep?.level??pool.price),risk=swept?Math.abs(sweepLevel-sweep.extreme):0,reward=target?Math.abs(target.price-sweepLevel):0,rr=risk>0?reward/risk:0;
    const setupPotential=swept&&contextOk&&!!target&&rr>=minRR;
    let status="NOT REACHED",detail="Price has not approached this liquidity level.";
    if(invalid){status="SWEEP INVALIDATED";detail="Price closed beyond the sweep extreme; this interaction is invalidated.";}
    else if(setupPotential){status="SWEPT · SETUP POTENTIAL";detail=direction+" sweep of "+level.label+" at "+Number(sweep.level??pool.price).toPrecision(8)+" · extreme "+Number(sweep.extreme).toPrecision(8)+" · reclaim close "+Number(sweep.candle.close).toPrecision(8)+" · estimated opposing-liquidity reward "+rr.toFixed(2)+":1. Swing-break confirmation is still required.";}
    else if(swept){status="SWEPT · WAIT";detail=direction+" sweep of "+level.label+" at "+Number(sweep.level??pool.price).toPrecision(8)+" · extreme "+Number(sweep.extreme).toPrecision(8)+" · reclaim close "+Number(sweep.candle.close).toPrecision(8)+"; waiting for the required swing break."}
    else if(approaching){status="APPROACHING";detail="Price is approaching "+level.label+"; waiting for a wick through the level and a close back inside.";}
    return {...level,status,distance:Number(distance.toPrecision(8)),setupPotential,setupDirection:direction,estimatedRR:Number(rr.toFixed(2)),detail};
  });
}
function findLiquiditySweep(bars,pool,direction,atr) {
  if(pool.sessionZone&&Number.isFinite(Number(pool.sessionStart))){
    const sessionBars=bars.filter(x=>{const p=zonedParts(x.time,pool.sessionZone);return x.time>=Number(pool.sessionStart)&&p.day===pool.sessionDay&&p.hour>=pool.sessionStartHour&&p.hour<pool.sessionEndHour;});
    let prior=[],latestSweep=null;
    for(const candle of sessionBars){
      if(prior.length){
        const level=direction==="BUY"?Math.min(...prior.map(x=>x.low)):Math.max(...prior.map(x=>x.high));
        const penetrated=direction==="BUY"?candle.low<level:candle.high>level;
        const reclaimed=direction==="BUY"?candle.close>level:candle.close<level;
        if(penetrated&&reclaimed){
          const extreme=direction==="BUY"?candle.low:candle.high;
          const body=Math.abs(candle.close-candle.open),wick=direction==="BUY"?Math.min(candle.open,candle.close)-candle.low:candle.high-Math.max(candle.open,candle.close);
          const penetration=Math.abs(extreme-level),rejection=Math.abs(candle.close-level);
          const score=0.35*clamp(penetration/Math.max(atr*0.5,1e-9))+0.45*clamp(rejection/Math.max(atr*0.35,1e-9))+0.20*clamp(wick/Math.max(body+wick,1e-9));
          latestSweep={candle,level,extreme,score};
        }
      }
      prior.push(candle);
    }
    return latestSweep;
  }
  return findSweep(bars,pool,direction,pool.formedAt||0,atr);
}
function findSweep(bars, pool, direction, fromTime, atr) {
  const relevant = bars.filter(x => x.time >= fromTime);
  let latestSweep = null;
  for (const c of relevant) {
    const penetration = direction === "BUY" ? pool.price - c.low : c.high - pool.price;
    const rejection = direction === "BUY" ? c.close > pool.price : c.close < pool.price;
    const body = Math.abs(c.close - c.open), wick = direction === "BUY" ? Math.min(c.open, c.close) - c.low : c.high - Math.max(c.open, c.close);
    if (penetration > 0 && rejection) {
      const pen = clamp(penetration / Math.max(atr * 0.5, 1e-9));
      const rej = clamp((direction === "BUY" ? c.close - pool.price : pool.price - c.close) / Math.max(atr * 0.35, 1e-9));
      const disp = clamp(body / Math.max(atr * 0.8, 1e-9));
      const wickRatio = clamp(wick / Math.max(body + wick, 1e-9));
      latestSweep = { candle: c, level:pool.price, extreme: direction === "BUY" ? c.low : c.high, score: 0.30 * pen + 0.40 * rej + 0.20 * disp + 0.10 * wickRatio };
    }
  }
  return latestSweep;
}
function findShift(bars,sweep,direction,atr,threshold,livePrice=null) {
  if(!sweep||!atr)return null;
  const after=bars.filter(x=>x.time>sweep.candle.time),live=Number(livePrice);
  let candidate=null;
  for(const candle of after){
    const history=bars.filter(x=>x.time<candle.time).slice(-60);
    const pivots=confirmedSwings(history,5),requiredSwing=direction==="BUY"?pivots.high:pivots.low;
    if(!requiredSwing)continue;
    const breakLevel=direction==="BUY"?requiredSwing.candle.high:requiredSwing.candle.low;
    const swingLabel=direction==="BUY"?"SwingHigh":"SwingLow";
    const closeBeyond=direction==="BUY"?candle.close>breakLevel:candle.close<breakLevel;
    const displacement=Math.abs(candle.close-candle.open),prior=bars[bars.indexOf(candle)-2];
    const fvg=prior&&(direction==="BUY"?candle.low>prior.high:candle.high<prior.low);
    const advance=direction==="BUY"?candle.close-sweep.extreme:sweep.extreme-candle.close;
    const directionalProgress=clamp(advance/Math.max(atr*2,1e-9));
    const triggerDistance=Number.isFinite(live)?Math.abs(breakLevel-live):Math.abs(breakLevel-candle.close);
    const liveBeyond=Number.isFinite(live)&&(direction==="BUY"?live>breakLevel:live<breakLevel);
    const liveProgress=clamp(1-triggerDistance/Math.max(atr*3,1e-9));
    const breakProximity=clamp(1-Math.abs(breakLevel-candle.close)/Math.max(atr*5,1e-9));
    const bodyScore=clamp(displacement/Math.max(atr*Math.max(threshold,0.1),1e-9));
    const score=Math.min(0.95,0.30*breakProximity+0.25*directionalProgress+0.20*bodyScore+0.10*(fvg?1:0)+0.15*liveProgress);
    const info={candle,breakLevel,swingLabel,swingCandleTime:requiredSwing.candle.time,
      fvg:fvg?(direction==="BUY"?{low:prior.high,high:candle.low}:{low:candle.high,high:prior.low}):null,
      score,confirmed:false,triggerDistance,livePrice:Number.isFinite(live)?live:null,
      liveBeyond,closeBeyond,displacement,requiredDisplacement:atr*Math.max(0.42,threshold*0.82)};
    candidate=info;
    if(closeBeyond)return {...info,confirmed:true,swingLevel:breakLevel};
  }
  if(candidate)return candidate;
  const history=bars.filter(x=>x.time<sweep.candle.time).slice(-60);
  const pivots=confirmedSwings(history,5),requiredSwing=direction==="BUY"?pivots.high:pivots.low;
  if(!requiredSwing)return null;
  const breakLevel=direction==="BUY"?requiredSwing.candle.high:requiredSwing.candle.low;
  const triggerDistance=Number.isFinite(live)?Math.abs(breakLevel-live):Math.abs(breakLevel-(bars.at(-1)?.close??breakLevel));
  const liveBeyond=Number.isFinite(live)&&(direction==="BUY"?live>breakLevel:live<breakLevel);
  return {candle:bars.at(-1),breakLevel,swingLabel:direction==="BUY"?"SwingHigh":"SwingLow",
    swingCandleTime:requiredSwing.candle.time,fvg:null,score:Math.min(0.75,clamp(1-triggerDistance/Math.max(atr*3,1e-9))*0.75),
    confirmed:false,triggerDistance,livePrice:Number.isFinite(live)?live:null,liveBeyond,closeBeyond:false,
    displacement:0,requiredDisplacement:atr*Math.max(0.42,threshold*0.82)};
}
export function evaluateSixStage(symbol, data, stored, nowSeconds = Math.floor(Date.now() / 1000)) {
  const d = data || {}, m1 = d["1m"] || [], m5 = d["5m"] || [], m15 = d["15m"] || [], h4 = d["4h"] || [], d1 = d["1d"] || [];
  const latest = m1.at(-1) || m5.at(-1) || m15.at(-1), livePrice=Number(data.livePrice), livePriceTime=Number(data.livePriceTime), price = Number.isFinite(livePrice)&&livePrice>0&&livePriceTime>0&&nowSeconds-livePriceTime<=90?livePrice:(latest?.close||null);
  const session = sessionAt(nowSeconds), modes = { ...DEFAULT_MODES }, monitorOnly = session === "Dead zone" || session === "Asian", mode = monitorOnly ? "MONITOR" : (modes[session] || "OFF");
  const currentSpread=Number(data.spread??(Number.isFinite(Number(data.ask))&&Number.isFinite(Number(data.bid))?Number(data.ask)-Number(data.bid):NaN));
  const missing = ["1m", "5m", "15m", "4h", "1d"].filter(tf => !d[tf]?.length || nowSeconds - d[tf].at(-1).time > candleAgeSeconds[tf]);
  if (missing.length) return { symbol, status: "FEED DELAYED", feedAvailable: false, completedStages: 0, reason: "Stale or missing candles: " + missing.join(", "), stages: STAGE_NAMES.map(n => stage(n, 0, false, "Waiting for fresh provider candles.", "")), progress: 0, session, mode };
  const h4Bias = biasOf(h4), d1Bias = biasOf(d1), bias = h4Bias === d1Bias ? h4Bias : "CONFLICT";
  const profile = PROFILE[session] || PROFILE.Asian;
  const contextOk = ["BULLISH","BEARISH"].includes(bias);
  const direction = bias === "BULLISH" ? "BUY" : bias === "BEARISH" ? "SELL" : "WAIT";
  const contextReason = session === "Asian" ? "Asian session · monitoring only; trade entries disabled" : session === "Dead zone" ? "Dead zone · market analysis continues; trade entries disabled" : mode !== "LIVE" ? session + " mode " + mode + " · trade entries disabled" : "H4 " + h4Bias.toLowerCase() + ", D1 " + d1Bias.toLowerCase() + ", " + session + " session · " + mode;
  const stages = STAGE_NAMES.map(n => stage(n, 0, false, "Waiting for previous stage confirmation.", ""));
  const contextProgress = contextOk ? 1 : (h4.length>=8&&d1.length>=8 ? 0.35 : 0.20);
  stages[0] = stage(STAGE_NAMES[0], contextProgress, contextOk, contextReason, "H4/D1");
  const atr5 = atrOf(m5), atr15 = atrOf(m15), allPools = makePools(d, price, nowSeconds), mainLiquidityPools = buildMainLiquidityPools(allPools);
  const focusedLevels=flattenMainLiquidityPools(mainLiquidityPools).filter(x=>x.price!==null&&x.price!==undefined&&Number.isFinite(Number(x.price))&&Number(x.price)>0).map(x=>({label:x.label,side:x.side,price:Number(x.price)}));
  const pools=allPools.filter(p=>focusedLevels.some(x=>x.label===p.label&&x.side===p.side&&Math.abs(x.price-p.price)<1e-9));
  const mappedCount=focusedLevels.length;
  const liquidityActivity=buildLiquidityActivity(flattenMainLiquidityPools(mainLiquidityPools),pools,m5,price,atr5,direction,contextOk,profile.minRR);
  const mappedDetail=flattenMainLiquidityPools(mainLiquidityPools).map(x=>x.label+" "+(x.price!==null&&x.price!==undefined&&Number.isFinite(Number(x.price))?Number(x.price).toPrecision(8):"WAITING")).join(" · ");
  stages[1]=stage(STAGE_NAMES[1],mappedCount/6,mappedCount===6,
    "Six-level map "+mappedCount+"/6 · "+mappedDetail+" · priority: PDH/PDL > Session High/Low > Swing High/Low.","D1/M15/M5");
  const mappingProgress=calculateProgress(stages);
  if(!stages[1].confirmed||!pools.length||!atr5){
    const reason=!stages[1].confirmed?"Liquidity mapping is incomplete · waiting for all six required levels.":"Waiting for valid M5 ATR.";
    return {symbol,direction:"WAIT",status:"MONITORING",session,mode,reason,stages,progress:mappingProgress.progress,completedStages:mappingProgress.completedStages,lastPrice:price,lastCandleTime:latest?.time?new Date(latest.time*1000).toISOString():null,mainLiquidityPools,liquidityLevels:flattenMainLiquidityPools(mainLiquidityPools),liquidityActivity,setupId:stored?.activeSetup?.id||stored?.activeSetupId||null};
  }
  if(!contextOk){
    const observed=pools.map(pool=>({pool,direction:pool.side==="LOW"?"BUY":"SELL",sweep:findLiquiditySweep(m5,pool,pool.side==="LOW"?"BUY":"SELL",atr5)}))
      .filter(x=>x.sweep).sort((a,b)=>(a.pool.priority||9)-(b.pool.priority||9)||b.sweep.candle.time-a.sweep.candle.time)[0]||null;
    stages[2]=observed
      ? stage(STAGE_NAMES[2],1,true,"SWEEP OBSERVED · "+observed.pool.label+" at "+Number(observed.sweep.level??observed.pool.price).toPrecision(8)+" · "+(observed.direction==="BUY"?"bullish / sell-side":"bearish / buy-side")+" sweep · extreme "+Number(observed.sweep.extreme).toPrecision(8)+" · reclaim close "+Number(observed.sweep.candle.close).toPrecision(8)+" · HTF context conflict; trade progression is blocked.","M5")
      : stage(STAGE_NAMES[2],0,false,"MONITORING · no confirmed sweep among PDH, PDL, Session High/Low or Swing High/Low. "+contextReason,"M5");
    stages[3]=stage(STAGE_NAMES[3],0,false,"BLOCKED · aligned H4/D1 context is required before MSS trade progression.","M5");
    stages[4]=stage(STAGE_NAMES[4],0,false,"WAITING · context and swing-break confirmation are required.","M1");
    stages[5]=stage(STAGE_NAMES[5],0,false,"WAITING · no trade plan while H4/D1 context conflicts.","M1");
    const p=calculateProgress(stages);
    return {symbol,direction:"WAIT",setupDirection:"WAIT",status:"MONITORING",session,mode,reason:contextReason+" · liquidity sweeps remain visible, but no trade is allowed until H4/D1 align.",stages,progress:p.progress,completedStages:p.completedStages,lastPrice:price,lastCandleTime:latest?.time?new Date(latest.time*1000).toISOString():null,mainLiquidityPools,liquidityLevels:flattenMainLiquidityPools(mainLiquidityPools),liquidityActivity,spread:Number.isFinite(currentSpread)&&currentSpread>=0?currentSpread:null,sweep:observed?{direction:observed.direction,level:observed.sweep.level??observed.pool.price,levelName:observed.pool.label,extreme:observed.sweep.extreme,reclaimClose:observed.sweep.candle.close,time:observed.sweep.candle.time}:null,setupId:stored?.activeSetup?.id||stored?.activeSetupId||null};
  }
  const mappedSessionHigh = pools.find(p => p.label.startsWith("Session High ·"));
  const mappedSessionLow = pools.find(p => p.label.startsWith("Session Low ·"));
  const rangeBars = m15.slice(-20);
  const mappedSessionWidth = mappedSessionHigh && mappedSessionLow ? mappedSessionHigh.price-mappedSessionLow.price : 0;
  const rangeWidth = mappedSessionWidth > 0 ? mappedSessionWidth : (rangeBars.length ? Math.max(...rangeBars.map(x=>x.high))-Math.min(...rangeBars.map(x=>x.low)) : 0);
  const rangeQualityOk = !(rangeWidth > 0 && atr15 > 0 && rangeWidth < atr15 * profile.minRangeATR);
  const side = direction === "BUY" ? "LOW" : "HIGH";
  const eligible = pools.filter(p => p.side === side);
  const storedPrior = stored?.activeSetup || {};
  const storedPoolMatch = eligible.find(p => p.label === storedPrior.poolLabel && (p.label.startsWith("Session ") || Math.abs(p.price-Number(storedPrior.poolPrice)) <= Math.max(Math.abs(Number(storedPrior.poolPrice)||1)*1e-8,1e-9)));
  const priorPoolExpired = storedPoolMatch && expiredSetups.some(x =>
    x.poolLabel === storedPrior.poolLabel && x.direction === direction && x.session === session &&
    Math.abs(Number(x.poolPrice) - Number(storedPrior.poolPrice)) <= Math.max(Math.abs(Number(storedPrior.poolPrice) || 1) * 1e-8, 1e-9)
  );
  const prior = storedPoolMatch && !priorPoolExpired && storedPrior.direction === direction && storedPrior.session === session ? storedPrior : {};
  const expiredSetups = Array.isArray(stored?.expiredSetups) ? stored.expiredSetups.filter(x => x && x.direction === direction && x.session === session) : [];
  const rankedBase = eligible.filter(p => !expiredSetups.some(x => {
    const tolerance = Math.max(atr5 * 0.5, Math.abs(Number(x.poolPrice) || 1) * 0.00005);
    const samePool = x.poolLabel === p.label && Math.abs(Number(x.poolPrice) - p.price) <= tolerance;
    return samePool && Number(p.formedAt || 0) <= Number(x.updatedAt || x.expiredAt || nowSeconds);
  })).map(p => {
    const distance=Math.abs(price-p.price);
    const quality=clamp(p.quality*(1+Math.min(0.5,(p.touches-1)*0.12)));
    const confidence=clamp(p.touches>=2?1:0.65);
    return {...p,distance,quality,confidence,baseScore:0.40*quality+0.30*confidence};
  }).sort((a,b)=>(a.priority||9)-(b.priority||9)||a.distance-b.distance||b.baseScore-a.baseScore);
  // Lock the first selected liquidity pool to this setup. A later, nearer pool
  // belongs to a new setup and must not move this setup's stage history backwards.
  const lockedPool=prior.poolPrice>0&&prior.direction===direction&&prior.session===session ? storedPoolMatch : null;
  const poolCandidate=lockedPool||rankedBase[0];
  const approachRadius=Math.max(atr5*5, Math.abs(price||1)*0.0002);
  const startDistance=approachRadius;
  let chosen=poolCandidate?{...poolCandidate,proximity:clamp(1-poolCandidate.distance/approachRadius)}:null;
  if(chosen)chosen.score=0.40*chosen.quality+0.30*chosen.confidence+0.30*chosen.proximity;
  if (!chosen) return { symbol, direction: "WAIT", status: "MONITORING", session, mode, reason: "No opposing-side liquidity pool is mapped for the confirmed H4/D1 bias. All mapped pools are listed below.", stages, progress: 16.67, completedStages: 1, lastPrice: price, mainLiquidityPools, liquidityLevels: flattenMainLiquidityPools(mainLiquidityPools), liquidityActivity };
  // Search the full available history since the liquidity pool formed.
  // approachTime is not a valid lower bound: the sweep may have happened
  // before this worker first noticed price approaching the pool.
  // Exclude expired pools here too; otherwise their historical sweep is rediscovered and re-selected.
  const sweepCandidates=rankedBase.map(pool=>({pool,sweep:findLiquiditySweep(m5,pool,direction,atr5)}))
    .filter(x=>x.sweep)
    .sort((a,b)=>(a.pool.priority||9)-(b.pool.priority||9)||b.sweep.candle.time-a.sweep.candle.time);
  const activeSweep=sweepCandidates[0]||null;
  if(activeSweep)chosen={...activeSweep.pool,price:Number(activeSweep.sweep.level??activeSweep.pool.price),proximity:clamp(1-activeSweep.pool.distance/approachRadius)};
  const detectedSweep = activeSweep?.sweep || findLiquiditySweep(m5, chosen, direction, atr5);
  const persistedSweep = prior.sweepTime && prior.poolLabel===chosen.label && Math.abs(Number(prior.poolPrice)-chosen.price)<Math.max(Math.abs(chosen.price)*1e-8,1e-9) ? (m5.find(c=>c.time===prior.sweepTime) ? {candle:m5.find(c=>c.time===prior.sweepTime),extreme:prior.sweepExtreme,score:1} : {candle:{time:prior.sweepTime,close:direction==="BUY"?chosen.price+atr5*0.01:chosen.price-atr5*0.01},extreme:prior.sweepExtreme,score:1}) : null;
  const sweep = persistedSweep && (!detectedSweep || persistedSweep.candle.time>=detectedSweep.candle.time) ? persistedSweep : detectedSweep;
  const sameSweepAsPrior=!!prior.sweepTime&&Number(prior.sweepTime)===Number(sweep?.candle?.time||0)&&prior.poolLabel===chosen.label;
  stages[1] = stage(STAGE_NAMES[1],1,true,"CONFIRMED · all six liquidity levels mapped: "+flattenMainLiquidityPools(mainLiquidityPools).map(x=>x.label+" "+Number(x.price).toPrecision(8)).join(" · ")+" · priority PDH/PDL > Session H/L > Swing H/L.","D1/M15/M5");
  if (sameSweepAsPrior && prior.lockedStages?.[2]?.confirmed && sweep) stages[2] = { ...prior.lockedStages[2] };
  if (!stages[1].confirmed) {
    stages[2] = stage(STAGE_NAMES[2], 0, false, "WAITING · liquidity formation not confirmed.", "M5");
  } else {
    const lastM5=m5.at(-1);
    const distanceToPool=Math.abs(price-chosen.price);
    const approachProgress=clamp(1-distanceToPool/Math.max(atr5*2,1e-9));
    const penetration=lastM5?(direction==="BUY"?Math.max(0,chosen.price-lastM5.low):Math.max(0,lastM5.high-chosen.price)):0;
    const penetrationProgress=clamp(penetration/Math.max(atr5*0.5,1e-9));
    const reclaimed=lastM5&&(direction==="BUY"?lastM5.close>chosen.price:lastM5.close<chosen.price);
    const sweepProgress=sweep?sweep.score:Math.max(0.01,0.30*approachProgress+0.50*penetrationProgress+0.20*(reclaimed?1:0));
    const sweepLevelLabel = chosen.label;
    const sweepLevelPrice = Number(sweep?.level??chosen.price);
    const sweepDetail = sweep
      ? "SWEEP CONFIRMED · " + sweepLevelLabel + " at " + sweepLevelPrice.toPrecision(8) +
        " · sweep extreme " + Number(sweep.extreme).toPrecision(8) +
        " · reclaim close " + Number(sweep.candle.close).toPrecision(8) +
        " · M5 candle " + new Date(sweep.candle.time * 1000).toISOString() + "."
      : "MONITORING · " + sweepLevelLabel + " at " + sweepLevelPrice.toPrecision(8) +
        " · approach " + round2(approachProgress) + "% · penetration " + round2(penetrationProgress) +
        "% · waiting for an M5 close back across this exact level.";
    stages[2] = stage(STAGE_NAMES[2], sweepProgress, !!sweep, sweepDetail, "M5");
  }
  const sweepInvalidated = !!sweep && m5.at(-1).time > sweep.candle.time && (direction === "BUY" ? m5.at(-1).close < sweep.extreme : m5.at(-1).close > sweep.extreme);
  const preliminaryShift=!sweepInvalidated&&stages[2].confirmed?findShift(m5,sweep,direction,atr5,profile.displacementATR,price):null;
  const oppositeSide=direction==="BUY"?"HIGH":"LOW",oppositeDirection=direction==="BUY"?"SELL":"BUY";
  const oppositeSweep=pools.filter(p=>p.side===oppositeSide).map(pool=>({pool,sweep:findLiquiditySweep(m5,pool,oppositeDirection,atr5)}))
    .filter(x=>x.sweep&&x.sweep.candle.time>sweep?.candle?.time)
    .sort((a,b)=>b.sweep.candle.time-a.sweep.candle.time)[0]||null;
  const oppositeSweepCancels=!!oppositeSweep&&(!preliminaryShift?.confirmed||oppositeSweep.sweep.candle.time<preliminaryShift.candle.time);
  if(sweepInvalidated)stages[2]={...stage(STAGE_NAMES[2],0,false,"INVALIDATED · price closed beyond the sweep extreme and continued.","M5"),status:"INVALIDATED"};
  else if(oppositeSweepCancels)stages[2]={...stage(STAGE_NAMES[2],0,false,"CANCELLED · opposite sweep of "+oppositeSweep.pool.label+" at "+Number(oppositeSweep.sweep.level??oppositeSweep.pool.price).toPrecision(8)+" occurred before MSS confirmation; this setup is invalidated.","M5"),status:"CANCELLED"};
  const confirmedSweep=stages[2].confirmed&&!sweepInvalidated&&!oppositeSweepCancels?sweep:null;
  const shift=confirmedSweep?preliminaryShift:null;
  if (!confirmedSweep) stages[3] = stage(STAGE_NAMES[3], 0, false, "WAITING · liquidity sweep not confirmed.", "M5");
  else if (sameSweepAsPrior && prior.lockedStages?.[3]?.confirmed) stages[3] = { ...prior.lockedStages[3] };
  else {
    const trigger = shift?.breakLevel;
    const distance = Number.isFinite(Number(shift?.triggerDistance)) ? Number(shift.triggerDistance) : null;
    const closeText = shift?.closeBeyond ? "Latest M5 close is beyond the trigger" : "Latest M5 close has NOT broken the trigger";
    const liveText = shift?.liveBeyond ? "Live price is beyond the trigger intrabar" : "Live price has not crossed the trigger";
    const displacementText = shift?.closeBeyond
      ? "Completed M5 candle close crossed " + (direction==="BUY"?"above SwingHigh":"below SwingLow")
      : "A completed M5 close through the swing trigger is still required";
    const detail = shift
      ? "MSS DEVELOPING · trigger " + Number(trigger).toFixed(5) + " · live distance " + (distance===null?"unavailable":distance.toFixed(5)) + " · " + liveText + " · " + closeText + " · " + displacementText + ". Progress is proximity only; not a confirmed shift."
      : "MSS trigger is being calculated from the pre-sweep M5 swing; no structure confirmation yet.";
    stages[3] = {
      ...stage(STAGE_NAMES[3], Math.max(0.01,shift?.score||0), !!shift?.confirmed,
        shift?.confirmed ? "MSS CONFIRMED · completed M5 candle closed " + (direction==="BUY"?"above SwingHigh ":"below SwingLow ") + Number(trigger).toFixed(5) + ". FVG is optional confluence."
        : detail, "M5"),
      triggerLevel:Number.isFinite(Number(trigger))?Number(trigger):null,
      triggerDistance:distance,
      livePrice:Number.isFinite(Number(shift?.livePrice))?Number(shift.livePrice):null,
      liveBeyond:!!shift?.liveBeyond,
      closeBeyond:!!shift?.closeBeyond,
      displacement:Number(shift?.displacement||0),
      requiredDisplacement:Number(shift?.requiredDisplacement||0)
    };
  }
  const persistedShift = sameSweepAsPrior ? prior.shift || null : null;
  const confirmedShift = stages[3].confirmed ? (shift?.confirmed ? shift : persistedShift) : null;
  let retracement=0,entryZone=null,entryWindowExpired=false;
  const m1ExecutionBars=[...m1,...(d.liveCandle&&Number(d.liveCandle.time)>Number(m1.at(-1)?.time||0)?[d.liveCandle]:[])];
  const nextEntryCandle=confirmedShift?m1ExecutionBars.find(c=>c.time>=Number(confirmedShift.candle?.time||0)+300):null;
  if(confirmedShift){
    if(!nextEntryCandle){
      stages[4]=stage(STAGE_NAMES[4],0,false,"WAITING · M5 swing break is confirmed; enter only at the OPEN of the immediately following M1 candle. That candle has not arrived yet.","M1");
    }else{
      entryWindowExpired=nowSeconds>Number(nextEntryCandle.time)+60;
      stages[4]=entryWindowExpired
        ? {...stage(STAGE_NAMES[4],0,false,"MISSED · the immediate next M1 candle has already passed. Do not chase or enter late; wait for a fresh liquidity sweep.","M1"),status:"EXPIRED"}
        : stage(STAGE_NAMES[4],1,true,"ENTRY CANDLE IDENTIFIED · next M1 candle opened at "+Number(nextEntryCandle.open).toPrecision(8)+" after the confirmed M5 swing break. Entry is at this candle open only; never on the sweep candle.","M1");
    }
  }else stages[4]=stage(STAGE_NAMES[4],0,false,"WAITING · confirmed close beyond the latest confirmed 5-bar swing is required before the next-candle entry.","M5");
  const planMeetsRR=p=>{
    if(!p||!["BUY","SELL"].includes(String(p.direction||"").toUpperCase()))return false;
    const entry=Number(p.entry),stop=Number(p.stopLoss),target=Number(p.takeProfit);
    if(![entry,stop,target].every(Number.isFinite))return false;
    const buy=String(p.direction).toUpperCase()==="BUY";
    if(buy?!(stop<entry&&target>entry):!(target<entry&&stop>entry))return false;
    const risk=Math.abs(entry-stop),reward=Math.abs(target-entry);
    return risk>0&&reward/risk>=1.5;
  };
  let plan=null;
  if(stages[4].confirmed&&!entryWindowExpired&&!monitorOnly&&mode==="LIVE"){
    const entry=Number(nextEntryCandle.open),buffer=Number(confirmedSweep.extreme)*0.0005;
    const stop=direction==="BUY"?Number(confirmedSweep.extreme)-buffer:Number(confirmedSweep.extreme)+buffer;
    const risk=Math.abs(entry-stop);
    const targets=pools.filter(p=>Number.isFinite(Number(p.price))&&(direction==="BUY"?p.price>entry:p.price<entry))
      .map(p=>({...p,reward:Math.abs(p.price-entry),rr:risk>0?Math.abs(p.price-entry)/risk:0}))
      .filter(p=>p.rr>=1.5)
      .sort((a,b)=>a.reward-b.reward);
    const target=targets[0]||null;
    const spread=Number(data.spread??(Number.isFinite(Number(data.ask))&&Number.isFinite(Number(data.bid))?Number(data.ask)-Number(data.bid):NaN));
    const spreadLimit=Math.max(atrOf(m1)*0.25,1e-9);
    const spreadAvailable=Number.isFinite(spread)&&spread>=0;
    // Free OHLC candle providers do not supply bid/ask quotes. Missing spread
    // data must remain visible as an execution warning, but must not make
    // Stage 6 permanently impossible or prevent a valid signal being journaled.
    // When a real spread is supplied, continue enforcing the ATR-based limit.
    const spreadOk=!spreadAvailable||spread<=spreadLimit;
    const cooldowns=Array.isArray(stored?.cooldowns)?stored.cooldowns:[];
    const cooldown=cooldowns.find(x=>x&&x.poolLabel===chosen.label&&Math.abs(Number(x.poolPrice)-chosen.price)<=Math.max(Math.abs(chosen.price)*1e-8,1e-9)&&x.setupId!==prior.id&&nowSeconds-Number(x.createdAt||0)<1800);
    const openTradeSetupIds=Array.isArray(stored?.openTradeSetupIds)?stored.openTradeSetupIds:[];
    const maxTradesOk=!openTradeSetupIds.some(id=>id&&id!==prior.id);
    const riskPercent=Number(stored?.riskPercent??1);
    const riskSettingOk=riskPercent>0&&riskPercent<=1;
    const rr=target&&risk>0?target.reward/risk:0;
    const filtersOk=!!target&&rr>=1.5&&spreadOk&&!cooldown&&maxTradesOk&&riskSettingOk&&rangeQualityOk;
    const filterText="Target "+(target?target.label+" · "+rr.toFixed(2)+":1":"unavailable at 1.5R")+
      " · spread "+(spreadAvailable?spread.toPrecision(5)+" / max "+spreadLimit.toPrecision(5):"not supplied by OHLC feed · verify broker spread before execution")+
      " · cooldown "+(cooldown?"BLOCKED":"clear")+" · max trades "+(maxTradesOk?"clear":"BLOCKED")+
      " · risk cap "+riskPercent.toFixed(2)+"% "+(riskSettingOk?"clear":"BLOCKED")+" · session "+(mode==="LIVE"?"LIVE":"BLOCKED")+
      " · range "+(rangeQualityOk?"valid":"too narrow");
    stages[5]=stage(STAGE_NAMES[5],filtersOk?1:0.65,filtersOk,
      filtersOk?"VALIDATED · "+filterText+" · entry "+entry.toPrecision(8)+" · SL "+stop.toPrecision(8)+" · TP "+Number(target.price).toPrecision(8)+"."
      :"REJECTED / WAIT · "+filterText+". No order plan until every required filter passes.","M1");
    if(filtersOk)plan={direction,entry,stopLoss:stop,takeProfit:target.price,riskReward:rr,sizeMultiplier:profile.sizeMultiplier,orderType:"MARKET",entryTime:nextEntryCandle.time};
  }else stages[5]=stage(STAGE_NAMES[5],0,false,monitorOnly?"MONITOR ONLY · full session liquidity is still mapped, but entry execution is disabled in this session mode.":entryWindowExpired?"MISSED · immediate next-candle entry window passed; no late trade.":"WAITING · next-candle entry confirmation is not yet available.","M1");
  const zoneInvalidated = String(stages[4]?.detail||"").includes("INVALIDATED"), sweepWasInvalidated = String(stages[2]?.detail||"").includes("INVALIDATED");
  if (zoneInvalidated || sweepWasInvalidated || entryWindowExpired) plan = null;
  if (plan && !planMeetsRR(plan)) plan = null;
  if (!plan && stages[5]?.confirmed && !monitorOnly) {
    stages[5] = stage(STAGE_NAMES[5], 0, false, "REJECTED · opposing liquidity cannot provide the minimum " + profile.minRR.toFixed(2) + ":1 reward-to-risk. Keep scanning for another liquidity setup.", "M1");
  }
  for (let i = 1; i < 6; i++) {
    if (!stages[i - 1].confirmed) {
      const expiredPrevious = stages[i - 1]?.status === "EXPIRED";
      stages[i] = stage(STAGE_NAMES[i], 0, false, expiredPrevious
        ? "WAITING · the previous entry window expired. A fresh liquidity setup must progress through the stages before M1 validation."
        : "WAITING · Stage " + i + " is not confirmed.", stages[i].timeframe);
    }
  }
  const calculatedProgress=calculateProgress(stages);
  const completed=calculatedProgress.completedStages,progress=calculatedProgress.progress;
  const completedStages=completed;
  const finalSweepConfirmed=!!stages[2]?.confirmed&&!!sweep&&!sweepInvalidated;
  const setupId = finalSweepConfirmed ? [symbol, direction, chosen.price.toFixed(8), sweep.candle.time, session].join("|") : (prior.id || [symbol, direction, chosen.price.toFixed(8), "pending", session].join("|"));
  const setup = { id: setupId, symbol, direction, poolLabel: chosen.label, poolPrice: chosen.price, poolQuality: chosen.quality, poolTouches: chosen.touches, poolFormedAt: chosen.formedAt, session, startDistance, sweepExtreme: finalSweepConfirmed ? sweep.extreme : prior.sweepExtreme || null, sweepTime: finalSweepConfirmed ? sweep.candle.time : prior.sweepTime || null, shift: stages[3].confirmed ? (shift?.confirmed ? {candle:shift.candle,breakLevel:shift.breakLevel,fvg:shift.fvg,score:shift.score,confirmed:true} : persistedShift) : null, entryZone, plan:(zoneInvalidated||sweepWasInvalidated||entryWindowExpired)?null:plan, planReady:!(zoneInvalidated||sweepWasInvalidated||entryWindowExpired)&&!!plan, lockedStages: stages.slice(0, completed).map((x, i) => ({ index: i, ...x })), lastProgress: progress, status: entryWindowExpired ? "EXPIRED" : plan ? "VALIDATED" : "ACTIVE", updatedAt: nowSeconds };
  const grade = stages[5].confirmed ? "A" : stages[3].confirmed ? "B" : "C";
  const gradeRank = { C: 0, B: 1, A: 2 };
  const alertEligible = !monitorOnly && mode === "LIVE" && gradeRank[grade] >= gradeRank[profile.minGrade];
  return {
    symbol, direction: plan && !entryWindowExpired ? direction : "WAIT", setupDirection: direction, setupId, status: entryWindowExpired ? "ENTRY WINDOW PASSED" : plan ? "ENTRY READY" : "MONITORING",
    session, mode, grade, profile, progress, completedStages, alertEligible: alertEligible && !entryWindowExpired, stages, planReady: !!plan && !entryWindowExpired, plan: entryWindowExpired ? null : plan, entryWindowExpired,
    lastPrice: price, lastCandleTime: new Date(latest.time * 1000).toISOString(),
    mainLiquidityPools, liquidityLevels: flattenMainLiquidityPools(mainLiquidityPools), liquidityActivity, spread:Number.isFinite(currentSpread)&&currentSpread>=0?currentSpread:null,
    sweep: confirmedSweep ? { direction, level: confirmedSweep.level??chosen.price, levelName:chosen.label, extreme: confirmedSweep.extreme, reclaimClose:confirmedSweep.candle.close, time: confirmedSweep.candle.time } : null,
    entryZone, reason: entryWindowExpired ? "Entry window passed · price has already retraced and continued. No late entry; scanning for fresh liquidity." : contextReason, setup, startDistance, pool: chosen
  };
}
export { DEFAULT_MODES, PROFILE, STAGE_NAMES, sessionAt };

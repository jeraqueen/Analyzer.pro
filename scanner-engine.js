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
  if (london.hour >= 8 && london.hour < 11) return "London";
  if (newYork.hour >= 8 && newYork.hour < 11) return "New York";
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
  const sessionSource=m15.length?m15:m5;
  const session=sessionWindowForNow(sessionSource,now);
  if(session?.bars?.length){
    const last=session.bars.at(-1);
    const tf=m15.length?"M15":"M5",step=m15.length?900:300;
    add("Session High · "+session.name+" · SessionHigh","HIGH",Math.max(...session.bars.map(x=>x.high)),last.time+step,tf,2);
    add("Session Low · "+session.name+" · SessionLow","LOW",Math.min(...session.bars.map(x=>x.low)),last.time+step,tf,2);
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
    const sweep=findSweep(bars,pool,direction,pool.formedAt||0,atr);
    const invalid=!!sweep&&!!latest&&latest.time>sweep.candle.time&&(direction==="BUY"?latest.close<sweep.extreme:latest.close>sweep.extreme);
    const swept=!!sweep&&!invalid,approaching=!swept&&distance<=approachRadius;
    const targets=(levels||[]).filter(x=>x.price!==null&&x.price!==undefined&&Number.isFinite(Number(x.price))&&(direction==="BUY"?x.price>price:x.price<price));
    const target=targets.sort((x,y)=>(x.priority||9)-(y.priority||9)||(direction==="BUY"?x.price-y.price:y.price-x.price))[0];
    const risk=swept?Math.abs(pool.price-sweep.extreme):0,reward=target?Math.abs(target.price-pool.price):0,rr=risk>0?reward/risk:0;
    const setupPotential=swept&&contextOk&&!!target&&rr>=minRR;
    let status="NOT REACHED",detail="Price has not approached this liquidity level.";
    if(invalid){status="SWEEP INVALIDATED";detail="Price closed beyond the sweep extreme; this interaction is invalidated.";}
    else if(setupPotential){status="SWEPT · SETUP POTENTIAL";detail=direction+" sweep of "+level.label+"; estimated opposing-liquidity reward "+rr.toFixed(2)+":1. Swing-break confirmation is still required.";}
    else if(swept){status="SWEPT · WAIT";detail=direction+" sweep of "+level.label+" confirmed; waiting for the required swing break and valid opposing target.";}
    else if(approaching){status="APPROACHING";detail="Price is approaching "+level.label+"; waiting for a wick through the level and a close back inside.";}
    return {...level,status,distance:Number(distance.toPrecision(8)),setupPotential,setupDirection:direction,estimatedRR:Number(rr.toFixed(2)),detail};
  });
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
      latestSweep = { candle: c, extreme: direction === "BUY" ? c.low : c.high, score: 0.30 * pen + 0.40 * rej + 0.20 * disp + 0.10 * wickRatio };
    }
  }
  return latestSweep;
}
function findShift(bars, sweep, direction, atr, threshold, livePrice=null) {
  if (!sweep || !atr) return null;
  // The MSS trigger is the opposing local swing formed before the sweep.
  const before = bars.filter(x => x.time < sweep.candle.time).slice(-40);
  if (!before.length) return null;
  const pivots=confirmedSwings(before,5);
  const requiredSwing=direction==="BUY"?pivots.high:pivots.low;
  if(!requiredSwing)return null;
  const breakLevel=direction==="BUY"?requiredSwing.candle.high:requiredSwing.candle.low;
  const after = bars.filter(x => x.time > sweep.candle.time);
  const live = Number(livePrice);
  const lastAfter = after.at(-1) || null;
  const triggerDistance = Number.isFinite(live) ? Math.abs(breakLevel-live) : Math.abs(breakLevel-(bars.at(-1)?.close ?? breakLevel));
  const liveBeyond = Number.isFinite(live) && (direction === "BUY" ? live > breakLevel : live < breakLevel);
  const liveProgress = clamp(1-triggerDistance/Math.max(atr*3,1e-9));
  let candidate = {
    candle: lastAfter || bars.at(-1), breakLevel, fvg:null,
    score: Math.min(0.95, liveProgress*0.75), confirmed:false,
    triggerDistance, livePrice:Number.isFinite(live)?live:null,
    liveBeyond, closeBeyond:false, displacement:0,
    requiredDisplacement:atr*Math.max(0.42,threshold*0.82)
  };
  for (const c of after) {
    const displacement = Math.abs(c.close-c.open);
    const closeBeyond = direction === "BUY" ? c.close > breakLevel : c.close < breakLevel;
    const prior = bars[bars.indexOf(c)-2];
    const fvg = prior && (direction === "BUY" ? c.low > prior.high : c.high < prior.low);
    const advance = direction === "BUY" ? c.close-sweep.extreme : sweep.extreme-c.close;
    const directionalProgress = clamp(advance/Math.max(atr*2,1e-9));
    const breakProximity = clamp(1-Math.abs(breakLevel-c.close)/Math.max(atr*5,1e-9));
    const liveBreakProgress = Number.isFinite(live) ? liveProgress : 0;
    const bodyScore = clamp(displacement/Math.max(atr*threshold,1e-9));
    const score = Math.min(0.95,0.30*breakProximity+0.25*directionalProgress+0.20*bodyScore+0.10*(fvg?1:0)+0.15*liveBreakProgress);
    const info = {candle:c,breakLevel,fvg:fvg?(direction==="BUY"?{low:prior.high,high:c.low}:{low:c.high,high:prior.low}):null,score,confirmed:false,triggerDistance,livePrice:Number.isFinite(live)?live:null,liveBeyond,closeBeyond,displacement,requiredDisplacement:atr*Math.max(0.42,threshold*0.82)};
    // Confirmation requires an M5 candle close through the trigger with displacement.
    if (closeBeyond) return {...info,confirmed:true,swingCandleTime:requiredSwing.candle.time,swingLevel:breakLevel};
    candidate = info;
  }
  return candidate;
}
export function evaluateSixStage(symbol, data, stored, nowSeconds = Math.floor(Date.now() / 1000)) {
  const d = data || {}, m1 = d["1m"] || [], m5 = d["5m"] || [], m15 = d["15m"] || [], h4 = d["4h"] || [], d1 = d["1d"] || [];
  const latest = m1.at(-1) || m5.at(-1) || m15.at(-1), livePrice=Number(data.livePrice), livePriceTime=Number(data.livePriceTime), price = Number.isFinite(livePrice)&&livePrice>0&&livePriceTime>0&&nowSeconds-livePriceTime<=90?livePrice:(latest?.close||null);
  const session = sessionAt(nowSeconds), modes = { ...DEFAULT_MODES }, monitorOnly = session === "Dead zone" || session === "Asian", mode = monitorOnly ? "MONITOR" : (modes[session] || "OFF");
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
    "Six-level liquidity map "+mappedCount+"/6 · "+mappedDetail+" · pre-market: 04:00–09:30 New York time; day range: current New York calendar day.","M5");
  const mappingProgress=calculateProgress(stages);
  if (!contextOk || !stages[1].confirmed || !pools.length || !atr5) {
    const reason=!contextOk ? contextReason+" · waiting for aligned H4/D1 bias; six-level mapping continues." : !stages[1].confirmed ? "Liquidity mapping is incomplete · waiting for all six required levels." : "Waiting for valid M5 ATR.";
    return { symbol, direction:"WAIT", status:"MONITORING", session, mode, reason, stages, progress:mappingProgress.progress, completedStages:mappingProgress.completedStages, lastPrice:price, lastCandleTime:latest?.time?new Date(latest.time*1000).toISOString():null, mainLiquidityPools, liquidityLevels:flattenMainLiquidityPools(mainLiquidityPools), liquidityActivity, setupId:stored?.activeSetup?.id||stored?.activeSetupId||null };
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
  const storedPoolMatch = eligible.find(p => p.label === storedPrior.poolLabel && Math.abs(p.price-Number(storedPrior.poolPrice)) <= Math.max(Math.abs(Number(storedPrior.poolPrice)||1)*1e-8,1e-9));
  const prior = storedPoolMatch && storedPrior.direction === direction && storedPrior.session === session ? storedPrior : {};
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
  const sweepCandidates=eligible.map(pool=>({pool,sweep:findSweep(m5,pool,direction,pool.formedAt||0,atr5)}))
    .filter(x=>x.sweep)
    .sort((a,b)=>(a.pool.priority||9)-(b.pool.priority||9)||b.sweep.candle.time-a.sweep.candle.time);
  const activeSweep=sweepCandidates[0]||null;
  if(activeSweep)chosen={...activeSweep.pool,proximity:clamp(1-activeSweep.pool.distance/approachRadius)};
  const detectedSweep = activeSweep?.sweep || findSweep(m5, chosen, direction, chosen.formedAt || 0, atr5);
  const persistedSweep = prior.sweepTime && prior.poolLabel===chosen.label && Math.abs(Number(prior.poolPrice)-chosen.price)<Math.max(Math.abs(chosen.price)*1e-8,1e-9) ? (m5.find(c=>c.time===prior.sweepTime) ? {candle:m5.find(c=>c.time===prior.sweepTime),extreme:prior.sweepExtreme,score:1} : {candle:{time:prior.sweepTime,close:direction==="BUY"?chosen.price+atr5*0.01:chosen.price-atr5*0.01},extreme:prior.sweepExtreme,score:1}) : null;
  const sweep = persistedSweep || detectedSweep;
  stages[1] = stage(STAGE_NAMES[1],1,true,"CONFIRMED · all six liquidity levels mapped: "+flattenMainLiquidityPools(mainLiquidityPools).map(x=>x.label+" "+Number(x.price).toPrecision(8)).join(" · "),"M5");
  if (prior.lockedStages?.[2]?.confirmed && sweep) stages[2] = { ...prior.lockedStages[2] };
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
    const sweepLevelPrice = Number(chosen.price);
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
  if (sweepInvalidated) stages[2] = { ...stage(STAGE_NAMES[2], 0, false, "INVALIDATED · price closed beyond the sweep extreme and continued.", "M5"), status: "INVALIDATED" };
  const confirmedSweep = stages[2].confirmed && !sweepInvalidated ? sweep : null;
  const shift = confirmedSweep ? findShift(m5, confirmedSweep, direction, atr5, profile.displacementATR, price) : null;
  if (!confirmedSweep) stages[3] = stage(STAGE_NAMES[3], 0, false, "WAITING · liquidity sweep not confirmed.", "M5");
  else if (prior.lockedStages?.[3]?.confirmed) stages[3] = { ...prior.lockedStages[3] };
  else {
    const trigger = shift?.breakLevel;
    const distance = Number.isFinite(Number(shift?.triggerDistance)) ? Number(shift.triggerDistance) : null;
    const closeText = shift?.closeBeyond ? "Latest M5 close is beyond the trigger" : "Latest M5 close has NOT broken the trigger";
    const liveText = shift?.liveBeyond ? "Live price is beyond the trigger intrabar" : "Live price has not crossed the trigger";
    const displacementText = shift?.closeBeyond
      ? "M5 candle body " + Number(shift.displacement||0).toFixed(5) + " / required " + Number(shift.requiredDisplacement||0).toFixed(5)
      : "A completed M5 close through the trigger is still required";
    const detail = shift
      ? "MSS DEVELOPING · trigger " + Number(trigger).toFixed(5) + " · live distance " + (distance===null?"unavailable":distance.toFixed(5)) + " · " + liveText + " · " + closeText + " · " + displacementText + ". Progress is proximity only; not a confirmed shift."
      : "MSS trigger is being calculated from the pre-sweep M5 swing; no structure confirmation yet.";
    stages[3] = {
      ...stage(STAGE_NAMES[3], Math.max(0.01,shift?.score||0), !!shift?.confirmed,
        shift?.confirmed ? "MSS CONFIRMED · completed M5 candle closed beyond trigger " + Number(trigger).toFixed(5) + " with sufficient displacement. FVG is optional confluence."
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
  const persistedShift = prior.shift || null;
  const confirmedShift = stages[3].confirmed ? (shift?.confirmed ? shift : persistedShift) : null;
  let retracement = 0, entryZone = prior.entryZone || null, entryWindowExpired = false;
  if (confirmedShift) {
    const shiftIndex = m5.findIndex(c => c.time === confirmedShift.candle?.time);
    const priorBars = shiftIndex > 0 ? m5.slice(Math.max(0, shiftIndex - 12), shiftIndex) : m5.slice(-13, -1);
    const obCandle = [...priorBars].reverse().find(c => direction === "BUY" ? c.close < c.open : c.close > c.open);
    const obZone = obCandle ? { low: Math.min(obCandle.open, obCandle.close, obCandle.low), high: Math.max(obCandle.open, obCandle.close, obCandle.high), source: "M5 order block" } : null;
    const fvgZone = confirmedShift.fvg ? { ...confirmedShift.fvg, source: "M5 fair value gap" } : null;
    // Add a lower-timeframe entry route. A strong M5 displacement often does
    // not revisit its original M5 OB/FVG; a fresh M1 imbalance or last opposing
    // candle can provide a tighter, still evidence-based pullback zone.
    const shiftTime = Number(confirmedShift.candle?.time || 0);
    const postShiftM1 = m1.filter(c => c.time > shiftTime).slice(-36);
    const m1Opposing = [...postShiftM1].reverse().find(c => direction === "BUY" ? c.close < c.open : c.close > c.open);
    const m1ObZone = m1Opposing ? {
      low: Math.min(m1Opposing.open,m1Opposing.close,m1Opposing.low),
      high: Math.max(m1Opposing.open,m1Opposing.close,m1Opposing.high),
      source: "M1 order block"
    } : null;
    let m1FvgZone = null;
    for(let i=2;i<postShiftM1.length;i++){
      const a=postShiftM1[i-2],b=postShiftM1[i];
      if(direction==="BUY" && b.low>a.high) m1FvgZone={low:a.high,high:b.low,source:"M1 fair value gap"};
      if(direction==="SELL" && b.high<a.low) m1FvgZone={low:b.high,high:a.low,source:"M1 fair value gap"};
    }
    const candidates = [fvgZone, obZone, m1FvgZone, m1ObZone].filter(z => z && Number.isFinite(z.low) && Number.isFinite(z.high) && z.high > z.low);
    const distanceToZone = z => price < z.low ? z.low - price : price > z.high ? price - z.high : 0;
    // Prefer the nearest valid zone, but do not let a micro-zone formed before
    // the M5 shift or a malformed/out-of-market zone become an entry trigger.
    const selectedZone = candidates.filter(z => z.high > 0 && z.low > 0 && Math.abs(((z.low+z.high)/2)-price) <= Math.max(atr5*8,Math.abs(price)*0.01))
      .sort((a,b) => distanceToZone(a)-distanceToZone(b))[0] || null;
    if (selectedZone) {
      const leg = Math.max(Math.abs(confirmedShift.candle.close - confirmedSweep.extreme), 1e-9);
      const retrace = direction === "BUY" ? (confirmedShift.candle.close - price) / leg : (price - confirmedShift.candle.close) / leg;
      const inside = price >= selectedZone.low && price <= selectedZone.high;
      const depthValid = retrace >= 0.05 && retrace <= 0.85;
      // Track actual impulse retracement, not distance-to-zone alone. Negative depth means the pullback has not started yet; zero is honest and can rise/fall with price.
      retracement = clamp(retrace / 0.85);
      entryZone = { low: selectedZone.low, high: selectedZone.high, source: selectedZone.source };
      const lastM1 = m1.at(-1);
      const m1Rejection = !!lastM1 && (direction === "BUY"
        ? lastM1.close > lastM1.open && lastM1.close >= selectedZone.low
        : lastM1.close < lastM1.open && lastM1.close <= selectedZone.high);
      const reached = inside && depthValid && m1Rejection;
      // A retracement is an expiring opportunity, not a permanent signal.
      // Once M5 price has touched the zone and subsequently continued away
      // beyond its far edge, the original entry window has passed.
      const zoneBars = m5.filter(c => c.time >= Number(confirmedShift.candle?.time || 0));
      const touchedBars = zoneBars.filter(c => c.high >= selectedZone.low && c.low <= selectedZone.high);
      const lastTouch = touchedBars.at(-1);
      const continuation = lastTouch ? zoneBars.filter(c => c.time >= lastTouch.time).at(-1) : null;
      const expiryBuffer = Math.max(atr5 * 0.15, 1e-9);
      const movedAwayAfterTouch = !!lastTouch && !inside && !!continuation && (direction === "BUY"
        ? continuation.close > selectedZone.high + expiryBuffer
        : continuation.close < selectedZone.low - expiryBuffer);
      // Do not pin a market at Stage 4 forever when the impulse runs away.
      // Expire only after 18 completed M5 bars (90 minutes) AND a material
      // extension of 1.5 ATR beyond the untouched entry zone.
      const staleUnretraced = !lastTouch && zoneBars.length >= 18 && (direction === "BUY"
        ? price > selectedZone.high + atr5 * 1.5
        : price < selectedZone.low - atr5 * 1.5);
      entryWindowExpired = movedAwayAfterTouch || staleUnretraced;
      const zoneTf = selectedZone.source.startsWith("M1") ? "M1" : "M5";
      stages[4] = entryWindowExpired
        ? { ...stage(STAGE_NAMES[4], 0, false, "ENTRY WINDOW PASSED · this setup is closed. Do not enter late; the scanner is excluding this swept pool and selecting fresh liquidity.", zoneTf), status: "EXPIRED" }
        : prior.lockedStages?.[4]?.confirmed
          ? { ...prior.lockedStages[4] }
          : stage(STAGE_NAMES[4], reached ? 1 : retracement, reached, reached
            ? "CONFIRMED · price retraced into " + selectedZone.source + " · impulse depth " + (retrace * 100).toFixed(2) + "% · M1 rejection confirmed."
            : !inside && retrace <= 0
              ? "WAITING · no pullback yet. Monitoring M5 and M1 order blocks/FVGs; Stage 5 will rise only as price actually retraces toward a valid zone."
              : inside && !m1Rejection
                ? "ZONE TOUCHED · waiting for a directional M1 rejection/close before confirming the entry opportunity."
                : "Tracking " + selectedZone.source + " · impulse retracement " + (retrace * 100).toFixed(2) + "% · live depth progress " + (retracement * 100).toFixed(2) + "% · valid pullback range 5–85%.", zoneTf);
      const invalid = direction === "BUY" ? m5.at(-1).close < entryZone.low : m5.at(-1).close > entryZone.high;
      if (invalid) stages[4] = { ...stage(STAGE_NAMES[4], 0, false, "INVALIDATED · price closed through the complete entry zone.", "M5"), status: "INVALIDATED" };
    } else {
      stages[4] = stage(STAGE_NAMES[4], 0, false, "WAITING · no usable M5 FVG or opposing order block found after the confirmed shift.", "M5");
    }
  } else stages[4] = stage(STAGE_NAMES[4], 0, false, "WAITING · confirmed M5 structure shift required.", "M5");
  const planMeetsRR = p => {
    if (!p || !["BUY","SELL"].includes(String(p.direction||"").toUpperCase())) return false;
    const entry=Number(p.entry), stop=Number(p.stopLoss), target=Number(p.takeProfit);
    if (![entry,stop,target].every(Number.isFinite)) return false;
    const buy=String(p.direction).toUpperCase()==="BUY";
    if (buy ? !(stop<entry&&target>entry) : !(target<entry&&stop>entry)) return false;
    const risk=Math.abs(entry-stop), reward=Math.abs(target-entry);
    return risk>0 && reward/risk>=profile.minRR;
  };
  let plan = prior.planReady && planMeetsRR(prior.plan) ? prior.plan : null;
  if (stages[4].confirmed && stages[4].status !== "EXPIRED" && !monitorOnly) {
    const m1Last = m1.at(-1), sign = direction === "BUY" ? 1 : -1;
    const buffer = Math.max(atrOf(m1) * 0.08, atr5 * 0.03);
    const stop = sign > 0 ? confirmedSweep.extreme - buffer : confirmedSweep.extreme + buffer;
    const targets = pools.filter(p => sign > 0 ? p.price > price : p.price < price).sort((a, b) => sign > 0 ? a.price - b.price : b.price - a.price);
    let target = targets[0];
    const risk = Math.abs(price - stop), reward = target ? Math.abs(target.price - price) : 0, rr = risk > 0 ? reward / risk : 0;
    const confirmCandle = m1Last && (sign > 0 ? m1Last.close > m1Last.open : m1Last.close < m1Last.open);
    const slOk = Number.isFinite(stop) && (sign > 0 ? stop < confirmedSweep.extreme : stop > confirmedSweep.extreme);
    const tpOk = !!target && reward > 0, rrOk = rr >= profile.minRR;
    const score = 0.40 * (confirmCandle ? 1 : 0) + 0.20 * (slOk ? 1 : 0) + 0.20 * (tpOk ? 1 : 0) + 0.20 * (rrOk ? 1 : 0);
    const valid = !!confirmCandle && slOk && tpOk && rrOk && rangeQualityOk;
    // Never display 100% until every trade-validation condition is true.
    const validationProgress = valid ? 1 : Math.min(0.99, score);
    stages[5] = prior.lockedStages?.[5]?.confirmed
      ? { ...prior.lockedStages[5] }
      : stage(STAGE_NAMES[5], Math.max(0.01,validationProgress), valid, "M1 confirmation " + (confirmCandle ? "yes" : "no") + " · SL " + (slOk ? "valid" : "invalid") + " · TP " + (tpOk ? "valid" : "missing") + " · RR " + rr.toFixed(2) + " (minimum " + profile.minRR.toFixed(2) + ")" + (rangeQualityOk ? "" : " · session range below minimum ATR filter"), "M1");
    if (valid && !prior.lockedStages?.[5]?.confirmed) plan = { direction, entry: price, stopLoss: stop, takeProfit: target.price, riskReward: rr, sizeMultiplier: profile.sizeMultiplier, orderType: "LIMIT" };
  } else stages[5] = stage(STAGE_NAMES[5], 0, false, stages[4].status === "EXPIRED" ? "WAITING · the entry window has passed; no late entry. Scanning for fresh liquidity." : monitorOnly ? "MONITOR ONLY · dead zone; M1 trade validation and entries resume in an active session." : "WAITING · entry-zone retracement not confirmed.", "M1");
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
    mainLiquidityPools, liquidityLevels: flattenMainLiquidityPools(mainLiquidityPools), liquidityActivity,
    sweep: confirmedSweep ? { direction, level: chosen.price, extreme: confirmedSweep.extreme, time: confirmedSweep.candle.time } : null,
    entryZone, reason: entryWindowExpired ? "Entry window passed · price has already retraced and continued. No late entry; scanning for fresh liquidity." : contextReason, setup, startDistance, pool: chosen
  };
}
export { DEFAULT_MODES, PROFILE, STAGE_NAMES, sessionAt };

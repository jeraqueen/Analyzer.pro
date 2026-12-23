const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,Number.isFinite(Number(n))?Number(n):0));
const avg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
const partsCache=new Map();
function nyParts(seconds){
  const key=Number(seconds);if(partsCache.has(key))return partsCache.get(key);
  const p=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(key*1000));
  const v={};for(const x of p)if(x.type!=="literal")v[x.type]=x.value;
  const out={day:v.year+"-"+v.month+"-"+v.day,hour:Number(v.hour),minute:Number(v.minute),minutes:Number(v.hour)*60+Number(v.minute)};
  if(partsCache.size>4000)partsCache.clear();partsCache.set(key,out);return out;
}
function atr(bars){return avg((bars||[]).slice(-14).map(x=>Math.max(x.high-x.low,Math.abs(x.high-x.close),Math.abs(x.low-x.close))))}
function stage(name,progress,confirmed,detail,timeframe,levels=null){
  return {name,progress:confirmed?100:Math.min(99,Math.round(clamp(progress)*100)),confirmed:!!confirmed,status:confirmed?"CONFIRMED":progress>0?"BUILDING":"WAITING",detail,timeframe,levels};
}
function biasOf(bars){
  if(!bars||bars.length<6)return {bias:"UNKNOWN",score:0,detail:"Waiting for at least six completed H4 candles."};
  const recent=bars.slice(-8),first=recent[0],last=recent.at(-1);
  const highs=recent.slice(-4).map(x=>x.high),lows=recent.slice(-4).map(x=>x.low);
  const hh=Math.max(...highs.slice(-2))>Math.max(...highs.slice(0,2));
  const hl=Math.min(...lows.slice(-2))>Math.min(...lows.slice(0,2));
  const lh=Math.max(...highs.slice(-2))<Math.max(...highs.slice(0,2));
  const ll=Math.min(...lows.slice(-2))<Math.min(...lows.slice(0,2));
  if(last.close>first.close&&hh&&hl)return {bias:"BULLISH",score:1,detail:"H4 is making higher highs and higher lows; bullish context."};
  if(last.close<first.close&&lh&&ll)return {bias:"BEARISH",score:1,detail:"H4 is making lower highs and lower lows; bearish context."};
  const span=Math.max(...recent.map(x=>x.high))-Math.min(...recent.map(x=>x.low));
  const drift=Math.abs(last.close-first.close);
  if(span>0&&drift/span<0.25)return {bias:"CONSOLIDATING",score:1,detail:"H4 price is overlapping with limited directional displacement; consolidating context."};
  return {bias:last.close>first.close?"BULLISH":"BEARISH",score:.75,detail:"H4 directional pressure is developing; structure is not yet fully aligned."};
}
function firstH4Range(h4,day,now){
  const candidates=(h4||[]).filter(c=>{const p=nyParts(c.time);return p.day===day&&c.time+14400<=now}).sort((a,b)=>a.time-b.time);
  const c=candidates[0];return c?{high:c.high,low:c.low,openTime:c.time,closeTime:c.time+14400}:null;
}
function previousDayLevels(daily,day){
  const prior=(daily||[]).filter(c=>nyParts(c.time).day<day&&c.time+86400<=Date.now()/1000).sort((a,b)=>b.time-a.time)[0];
  return prior?{pdh:prior.high,pdl:prior.low,day:nyParts(prior.time).day}:null;
}
function premarketLevels(m5,day){
  const bars=(m5||[]).filter(c=>{const p=nyParts(c.time);return p.day===day&&p.minutes>=240&&p.minutes<555});
  return bars.length?{high:Math.max(...bars.map(x=>x.high)),low:Math.min(...bars.map(x=>x.low)),bars:bars.length,from:"04:00",to:"09:15"}:null;
}
function breakRetest(bars,high,low,tf){
  if(!bars||bars.length<5||!(high>low))return null;
  const a=atr(bars),tol=Math.max(a*.18,1e-9),recent=bars.slice(-36);
  for(let i=recent.length-2;i>=1;i--){
    const b=recent[i],dir=b.close>high?"BUY":b.close<low?"SELL":null;
    if(!dir)continue;
    for(let j=i+1;j<recent.length;j++){
      const r=recent[j],touch=dir==="BUY"?r.low<=high+tol&&r.low>=high-tol*2:r.high>=low-tol&&r.high<=low+tol*2;
      const held=dir==="BUY"?r.close>high:r.close<low;
      if(touch&&held)return {direction:dir,level:dir==="BUY"?high:low,breakCandle:b,retestCandle:r,atr:a,timeframe:tf};
    }
  }
  return null;
}
function continuation(bars,setup){
  if(!setup||!bars?.length)return false;
  const later=bars.filter(x=>x.time>=setup.retestCandle.time);
  if(later.length<2)return false;
  const last=later.at(-1),distance=Math.max(setup.atr*.12,1e-9);
  return setup.direction==="BUY"?last.close>setup.retestCandle.high+distance:last.close<setup.retestCandle.low-distance;
}
function openingRange(m15,day,now){
  const c=(m15||[]).find(x=>{const p=nyParts(x.time);return p.day===day&&p.hour===9&&p.minute===30&&x.time+900<=now});
  return c?{high:c.high,low:c.low,openTime:c.time,closeTime:c.time+900}:null;
}
function confirmationM1(m1,dir,afterTime=0){
  const eligible=(m1||[]).filter(c=>c.time>=afterTime);
  if(eligible.length<5)return null;
  const c=eligible.at(-1),prior=eligible.slice(-5,-1);
  const threshold=dir==="BUY"?Math.max(...prior.map(x=>x.high)):Math.min(...prior.map(x=>x.low));
  const confirmed=dir==="BUY"?c.close>c.open&&c.close>threshold:c.close<c.open&&c.close<threshold;
  return {candle:c,threshold,confirmed};
}
export function evaluateStretcher(symbol,data,now=Math.floor(Date.now()/1000)){
  const h4=data["4h"]||[],m30=data["30m"]||[],m15=data["15m"]||[],m5=data["5m"]||[],m1=data["1m"]||[],daily=data["1d"]||[];
  const day=nyParts(now).day,clock=nyParts(now),bias=biasOf(h4),stages=Array(8);
  stages[0]=stage("Context",bias.score,bias.bias!=="UNKNOWN",bias.detail,"H4",{bias:bias.bias});
  const range=firstH4Range(h4,day,now);
  stages[1]=stage("Liquidity Formation",range?1:0,!!range,range?"First completed H4 candle of the New York trading day marked. High "+range.high+" · Low "+range.low+".":"Waiting for the first H4 candle of the New York trading day to close.","H4",range);
  let retest30=null,retest15=null,firstBreak=null,direction=null;
  if(range&&stages[0].confirmed){
    retest15=breakRetest(m15.filter(c=>c.time>=range.closeTime),range.high,range.low,"M15");
    retest30=breakRetest(m30.filter(c=>c.time>=range.closeTime),range.high,range.low,"M30");
    if(retest15&&retest30&&retest15.direction===retest30.direction){
      direction=retest15.direction;firstBreak={direction,level:retest15.level,retets15:retest15,retest30};
    }
  }
  const stage3ok=!!firstBreak;
  const stage3progress=stage3ok?1:range?Math.max(retest15?.direction?0.65:0,retest30?.direction?0.65:0):0;
  stages[2]=stage("Break and Retest",stage3progress,stage3ok,stage3ok?"M15 and M30 both confirmed a break and retest of the first H4 range "+(direction==="BUY"?"high":"low")+".":range?"Waiting for matching M15 and M30 break-and-retest confirmation of the H4 range.":"Waiting for the first H4 range.","M15 + M30",stage3ok?{direction,level:firstBreak.level}:null);
  const cont15=stage3ok&&continuation(m15,retest15),cont30=stage3ok&&continuation(m30,retest30),stage4ok=!!(cont15&&cont30);
  stages[3]=stage("Continuation",stage4ok?1:stage3ok?((cont15||cont30)?0.5:0):0,stage4ok,stage4ok?"Continuation confirmed after the retest on both M15 and M30. Directional follow-through is visible; reversal is not assumed.":stage3ok?"Retest confirmed. Monitoring M15/M30 follow-through before treating the day's continuation as established.":"Waiting for Stage 3 break-and-retest confirmation.","M15 + M30",{direction,continuation15:!!cont15,continuation30:!!cont30});
  const pd=previousDayLevels(daily,day),pre=premarketLevels(m5,day),lockTime=clock.minutes>=555,stage5ok=!!(stage4ok&&pd&&pre&&lockTime);
  const stage5levels=pd&&pre?{pdh:pd.pdh,pdl:pd.pdl,premarketHigh:pre.high,premarketLow:pre.low,previousDay:pd.day,lockedAt:"09:15 America/New_York"}:null;
  stages[4]=stage("Profit Liquidity Targets",stage5ok?1:pd&&pre?Math.min(.9,clock.minutes/555):0,stage5ok,stage5ok?"PDH, PDL, pre-market high and low locked at 09:15 New York time.":"Waiting for 09:15 New York time and complete previous-day/pre-market liquidity levels.","M5 + D1",stage5levels);
  const opening=openingRange(m15,day,now),stage6ok=!!(stage5ok&&opening);
  stages[5]=stage("New York Opening Liquidity",stage6ok?1:clock.minutes>=585?0.6:clock.minutes>=570?0.3:0,stage6ok,stage6ok?"First New York 15-minute candle (09:30–09:45 ET) closed. High "+opening.high+" · Low "+opening.low+".":"Waiting for the New York 09:30–09:45 opening 15-minute candle to close.","M15",opening);
  const second=stage6ok?breakRetest(m5.filter(c=>c.time>=opening.closeTime),opening.high,opening.low,"M5"):null,stage7ok=!!(stage6ok&&second&&second.direction===direction);
  stages[6]=stage("Second Break and Retest",stage7ok?1:stage6ok?(second?.direction?0.65:0):0,stage7ok,stage7ok?"M5 break and retest confirmed in the same direction as the earlier H4-range setup.":stage6ok?"Waiting for a 5-minute break and retest of the New York opening range in the established direction.":"Waiting for the New York opening range.","M5",second?{direction:second.direction,level:second.level}:null);
  const confirm=stage7ok?confirmationM1(m1,direction,second.retestCandle.time):null,stage8ok=!!(stage7ok&&confirm?.confirmed);
  const targets=stage5levels?[
    {label:"Previous Day High",price:stage5levels.pdh},
    {label:"Previous Day Low",price:stage5levels.pdl},
    {label:"Pre-market High",price:stage5levels.premarketHigh},
    {label:"Pre-market Low",price:stage5levels.premarketLow}
  ].filter(x=>direction==="BUY"?x.price>Number(confirm?.candle.close):x.price<Number(confirm?.candle.close)).sort((a,b)=>direction==="BUY"?a.price-b.price:b.price-a.price):[];
  const entry=confirm?.candle.close,stop=direction==="BUY"?confirm?.candle.low:confirm?.candle.high,target=targets[0];
  const risk=Number.isFinite(entry)&&Number.isFinite(stop)?Math.abs(entry-stop):0,reward=target?Math.abs(target.price-entry):0;
  const plan=stage8ok&&target&&risk>0?{direction,entry,stopLoss:stop,takeProfit:target.price,targetLabel:target.label,riskReward:reward/risk,orderType:"MARKET",timeframe:"M1"}:null;
  stages[7]=stage("Entry",stage8ok?1:stage7ok?confirm?.candle?0.6:0:0,stage8ok,stage8ok?(plan?"M1 confirmation candle closed beyond the previous four-candle micro-structure. Entry plan available.":"M1 confirmation candle is valid, but no Stage 5 liquidity target remains in the trade direction. No target plan issued.") :stage7ok?"Waiting for a directional M1 confirmation candle to close beyond the previous four-candle micro-structure.":"Waiting for Stage 7 confirmation.","M1",plan);
  for(let i=1;i<8;i++)if(!stages[i-1].confirmed)stages[i]=stage(stages[i].name,0,false,"WAITING · previous stage is not confirmed.",stages[i].timeframe,stages[i].levels||null);
  let completed=0,fraction=0;for(let i=0;i<8;i++){if(stages[i].confirmed)completed++;else{fraction=Number(stages[i].progress||0)/100;break}}
  const progress=Number(((completed+fraction)*12.5).toFixed(2));
  return {symbol,strategy:"STRETCHER",dayNY:day,nyTime:clock,bias:bias.bias,direction:stage8ok&&plan?direction:"WAIT",status:stage8ok?(plan?"ENTRY READY":"ENTRY CONFIRMED · TARGET UNAVAILABLE"): "MONITORING",progress,completedStages:completed,totalStages:8,stages,range4h:range,firstBreak:stage3ok?{direction,level:firstBreak.level}:null,liquidityTargets:stage5levels,newYorkOpeningRange:opening,secondBreak:second?{direction:second.direction,level:second.level}:null,plan,reason:stages.find(x=>!x.confirmed)?.detail||"All eight stages confirmed."};
}

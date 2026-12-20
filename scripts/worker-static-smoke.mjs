import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const worker=await readFile(new URL("../worker.js",import.meta.url),"utf8");
const required=[
  'url.pathname === "/api/home"',
  'url.pathname === "/api/market-candles"',
  'url.pathname === "/api/calendar"',
  'url.pathname === "/api/analyze"',
  'url.pathname === "/api/chat"',
  'url.pathname.startsWith("/api/ctrader/")',
  'url.pathname === "/api/execute-trade"',
  'url.pathname === "/api/signals"',
  'url.pathname === "/api/mt5/signals"'
];
for(const route of required)assert.ok(worker.includes(route),"Existing route missing: "+route);
assert.ok(worker.includes("CTRADER_KV"),"Existing cTrader KV integration was removed.");
assert.ok(worker.includes("SPREAD: N/A (no bid/ask feed)"),"Market Page must explicitly show unavailable spread data.");
assert.ok(worker.includes("SCANNER_FORCE_PAPER"),"Staging PAPER lock is missing.");
assert.ok(worker.includes('fetch("/api/signals?fresh=1"'),"Browser must render the Worker scanner endpoint.");
assert.ok(!worker.includes("function sigSMC"),"Duplicate browser/server SMC calculator remains.");
assert.ok(!worker.includes("four-stage")&&!worker.includes("eight-stage"),"Legacy stage model remains in the app.");
console.log(JSON.stringify({existingRoutesPreserved:required,ctraderKVPreserved:true,browserUsesWorkerOutput:true,legacyCalculatorsRemoved:true},null,2));

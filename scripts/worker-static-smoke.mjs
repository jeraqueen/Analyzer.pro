import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const [worker,staging]=await Promise.all([readFile(new URL("../worker.js",import.meta.url),"utf8"),readFile(new URL("../wrangler.staging.jsonc",import.meta.url),"utf8")]);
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
assert.ok(worker.includes("async function proxyFetchKraken"),"24/7 crypto markets must have an independent Kraken OHLC fallback.");
assert.ok(worker.includes("proxyFetchKraken(sym,tf)"),"Crypto scanner must attempt the Kraken fallback.");
assert.ok(!worker.includes('id="marketView"'),"Removed Market page markup remains.");
assert.ok(!worker.includes('data-view="market"'),"Removed Market navigation item remains.");
assert.ok(!worker.includes("renderMarketLoading"),"Removed Market page loading renderer remains.");
assert.ok(!worker.includes("marketView"),"Removed Market page event references remain.");
assert.ok(worker.includes("SCANNER_FORCE_PAPER"),"Staging PAPER lock is missing.");
assert.ok(staging.includes('"name": "analyzer-pro-staging"'),"Separate staging Worker name missing.");
assert.ok(staging.includes('"SCANNER_FORCE_PAPER": "true"'),"Staging does not force PAPER mode.");
assert.ok(staging.includes('"v1-staging-scanner-sqlite"'),"Staging Durable Object migration is missing.");
assert.ok(!staging.includes("CTRADER_KV"),"Staging must not bind the production cTrader credentials KV.");
assert.ok(worker.includes('fetch("/api/signals?fresh=1"'),"Browser must render the Worker scanner endpoint.");
assert.ok(!worker.includes("function sigSMC"),"Duplicate browser/server SMC calculator remains.");
assert.ok(!worker.includes("four-stage")&&!worker.includes("eight-stage"),"Legacy stage model remains in the app.");
console.log(JSON.stringify({existingRoutesPreserved:required,ctraderKVPreserved:true,browserUsesWorkerOutput:true,legacyCalculatorsRemoved:true},null,2));

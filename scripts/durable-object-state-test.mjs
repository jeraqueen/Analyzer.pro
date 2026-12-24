import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ScannerStateDO } from "../scanner-state.js";

function makeContext() {
  const db = new DatabaseSync(":memory:");
  let writes = 0;
  const sql = {
    exec(query, ...params) {
      const q = query.trim();
      if (/^(CREATE|DROP|ALTER)/i.test(q)) { db.exec(query); return { toArray:()=>[], one:()=>undefined }; }
      const statement = db.prepare(query);
      if (/^SELECT/i.test(q)) {
        const rows = statement.all(...params);
        return { toArray:()=>rows, one:()=>rows[0] };
      }
      statement.run(...params);
      if (/^(INSERT|UPDATE|DELETE)/i.test(q)) writes++;
      return { toArray:()=>[], one:()=>undefined };
    }
  };
  return { db, get writes(){return writes;}, ctx:{storage:{sql},blockConcurrencyWhile:fn=>fn()} };
}
async function stateFor(ctx) {
  const object = new ScannerStateDO(ctx,{});
  const response = await object.fetch(new Request("https://scanner-state/state"));
  assert.equal(response.status,200);
  return { object, state:await response.json() };
}
const a=makeContext(),b=makeContext();
const first=await stateFor(a.ctx),second=await stateFor(b.ctx);
assert.deepEqual(first.state.modes,{Asian:"PAPER",London:"LIVE","New York":"LIVE"});
assert.deepEqual(second.state.modes,{Asian:"PAPER",London:"LIVE","New York":"LIVE"});
const stored={
  modes:{Asian:"OFF",London:"PAPER","New York":"LIVE"},
  setups:{
    "__active":"XRPUSD|BUY|0.50|1797632100|London",
    "XRPUSD|BUY|0.50|1797632100|London":{
      id:"XRPUSD|BUY|0.50|1797632100|London",
      lockedStages:[{index:0,confirmed:true,progress:100},{index:1,confirmed:true,progress:100}],
      history:[
        {type:"PAUSED",reason:"Session boundary: Asian → London",at:1797632100},
        {type:"CANCELLED",reason:"Price closed beyond sweep extreme.",at:1797632400}
      ]
    }
  },
  journal:[{setupId:"XRPUSD|BUY|0.50|1797632100|London",symbol:"XRPUSD",status:"OPEN",reason:"PAPER mode · journal only"}]
};
const saved=await first.object.fetch(new Request("https://scanner-state/state",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(stored)}));
assert.equal(saved.status,200);
const verify=await first.object.fetch(new Request("https://scanner-state/state"));
const persisted=await verify.json();
assert.deepEqual(persisted.modes,stored.modes);
assert.deepEqual(persisted.setups[stored.setups.__active].lockedStages,stored.setups[stored.setups.__active].lockedStages);
assert.deepEqual(persisted.setups[stored.setups.__active].history,stored.setups[stored.setups.__active].history);
assert.equal(persisted.journal.length,1);
// Volatile market snapshots must update the in-memory response without
// consuming another Durable Objects row write.
const beforeVolatileWrite=a.writes;
const volatile=structuredClone(stored);
volatile.setups[stored.setups.__active].progress=41.67;
volatile.setups[stored.setups.__active].lastPrice=0.8652;
volatile.setups[stored.setups.__active].updatedAt=Date.now();
volatile.journal[0].currentPrice=0.8652;
volatile.journal[0].liveR=0.4;
const noOp=await first.object.fetch(new Request("https://scanner-state/state",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(volatile)}));
assert.equal(noOp.status,200);
assert.equal((await noOp.json()).persisted,false);
assert.equal(a.writes,beforeVolatileWrite);
// Confirmed H4/H1 milestones survive reload; they are not obsolete sweep stages.
const restarted=await stateFor(a.ctx);
assert.deepEqual(restarted.state.setups[stored.setups.__active].lockedStages,stored.setups[stored.setups.__active].lockedStages);
const isolated=await second.object.fetch(new Request("https://scanner-state/state"));
assert.deepEqual((await isolated.json()).modes,{Asian:"PAPER",London:"LIVE","New York":"LIVE"});
console.log(JSON.stringify({sqliteBacked:true,defaultModes:persisted.modes,lockedStages:persisted.setups[stored.setups.__active].lockedStages.length,pauseCancelHistory:persisted.setups[stored.setups.__active].history,journalEntries:persisted.journal.length,volatileUpdatesAvoidWrites:true,perObjectIsolation:true},null,2));
a.db.close();b.db.close();

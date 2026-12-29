const assert=require("node:assert/strict"),fs=require("node:fs");
const {engine,mergeRows,fingerprint,makeReport,MODEL_VERSION}=require("./double-fly-model.cjs");
const {run}=require("./sync-double-fly.cjs");
const pool=JSON.parse(fs.readFileSync("double-fly-history.json")),prior=JSON.parse(fs.readFileSync("double-fly-lab.json"));
for(const g of ["fc3d","pl3"]){const data=pool.games[g],r=prior.games[g];assert.ok(data.length>=1000);assert.equal(data.length,new Set(data.map(x=>x.issue)).size);assert.equal(r.key,fingerprint(data));assert.equal(r.version,MODEL_VERSION);assert.equal(r.latest.issue,data[0].issue);assert.equal(r.pairs.length,10);assert.equal(new Set(r.pairs).size,10);assert.equal(engine.pairBaseline(r.pairs),0.492);assert.equal(r.backtest.n,500);assert.ok(r.backtest.hits<=r.backtest.n);const p=engine.predict(data,data[0].num);assert.deepEqual([...p.pairPrimary,...p.pairBackup],r.pairs)}
const newer={issue:"2026349",date:"2026-12-29",num:"000"};
const merged=mergeRows(pool.games.fc3d,[newer]);assert.equal(merged.length,pool.games.fc3d.length+1);assert.equal(merged[0].issue,newer.issue);assert.equal(mergeRows(merged,[newer]).length,merged.length);
assert.deepEqual(run(pool,prior,{draws:[]},{draws:[]}).report,prior);
const html=fs.readFileSync("index.html","utf8"),sw=fs.readFileSync("sw.js","utf8");assert.ok(html.includes('data-open="double-fly-lab"'));assert.ok(html.includes('data-open="wuxing"'));assert.ok(sw.includes('double-fly-lab.js?v=1'));
console.log("Double-fly model invariant, safe merge, retained old route and cached report passed");

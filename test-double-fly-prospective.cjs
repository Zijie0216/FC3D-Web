const assert=require("node:assert/strict"),fs=require("node:fs");
const {empty,advance,summary,nextIssue,MODEL}=require("./track-double-fly.cjs");
const {engine}=require("./double-fly-validation-model.cjs");
const raw=JSON.parse(fs.readFileSync("double-fly-history.json","utf8"));
const pool={games:Object.fromEntries(Object.entries(raw.games).map(([g,rows])=>[g,rows.filter(r=>r.issue<"2026349")]))};
const initial=advance(empty(),pool,"2026-12-29T10:00:00.000Z");
for(const game of ["fc3d","pl3"]){const rec=initial.games[game][0];assert.equal(rec.issue,"2026349");assert.equal(rec.baseIssue,"2026348");assert.equal(rec.model,MODEL);assert.equal(rec.status,"pending");assert.equal(Object.keys(rec.anchors).length,55);assert.equal(rec.pairs.length,10);assert.equal(engine.pairBaseline(rec.pairs),.492);assert.equal(summary(initial).games[game].tested,0)}
assert.deepEqual(advance(initial,pool,"2026-12-29T11:00:00.000Z"),initial);
const a={issue:"2026349",date:"2026-12-29",num:"000"};
const after={games:{fc3d:[a,...pool.games.fc3d],pl3:[a,...pool.games.pl3]}};
const settled=advance(initial,after,"2026-12-29T14:00:00.000Z");
for(const game of ["fc3d","pl3"]){const before=initial.games[game][0],r=settled.games[game][0];assert.equal(r.status,"settled");assert.deepEqual(r.anchors,before.anchors);assert.equal(r.forecastAt,before.forecastAt);assert.equal(r.actual.num,"000");assert.equal(settled.games[game][1].issue,"2026350");assert.equal(summary(settled).games[game].tested,1);for(const [k,nums] of Object.entries(r.anchors))assert.equal(summary(settled).games[game].byAnchor[k].hits,Number(nums.includes("000")))}
assert.deepEqual(advance(settled,after,"2026-12-29T14:10:00.000Z"),settled);
const missed=advance(empty(),after,"2026-12-29T14:00:00.000Z");assert.equal(missed.games.fc3d[0].status,"missed");assert.equal(summary(missed).games.fc3d.tested,0);assert.equal(summary(missed).games.fc3d.missed,1);assert.equal(missed.games.fc3d[0].anchors,undefined);
const late=advance(empty(),pool,"2026-12-29T13:01:00Z"),lateThen=advance(late,after,"2026-12-29T14:00:00Z");assert.equal(lateThen.games.fc3d[0].status,"missed");assert.equal(summary(lateThen).games.fc3d.tested,0);
assert.equal(nextIssue({issue:"2026351",date:"2026-12-31"}),"2027001");
const fixtures=Array.from({length:500},(_,i)=>({issue:i<3?String(2026349+i):String(2027001+i-3),date:i<3?"2026-12-31":"2027-01-01",num:"000"}));const exhausted=advance(empty(),{games:{fc3d:fixtures,pl3:fixtures}},"2028-12-31T14:00:00Z");assert.equal(exhausted.games.fc3d.length,500);assert.equal(summary(exhausted).games.fc3d.observed,500);assert.equal(summary(exhausted).games.fc3d.pending,null);
const real=JSON.parse(fs.readFileSync("double-fly-prospective.json","utf8")),realSummary=JSON.parse(fs.readFileSync("double-fly-prospective-summary.json","utf8"));assert.deepEqual(summary(real),realSummary);
console.log("Verified pending seed, before-cutoff timestamps, settlement, missing/late never backfilled, model snapshot, deduplication and cross-year transition.");

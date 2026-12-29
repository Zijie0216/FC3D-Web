/* Append official, already-published FC3D/PL3 draws; do not truncate historical pool. */
const fs=require("node:fs");
const {mergeRows,fingerprint,makeReport,withDirect,MODEL_VERSION,DIRECT_VERSION}=require("./double-fly-model.cjs");
const pp="double-fly-history.json",rp="double-fly-lab.json";
const read=p=>JSON.parse(fs.readFileSync(p,"utf8"));
const write=(p,obj)=>{const tmp=p+".tmp";fs.writeFileSync(tmp,JSON.stringify(obj)+"\n");fs.renameSync(tmp,p)};
function run(pool,prior,fc,pl){
 const games={fc3d:mergeRows(pool.games.fc3d,fc.draws),pl3:mergeRows(pool.games.pl3,pl.draws)};
 const report={version:MODEL_VERSION,games:{}};
 for(const [game,rows] of Object.entries(games)){
  const old=prior?.games?.[game],key=fingerprint(rows);
  const unchanged=old?.key===key&&old?.version===MODEL_VERSION&&old?.pairs?.length===10;
  report.games[game]=unchanged?(old.directVersion===DIRECT_VERSION&&Object.keys(old.directByAnchor||{}).length===55?old:withDirect(rows,old)):makeReport(rows);
 }
 return {pool:{...pool,games},report};
}
if(require.main===module){
 const pool=read(pp),prior=read(rp);
 const next=run(pool,prior,read("draws.json"),read("pl3-draws.json"));
 if(JSON.stringify(pool)!==JSON.stringify(next.pool))write(pp,next.pool);
 if(JSON.stringify(prior)!==JSON.stringify(next.report))write(rp,next.report);
 for(const [g,r] of Object.entries(next.report.games))console.log(g,r.latest.issue,r.latest.num,"pool",r.count,"backtest",r.backtest.hits+"/"+r.backtest.n);
}
module.exports={run};

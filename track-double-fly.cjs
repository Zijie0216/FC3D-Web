/* Prospective evaluation only. Predictions are locked before the target draw.
   Frozen pair-anchor-v3 code is separate from future app revisions. */
const fs=require("node:fs");
const {engine,mergeRows,withDirect}=require("./double-fly-validation-model.cjs");
const START="2026349",LIMIT=500,MODEL="triangle-bridge-v1/pair-anchor-v3/20261229";
const games=["fc3d","pl3"];
const anchors=[];for(let a=0;a<10;a++){anchors.push(String(a));for(let b=a+1;b<10;b++)anchors.push(String(a)+String(b))}
function nextIssue(row){return row.date.endsWith("-12-31")?String(+row.issue.slice(0,4)+1)+"001":String(Number(row.issue)+1)}
function validForecast(rec,result){
 const cutoff=Date.parse(result.date+"T21:00:00+08:00");
 const ts=Date.parse(rec.forecastAt||"");
 return rec.model===MODEL&&rec.issue===result.issue&&Number.isFinite(ts)&&Number.isFinite(cutoff)&&ts<cutoff&&rec.pairs?.length===10&&anchors.every(k=>Array.isArray(rec.anchors?.[k])&&rec.anchors[k].length===10&&new Set(rec.anchors[k]).size===10)
}
function evaluate(rec,row){
 const actual={issue:row.issue,date:row.date,num:row.num};
 if(!validForecast(rec,actual))return {...rec,status:"missed",actual,missReason:rec.forecastAt?"forecast_not_valid_before_cutoff":"no_locked_forecast",hitAnchors:[],pairHit:null};
 const pairSet=new Set(rec.pairs);
 return {...rec,status:"settled",actual,hitAnchors:anchors.filter(k=>rec.anchors[k].includes(row.num)),pairHit:engine.pairs(row.num).some(p=>pairSet.has(p))};
}
function lockForecast(rows,now,forecast){
 const last=rows[0],issue=nextIssue(last);
 const p=forecast?forecast(rows):engine.predict(rows,last.num,null,true);
 if(p.error)throw Error(p.error);
 const pairs=[...p.pairPrimary,...p.pairBackup];
 const direct=p.directByAnchor||withDirect(rows,{pairs}).directByAnchor;
 if(pairs.length!==10||new Set(pairs).size!==10||engine.pairBaseline(pairs)!==.492||Object.keys(direct).length!==55||!anchors.every(k=>direct[k]?.length===10&&new Set(direct[k]).size===10&&direct[k].every(n=>/^\d{3}$/.test(n)&&[...k].every(d=>n.includes(d))&&engine.pairs(n).some(pair=>pairs.includes(pair)))))throw Error("invalid locked forecast");
 return {issue,baseIssue:last.issue,baseDate:last.date,baseNum:last.num,model:MODEL,forecastAt:now,status:"pending",pairs,anchors:direct};
}
function advance(ledger,pool,now=new Date().toISOString(),forecast){
 if(!Number.isFinite(Date.parse(now)))throw Error("invalid execution time");
 if(ledger.model!==MODEL||ledger.start!==START||ledger.limit!==LIMIT)throw Error("ledger model version changed; do not mix cohorts");
 const output={...ledger,games:{}};
 for(const game of games){
  const rows=mergeRows(pool.games[game]);if(!rows.length)throw Error("no official data");
  // Only future target periods, sorted by issue; do not recreate forecasts for draws already known.
  const actuals=rows.filter(r=>r.issue>=START).reverse().slice(0,LIMIT);
  const existing=new Map((ledger.games[game]||[]).map(r=>[r.issue,r]));
  const next=[];
  for(const a of actuals){
   const old=existing.get(a.issue)||{issue:a.issue};
   if(old.actual?.issue===a.issue&&old.actual.date===a.date&&old.actual.num===a.num&&(old.status==="settled"||old.status==="missed"))next.push(old);
   else next.push(evaluate(old,a));
  }
  if(actuals.length<LIMIT){
   const latest=rows[0],expected=nextIssue(latest);
   if(expected>=START){
    const old=existing.get(expected);
    if(old?.status==="pending")next.push(old);
    else next.push(lockForecast(rows,now,forecast));
   }
  }
  output.games[game]=next;
 }
 return output;
}
function empty(){return {schema:1,model:MODEL,start:START,limit:LIMIT,games:{fc3d:[],pl3:[]}}}
function summary(ledger){
 const out={schema:1,model:ledger.model,start:ledger.start,limit:ledger.limit,games:{}};
 for(const game of games){
  const list=ledger.games[game]||[],s=list.filter(r=>r.status==="settled"),missed=list.filter(r=>r.status==="missed"),pending=list.find(r=>r.status==="pending"),stats=Object.fromEntries(anchors.map(k=>[k,{tested:s.length,hits:0}]));
  for(const r of s)for(const a of r.hitAnchors||[])if(stats[a])stats[a].hits++;
  out.games[game]={observed:s.length+missed.length,tested:s.length,missed:missed.length,pairHits:s.filter(r=>r.pairHit).length,pending:pending?{issue:pending.issue,forecastAt:pending.forecastAt}:null,byAnchor:stats,lastActual:[...s,...missed].sort((a,b)=>b.issue.localeCompare(a.issue))[0]?.actual||null};
 }
 return out;
}
if(require.main===module){
 const read=p=>JSON.parse(fs.readFileSync(p,"utf8")),write=(p,obj)=>{const txt=JSON.stringify(obj)+"\n";if(fs.existsSync(p)&&fs.readFileSync(p,"utf8")===txt)return;const tmp=p+".tmp";fs.writeFileSync(tmp,txt);fs.renameSync(tmp,p)};
 const p="double-fly-prospective.json",q="double-fly-prospective-summary.json",old=fs.existsSync(p)?read(p):empty(),newLedger=advance(old,read("double-fly-history.json"));
 write(p,newLedger);const s=summary(newLedger);write(q,s);
 for(const g of games){const t=s.games[g];console.log(g,"observed",t.observed,"valid",t.tested,"missed",t.missed,"locked next",t.pending?.issue||"complete")}
}
module.exports={empty,advance,summary,nextIssue,MODEL,LIMIT,START};

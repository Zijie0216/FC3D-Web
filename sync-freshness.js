/* Choose the freshest valid public mirror per dataset without rolling back.
   Published results only; simulated records stay in their own feed. */
const syncFreshness=(()=>{
 const issue=v=>/^20\d{5}$/.test(String(v??""));
 const num=v=>/^\d{3}$/.test(String(v??""));
 const validRow=(r,dated)=>r&&issue(r.issue)&&num(r.num)&&(!dated||/^\d{4}-\d{2}-\d{2}$/.test(String(r.date))&&r.date.slice(0,4)===String(r.issue).slice(0,4));
 const rows=(snap,dated)=>Array.isArray(snap?.draws)?snap.draws.filter(r=>validRow(r,dated)).map(r=>({...r,issue:String(r.issue),num:String(r.num)})).sort((a,b)=>b.issue.localeCompare(a.issue)):[];
 const latest=(snap,dated)=>rows(snap,dated)[0]?.issue||"";
 const stamp=snap=>String(snap?.checkedAt||snap?.updatedAt||snap?.lastSuccessAt||snap?.publishedAt||"");
 function mergeRows(snapshots,dated=true,limit=1000){
  const candidates=snapshots.filter(s=>rows(s,dated).length).sort((a,b)=>latest(b,dated).localeCompare(latest(a,dated))||stamp(b).localeCompare(stamp(a)));
  if(!candidates.length)return null;
  const known=new Map();
  for(const c of candidates)for(const r of rows(c,dated))if(!known.has(r.issue))known.set(r.issue,r);
  return {...candidates[0],draws:[...known.values()].sort((a,b)=>b.issue.localeCompare(a.issue)).slice(0,limit)};
 }
 function mergeFeeds(snapshots){
  const valid=snapshots.filter(s=>s&&typeof s.feeds==="object"&&s.feeds);
  if(!valid.length)return null;
  const keys=[...new Set(valid.flatMap(s=>Object.keys(s.feeds)))],feeds={};
  for(const key of keys){
   const list=valid.map(s=>s.feeds[key]).filter(Boolean);
   feeds[key]=mergeRows(list,false,100)||list.sort((a,b)=>stamp(b).localeCompare(stamp(a)))[0];
  }
  return {...valid.sort((a,b)=>stamp(b).localeCompare(stamp(a)))[0],feeds};
 }
 function mergeReviews(snapshots){
  const selected=new Map();
  for(const s of snapshots)for(const r of Array.isArray(s?.records)?s.records:[]){
   if(!issue(r?.baseIssue)||!Array.isArray(r.picks)||r.picks.length!==10||!r.picks.every(num))continue;
   const old=selected.get(r.baseIssue);
   const resolved=r.result&&issue(r.result.issue)&&num(r.result.num);
   if(!old||(!old.result&&resolved))selected.set(r.baseIssue,{...r,result:resolved?r.result:null});
  }
  return [...selected.values()].sort((a,b)=>String(b.baseIssue).localeCompare(String(a.baseIssue))).slice(0,1000);
 }
 function historyKey(data){return (Array.isArray(data)?data:[]).map(r=>r.issue+":"+r.num).join("|")}
 return {mergeRows,mergeFeeds,mergeReviews,historyKey,validRow};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=syncFreshness;

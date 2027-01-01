/* Independent historical ranking using the existing public Bozhong calculators.
   Equal-outcome reference pool 000–999; scores are descriptive, not probabilities. */
(function(root){
"use strict";
const node=typeof module!=="undefined"&&module.exports;
const C=node?require("./bozhong-extended-core.js"):root.BozhongPublicExtended;
const D=node?require("./bozhong-distribution-core.js"):root.BozhongDistribution;
const P=node?require("./bozhong-formula.js"):typeof calculateBozhongPublic==="function"?calculateBozhongPublic:null;
const POOL=Array.from({length:1000},(_,i)=>String(i).padStart(3,"0"));
const MODES=Object.keys(D.modes),WINDOW=100;
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const count=(map,v)=>map.set(v,(map.get(v)||0)+1);
const staticGroups=(num,n)=>{
 const result=C.calculate(num,n),p=P(num);
 // The tail+span example already occurs in the expanded library; do not count it twice.
 return [...result.groups.map(g=>g.items.map(x=>String(x[2]))),[String(p.weightedTail),String(p.modFive)]];
};
function features(num,prior,n,stat){
 const prev=prior.at(-1),r={num};
 const dist=MODES.map(mode=>D.values(r,prev,mode).map(group=>group.map(String)));
 const h=C.history(num,prior);
 return {stat:stat||staticGroups(num,n),dist,history:[h.items.map(x=>String(x[2])),h.contextual.map(x=>String(x[2]))]};
}
function mapsFor(groups){return groups.map(g=>g.map(()=>new Map()));}
function observe(model,groups){groups.forEach((g,i)=>g.forEach((v,j)=>{for(const x of Array.isArray(v)?v:[v])count(model[i][j],x);}));}
function nextIssue(r){
 if(!r||!/^\d{7}$/.test(r.issue))return "待官宣";
 const yy=Number(r.issue.slice(0,4)),seq=Number(r.issue.slice(4)),date=String(r.date||"");
 if(date.endsWith("-12-31"))return String(yy+1)+"001";
 if(!date&&seq>=350)return "待官宣";
 return seq<999?String(yy)+String(seq+1).padStart(3,"0"):"待官宣";
}
function forecast(raw,n=3){
 if(!Number.isInteger(n)||n<2||n>9)return null;
 const rows=D.normalize(raw);
 if(rows.length<2*WINDOW)return null;
 const sample=rows.slice(-2*WINDOW),prior=sample.slice(-WINDOW),latest=sample.at(-1);
 const staticCache=new Map(POOL.map(x=>[x,staticGroups(x,n)]));
 const candidates=POOL.map(num=>({num,...features(num,prior,n,staticCache.get(num))}));
 const keys=["stat","dist","history"],ref={},hist={};
 for(const k of keys){ref[k]=mapsFor(candidates[0][k]);hist[k]=mapsFor(candidates[0][k]);}
 for(const f of candidates)for(const k of keys)observe(ref[k],f[k]);
 for(let i=WINDOW;i<sample.length;i++){
  const f=features(sample[i].num,sample.slice(i-WINDOW,i),n,staticCache.get(sample[i].num));
  for(const k of keys)observe(hist[k],f[k]);
 }
 // 100 pseudo-observations shrunk toward the exact uniform 1000-outcome distribution.
 // Multiple correlated features are averaged in their families rather than multiplied
 // as independent probabilities. A descriptive historical lift only, never a forecast probability.
 const score=(k,groups)=>avg(groups.map((g,i)=>avg(g.map((v,j)=>avg((Array.isArray(v)?v:[v]).map(x=>{
  const expected=(ref[k][i][j].get(x)||0)/1000;
  const actual=hist[k][i][j].get(x)||0;
  return expected>0?Math.log((actual+100*expected)/(200*expected)):0;
 }))))));
 const scored=candidates.map(f=>{
  const formula=score("stat",f.stat),distribution=score("dist",f.dist),history=score("history",f.history);
  return {num:f.num,score:.45*formula+.35*distribution+.20*history,formula,distribution,history};
 }).sort((a,b)=>b.score-a.score||a.num.localeCompare(b.num));
 const picks=scored.slice(0,10),digitCounts=Array(10).fill(0);
 for(const p of picks)for(const d of new Set(p.num))digitCounts[Number(d)]++;
 const dan=digitCounts.map((count,digit)=>({digit,count})).sort((a,b)=>b.count-a.count||a.digit-b.digit)[0];
 return {latest,target:nextIssue(latest),sample:WINDOW,lookback:WINDOW,mod:n,
  picks,dan,featureCounts:{static:candidates[0].stat.reduce((s,g)=>s+g.length,0),history:candidates[0].history.reduce((s,g)=>s+g.length,0),distribution:MODES.length},pool:1000};
}
const api={forecast,nextIssue};
if(node){module.exports=api;return;}
root.BozhongNext=api;
const panel=document.getElementById("bz-next");
if(!panel)return;
const $=id=>document.getElementById(id),game=$("bozhong-game"),mod=$("bzlib-mod"),out=$("bz-next-result"),status=$("bz-next-status");
let archive=null,loading=false,last="",error="";
const visible=()=>!$("bozhong-formula").hidden;
function merged(g){
 const live=g==="fc3d"?(typeof draws!=="undefined"?draws:[]):(typeof publishedPl3!=="undefined"?publishedPl3?.draws||[]:[]);
 return D.normalize([...(archive?.[g]||[]),...live]);
}
function render(){
 if(!visible())return;
 const g=game.value,n=Number(mod.value),rows=merged(g),latest=rows.at(-1);
 if(rows.length<200){out.innerHTML="";status.textContent=error||"等待至少200期正式历史档案（100期比较 + 100期前置统计）。";last="";return;}
 const key=g+"|"+n+"|"+rows.slice(-200).map(r=>r.issue+":"+r.num+":"+r.date).join(",");
 if(key===last){status.textContent=(panel.dataset.summary||"")+(error?" · "+error:"");return;}
 try{
  const result=forecast(rows,n);
  if(!result)throw Error("历史数据不足");
  const codes=result.picks.map(p=>p.num);
  const meta=(g==="fc3d"?"福彩3D":"排列三")+" · 截至 "+latest.issue+"期 "+latest.num+" · 下期 "+result.target+" · 最近100期比较";
  panel.dataset.summary=meta;status.textContent=meta+(error?" · "+error:""); 
  out.innerHTML='<div class="trend-recommend-grid"><div class="trend-recommend-card"><h3>参考胆码</h3><strong style="font-size:28px">'+result.dan.digit+'</strong><p class="hint">10组中出现 '+result.dan.count+' 组</p></div><div class="trend-recommend-card"><h3>参考直选首位</h3><strong style="font-size:28px">'+codes[0]+'</strong><p class="hint">历史统计评分排序</p></div></div><div class="direct-five-grid">'+codes.map(c=>'<span>'+c+'</span>').join("")+'</div>'+directFormat.panel(codes);
  last=key;
 }catch(e){out.innerHTML="";status.textContent="计算暂不可用："+e.message;last="";}
}
async function refresh(){
 if(loading||!visible())return;
 loading=true;
 try{
  const r=await fetch("./double-fly-history.json?t="+Date.now(),{cache:"no-store"});
  if(!r.ok)throw Error("HTTP "+r.status);
  const j=await r.json(),next={fc3d:D.normalize(j.games?.fc3d),pl3:D.normalize(j.games?.pl3)};
  if(Object.values(next).some(a=>a.length<200))throw Error("历史档案不足");
  if(archive&&Object.keys(next).some(g=>next[g].at(-1).issue<archive[g].at(-1).issue||next[g].length<archive[g].length))throw Error("历史档案回退");
  archive=next;error="";
 }catch(e){error="联网历史档案刷新失败"+(archive?"，保留已加载档案":"");}
 finally{loading=false;render();}
}
game.addEventListener("change",()=>{render();refresh();});
mod.addEventListener("change",render);
$("bz-next-refresh").addEventListener("click",refresh);
window.addEventListener("fc3d:data-updated",()=>{if(visible()){render();refresh();}});
window.addEventListener("fc3d:extras-updated",()=>{if(visible()){render();refresh();}});
window.addEventListener("hashchange",()=>{if(visible()){render();refresh();}});
new MutationObserver(()=>{if(visible()){render();refresh();}}).observe($("bozhong-formula"),{attributes:true,attributeFilter:["hidden"]});
setInterval(()=>{if(visible()&&!document.hidden)refresh();},60000);
if(visible()){render();refresh();}
})(typeof globalThis!=="undefined"?globalThis:this);

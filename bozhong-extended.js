(function(){
"use strict";
const C=window.BozhongPublicExtended,root=document.getElementById("bz-formula-library");
if(!C||!root)return;
const $=id=>document.getElementById(id),s=$("bozhong-status"),input=$("bozhong-number"),game=$("bozhong-game");
const sections=$("bzlib-static"),hist=$("bzlib-history"),context=$("bzlib-context"),status=$("bzlib-status"),n=$("bzlib-mod");
let archive=null,loading=false,staticKey="",lastRender="",sourceError="";
const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const table=items=>'<div class="bzlib-items">'+items.map(([name,formula,value])=>'<article class="bzlib-item"><div><b>'+esc(name)+'</b><small>'+esc(formula)+'</small></div><strong>'+esc(value)+'</strong></article>').join("")+'</div>';
function render(force=false){
 const num=input.value.trim(),message=s.textContent,selected=game.value,calc=C.calculate(num,Number(n.value));
 const validStatus=message.includes("手动输入")||/\d{7}期/.test(message);
 if(!calc||!validStatus){
  sections.innerHTML="";hist.innerHTML="";context.innerHTML="";staticKey="";lastRender="";status.textContent="请先在上方输入号码并点击计算公式。";return;
 }
 const key=num+":"+n.value;
 if(key!==staticKey||force){
  const opened=new Set(Array.from(sections.querySelectorAll("details[open]"),d=>d.dataset.name));
  sections.innerHTML=calc.groups.map((g,i)=>'<details data-name="'+esc(g.title)+'" '+(opened.has(g.title)||(!staticKey&&i===1)?"open":"")+'><summary>'+esc(g.title)+'（'+g.items.length+'项）</summary>'+table(g.items)+'</details>').join("");
  staticKey=key;
 }
 if(!archive){hist.innerHTML="";context.innerHTML="";status.textContent=sourceError||"正在加载正式开奖历史，静态公式已计算。";return;}
 const rows=archive[selected]||[],issue=message.match(/(\d{7})期/)?.[1]||null;
 if(issue&&!rows.some(r=>r.issue===issue&&r.num===num)){
  hist.innerHTML="";context.innerHTML="";status.textContent="历史档案尚未核对到该期及号码，遗漏统计暂缓。";return;
 }
 const histKey=selected+":"+num+":"+issue+":"+rows.at(-1)?.issue+":"+rows.length;
 if(histKey===lastRender&&!force){if(sourceError)status.textContent+=" · "+sourceError;return;}
 lastRender=histKey;
 const h=C.history(num,rows,issue);
 if(!h){hist.innerHTML="";context.innerHTML="";status.textContent="此号码没有足够的历史记录。";return;}
 hist.innerHTML=table(h.items);context.innerHTML=table(h.contextual);
 status.textContent=(selected==="fc3d"?"福彩3D":"体彩排列三")+" · "+num+" · "+(issue?issue+"期开奖前":"手动输入，截至最新开奖")+" · 历史截止 "+h.cutoff+"（"+h.periods+"期）"+(sourceError?" · "+sourceError:"");
}
async function refresh(){
 if(loading)return;
 loading=true;
 try{
  const res=await fetch("./double-fly-history.json?t="+Date.now(),{cache:"no-store"});
  if(!res.ok)throw Error("HTTP "+res.status);
  const json=await res.json(),next={fc3d:C.normalize(json.games?.fc3d),pl3:C.normalize(json.games?.pl3)};
  if(!next.fc3d.length||!next.pl3.length)throw Error("缺少数据");
  if(archive&&Object.keys(next).some(g=>next[g].length<archive[g].length||next[g].at(-1).issue<archive[g].at(-1).issue))throw Error("发现数据回退");
  const changed=!archive||Object.keys(next).some(g=>JSON.stringify(next[g])!==JSON.stringify(archive[g]));
  archive=next;sourceError="";if(changed)lastRender="";render(true);
 }catch(e){sourceError="历史数据刷新失败"+(archive?"，保留上次档案":"");render(true);}
 finally{loading=false;}
}
function visible(){return !$("bozhong-formula").hidden;}
new MutationObserver(()=>{render();if(visible()&&!archive)refresh();}).observe(s,{childList:true,characterData:true,subtree:true});
new MutationObserver(()=>{if(visible()){render();refresh();}}).observe($("bozhong-formula"),{attributes:true,attributeFilter:["hidden"]});
n.addEventListener("change",()=>render(true));
$("bzlib-refresh").addEventListener("click",refresh);
window.addEventListener("hashchange",()=>{if(visible()){render();refresh();}});
setInterval(()=>{if(visible()&&!document.hidden)refresh();},60000);
if(visible()){render();refresh();}
})();
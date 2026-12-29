(function(){
"use strict";
const C=window.BozhongDistribution,root=document.getElementById("bz-dist");
if(!C||!root)return;
const $=id=>root.querySelector("#bzd-"+id);
let prefs={range:100,color:"red",height:480,pageSize:50};
try{const p=JSON.parse(localStorage.getItem("bzd-settings")||"{}");if([30,50,100,200,500,1000].includes(p.range))prefs.range=p.range;if(["red","blue","green"].includes(p.color))prefs.color=p.color;if([320,480,640].includes(p.height))prefs.height=p.height;if([30,50,100].includes(p.pageSize))prefs.pageSize=p.pageSize;}catch{}
const state={fc3d:{start:0,end:0,follow:true,range:prefs.range},pl3:{start:0,end:0,follow:true,range:prefs.range}};
let data={},game="fc3d",source="",ready=false,loading=false,page=0,result=null;
const mode=()=>$("mode").value;
const repeat=()=>$("repeat").checked;
const rows=()=>data[game]||[];
const st=()=>state[game];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function setLatest(g,range){const a=data[g]||[],s=state[g];s.end=a.length-1;s.start=range==="all"?0:Math.max(0,a.length-Number(range));s.follow=true;s.range=range;}
function options(){
 const a=rows(),s=st(),opts=a.map((r,i)=>'<option value="'+i+'">'+r.issue+'</option>').join("");
 $("start").innerHTML=opts;$("end").innerHTML=opts;
 $("start").value=s.start;$("end").value=s.end;
 $("limit").checked=s.range!=="all"; $("quick").value=String(s.range);
 $("start").disabled=$("end").disabled= !$("limit").checked;
}
function syncRange(){const s=st();$("start").value=s.start;$("end").value=s.end;$("quick").value=String(s.range);$("limit").checked=s.range!=="all";$("start").disabled=$("end").disabled=!$("limit").checked;}
function render(lastPage=true){
 if(!ready||!rows().length)return;
 const a=rows(),s=st();
 result=C.calculate(a,s.start,s.end,mode(),repeat());
 $("definition").textContent=C.modes[mode()].desc+(repeat()?"；连出只记录连续两期同列命中（首个无前值不计）。":"");
 const label=game==="fc3d"?"福彩3D":"体彩排列三";
 $("status").textContent=label+" · 数据 "+a[0].issue+"—"+a.at(-1).issue+"（"+a.length+"期） · 当前 "+a[s.start].issue+"—"+a[s.end].issue+"（"+result.rows.length+"期）";
 $("heat").innerHTML=result.heat.map((group,i)=>'<span><b>'+result.groups[i]+'</b> '+group.map(h=>'<span title="'+h.count+'次">'+h.digit+'</span>').join(" ")+'</span>').join("");
 $("heat-label").textContent="截止所选末期最近"+result.heatPeriods+"个有效期热度（次数降序，同频按数字升序）";
 const pages=Math.max(1,Math.ceil(result.rows.length/prefs.pageSize));
 page=lastPage?pages-1:Math.max(0,Math.min(pages-1,page));
 const shown=result.rows.slice(page*prefs.pageSize,(page+1)*prefs.pageSize);
 $("page-status").textContent="第 "+(page+1)+"/"+pages+" 页 · 显示 "+shown[0].issue+"—"+shown.at(-1).issue;
 $("page-prev").disabled=page===0;$("page-next").disabled=page+1>=pages;
 const heads=result.groups.map(n=>'<th colspan="10">'+n+'</th>').join("");
 const nums=result.groups.map(()=>Array.from({length:10},(_,i)=>'<th scope="col">'+i+'</th>').join("")).join("");
 const body=shown.map(r=>'<tr><th scope="row" class="bzd-issue">'+r.issue+'</th><td class="bzd-num">'+r.num+'</td>'+
 (r.cells?r.cells.map((c,j)=>c.hit?'<td class="bzd-hit">'+j%10+'</td>':'<td class="bzd-miss">'+(c.known?"":"≥")+c.miss+'</td>').join(""):'<td colspan="'+result.stats.length+'">无上期数据</td>')+'</tr>').join("");
 const stats=[["出现次数","count"],["最大连出","maxStreak"],["最大遗漏","maxMiss"]].map(([n,k])=>'<tr><th colspan="2">'+n+'</th>'+result.stats.map(s=>'<td>'+s[k]+'</td>').join("")+'</tr>').join("");
 $("table").innerHTML='<table class="bzd-grid"><thead><tr><th rowspan="2">期号</th><th rowspan="2">开奖号</th>'+heads+'</tr><tr>'+nums+'</tr></thead><tbody>'+body+'</tbody><tfoot>'+stats+'</tfoot></table>';
 $("table").dataset.color=prefs.color;$("table").style.maxHeight=prefs.height+"px";
 $("table").scrollTop=lastPage?$("table").scrollHeight:0;
 $("range-back").disabled=s.start===0;$("range-forward").disabled=s.end>=a.length-1;
}
async function refresh(force=false){
 if(loading)return;
 loading=true;
 try{
  const r=await fetch("./double-fly-history.json?t="+Date.now(),{cache:"no-store"});
  if(!r.ok)throw Error("HTTP "+r.status);
  const json=await r.json(),next={fc3d:C.normalize(json.games?.fc3d),pl3:C.normalize(json.games?.pl3)};
  if(!next.fc3d.length||!next.pl3.length)throw Error("缺少开奖号码");
  if(ready&&Object.keys(next).some(g=>next[g].at(-1).issue<data[g].at(-1).issue||next[g].length<data[g].length))throw Error("数据回退，保留已有记录");
  const old=data;
  const changed=!ready||Object.keys(next).some(g=>JSON.stringify(next[g])!==JSON.stringify(old[g]));
  if(changed){
   data=next;
   for(const g of Object.keys(data)){
    const s=state[g];
    if(!ready||s.follow)setLatest(g,s.range==="custom"?old[g]?.slice(s.start,s.end+1).length||prefs.range:s.range);
    else {
     const first=old[g][s.start]?.issue,last=old[g][s.end]?.issue;
     const a=data[g];s.start=Math.max(0,a.findIndex(r=>r.issue===first));s.end=a.findIndex(r=>r.issue===last);if(s.end<s.start)s.end=s.start;
    }
   }
   ready=true;options();render();
  }else if(force){options();render();}
  source=String(json.source||"历史开奖存档");$("source").textContent="数据来源："+source+"；最近检查 "+new Date().toLocaleTimeString("zh-CN",{hour12:false});
 }catch(e){$("source").textContent="刷新失败："+e.message+(ready?"；当前保留最后一次成功加载的历史数据。":"；请重试。");}
 finally{loading=false;}
}
function rangeChange(){
 if(!ready)return;
 const s=st();s.start=Number($("start").value);s.end=Number($("end").value);if(s.start>s.end){const x=s.end;s.end=s.start;s.start=x;}
 s.range="custom";s.follow=false;syncRange();render();
}
$("game").addEventListener("change",()=>{game=$("game").value;if(ready){options();render();}});
$("quick").addEventListener("change",()=>{if(!ready||$("quick").value==="custom")return;const v=$("quick").value;setLatest(game,v==="all"?v:Number(v));syncRange();render();});
$("limit").addEventListener("change",()=>{if(!ready)return;setLatest(game,$("limit").checked?prefs.range:"all");syncRange();render();});
$("start").addEventListener("change",rangeChange);$("end").addEventListener("change",rangeChange);
for(const [id,dir] of [["range-back",-1],["range-forward",1]])$(id).addEventListener("click",()=>{if(!ready)return;const s=st(),n=Math.max(1,Math.min(1000,Math.floor(Number($("step").value)||1)));[s.start,s.end]=C.shift(s.start,s.end,dir*n,rows().length);s.follow=false;s.range="custom";syncRange();render();});
for(const id of ["mode","repeat"])$(id).addEventListener("change",()=>render());
$("refresh").addEventListener("click",()=>refresh(true));
$("page-prev").addEventListener("click",()=>{page--;render(false)});
$("page-next").addEventListener("click",()=>{page++;render(false)});
$("settings").addEventListener("click",()=>{$("preferences").hidden=!$("preferences").hidden});
for(const [id,k] of [["default","range"],["color","color"],["height","height"],["page-size","pageSize"]]){
 $(id).value=prefs[k];$(id).addEventListener("change",()=>{prefs[k]=k==="color"?$(id).value:Number($(id).value);try{localStorage.setItem("bzd-settings",JSON.stringify(prefs));}catch{}if(k==="range"&&ready){setLatest(game,prefs.range);syncRange();}render();});
}
$("export").addEventListener("click",()=>{
 if(!result)return;
 const columns=result.groups.flatMap(g=>Array.from({length:10},(_,i)=>g+"-"+i));
 const records=[["期号","开奖号",...columns],...result.rows.map(r=>[r.issue,r.num,...(r.cells?r.cells.map((c,j)=>c.hit?"出:"+j%10:(c.known?"":"≥")+c.miss):Array(columns.length).fill(""))]),... [["出现次数","count"],["最大连出","maxStreak"],["最大遗漏","maxMiss"]].map(([n,k])=>[n,"",...result.stats.map(s=>s[k])])];
 const csv="\ufeff"+records.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
 const a=document.createElement("a");a.href=url;a.download=game+"-"+C.modes[mode()].label+"-"+rows()[st().end].issue+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);
});
function visible(){return !root.closest("[data-view]").hidden;}
if(visible())refresh();
window.addEventListener("hashchange",()=>{if(visible())refresh();});
new MutationObserver(()=>{if(visible()&&!ready)refresh();}).observe(root.closest("[data-view]"),{attributes:true,attributeFilter:["hidden"]});
setInterval(()=>{if(visible()&&!document.hidden)refresh();},60000);
})();
/* Independent coverage experiment; older five-element module remains unchanged. */
(()=>{
 const root=document.getElementById("double-fly-lab");if(!root)return;
 const $=id=>document.getElementById(id);
 const active=()=>location.hash==="#double-fly-lab";
 const rate=(n,d)=>d?(100*n/d).toFixed(1)+"%":"—";
 const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let loading=false;
 function latest(game){return game==="fc3d"?(typeof draws!=="undefined"?draws[0]:null):(typeof publishedPl3!=="undefined"?publishedPl3?.draws?.[0]:null)}
 function render(game,r){
  const out=$("double-fly-"+game),current=latest(game);
  if(!r||!/^\d{7}$/.test(String(r.latest?.issue))||!/^\d{3}$/.test(String(r.latest?.num))||!Array.isArray(r.pairs)||r.pairs.length!==10||new Set(r.pairs).size!==10||!r.pairs.every(p=>/^\d{2}$/.test(p))||r.coverage!==.492||!Number.isInteger(r.backtest?.n)||!Number.isInteger(r.backtest?.hits)||!Number.isInteger(r.count)||!Number.isInteger(r.training)||!Number.isInteger(r.staticControl?.n)||!Number.isInteger(r.staticControl?.hits)){
   out.innerHTML='<p class="hint">计算数据暂不可用。</p>';return false;
  }
  if(current&&(String(current.issue)>String(r.latest.issue)||(String(current.issue)===String(r.latest.issue)&&String(current.num)!==String(r.latest.num)))){
   out.innerHTML='<p class="hint">最新开奖 '+safe(current.issue)+'期已同步，等待本期实验计算发布。</p>';return false;
  }
  const chips=r.pairs.map(p=>'<span>'+p+'</span>').join("");
  const n=r.backtest.n,h=r.backtest.hits;
  out.innerHTML='<div class="wuxing-model-tag">正式开奖截至 '+safe(r.latest.issue)+'期 '+safe(r.latest.num)+'</div><h3>新双飞 · 10组覆盖实验</h3><div class="wuxing-chips">'+chips+'</div><button type="button" class="ghost" data-double-copy="'+game+'">复制10组</button><textarea readonly hidden id="double-fly-copy-'+game+'">'+r.pairs.join(" ")+'</textarea><p class="hint">计算池 '+r.count+'期 · 训练最近 '+r.training+'次连续变化<br>逐期实际回测 '+h+'/'+n+'（'+rate(h,n)+'） · 理论覆盖 '+rate(r.coverage,1)+'<br>固定数学对照（不预测） '+r.staticControl.hits+'/'+r.staticControl.n+'（'+rate(r.staticControl.hits,r.staticControl.n)+'）</p>';return true;
 }
 async function refresh(force=false){
  if(loading||(!force&&!active()))return;loading=true;
  const status=$("double-fly-status");
  try{
   const resp=await fetch("./double-fly-lab.json?t="+Date.now(),{cache:"no-store"});if(!resp.ok)throw Error("数据读取失败");
   const json=await resp.json();if(json.version!=="triangle-bridge-v1")throw Error("版本不一致");
   const a=render("fc3d",json.games?.fc3d),b=render("pl3",json.games?.pl3);
   status.textContent=a&&b?"已读取当前实验计算 · 正式开奖同步后自动更新":"部分计算等待同步";
  }catch(e){status.textContent="实验数据读取失败，稍后自动重试。";}finally{loading=false;}
 }
 $("double-fly-refresh").addEventListener("click",()=>refresh(true));
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-double-copy]");if(!b)return;const el=$("double-fly-copy-"+b.dataset.doubleCopy);if(!el)return;try{await navigator.clipboard.writeText(el.value);$("double-fly-status").textContent="已复制10组。"}catch{el.hidden=false;el.focus();el.select();$("double-fly-status").textContent="请长按复制。"}});
 for(const event of ["hashchange","fc3d:data-updated","fc3d:extras-updated"])window.addEventListener(event,()=>refresh());
 setInterval(()=>refresh(),60000);Promise.resolve().then(()=>refresh());
})();

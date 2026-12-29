/* Independent coverage experiment; older five-element module remains unchanged. */
(()=>{
 const root=document.getElementById("double-fly-lab");if(!root)return;
 const $=id=>document.getElementById(id);
 const active=()=>location.hash==="#double-fly-lab";
 const rate=(n,d)=>d?(100*n/d).toFixed(1)+"%":"—";
 const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let loading=false;
 const reports={},selected={},prospective={};
 function showProspective(game,s){const target=$("double-fly-forward-"+game);if(!s||![s.observed,s.tested,s.missed].every(Number.isInteger)||s.observed<0||s.observed>500||s.tested+s.missed!==s.observed){delete prospective[game];target.textContent="未来500期验证暂未同步。";return}prospective[game]=s;const locked=/^\d{7}$/.test(s.pending?.issue||"")?" · 已锁定 "+s.pending.issue+"期（开奖后验时）":"";target.textContent="未来500期验证：已开奖 "+s.observed+"/500 · 有效前瞻 "+s.tested+"期 · 漏记 "+s.missed+"期"+locked;}
 function forwardLine(game,key){const a=prospective[game]?.byAnchor?.[key];if(!a||!Number.isInteger(a.tested)||!Number.isInteger(a.hits))return "";return "<br>该胆前瞻验证："+(a.tested?a.hits+"/"+a.tested+"（"+rate(a.hits,a.tested)+"）":"尚未开奖，不计命中率");}
 const games=["fc3d","pl3"];
 function selectGame(g,focus=false){
  for(const game of games){const chosen=game===g,button=$("double-fly-tab-"+game),pane=$("double-fly-pane-"+game);button.setAttribute("aria-selected",String(chosen));button.tabIndex=chosen?0:-1;pane.hidden=!chosen;if(chosen&&focus)button.focus()}
 }
 for(const g of games){const tab=$("double-fly-tab-"+g);tab.addEventListener("click",()=>selectGame(g));tab.addEventListener("keydown",e=>{if(["ArrowLeft","ArrowRight","Home","End"].includes(e.key)){e.preventDefault();selectGame(e.key==="Home"?"fc3d":e.key==="End"?"pl3":g==="fc3d"?"pl3":"fc3d",true)}})}
 selectGame("fc3d");
 
 function anchorKey(value){return /^\d{1,2}$/.test(value)&&new Set(value).size===value.length?[...value].sort().join(""):""}
 function restore(game){delete selected[game];$("double-fly-dan-"+game).value="";try{localStorage.removeItem("double-fly-anchor-"+game)}catch{}}
 function save(game,key){}
 function renderDirect(game){
  const out=$("double-fly-direct-"+game),key=selected[game],r=reports[game];
  if(!key){out.innerHTML='<p class="hint">输入1–2个不同胆码，计算10组直选。</p>';return}
  if(!r){out.innerHTML='<p class="hint">等待最新正式开奖计算。</p>';return}
  const nums=r.directVersion==="pair-anchor-v3"?r.directByAnchor?.[key]:null;
  const source=(n,i)=>key.length===1?(r.pairs[i]&&[...r.pairs[i],key].sort().join("")===[...n].sort().join("")?r.pairs[i]:""):r.pairs.find(pair=>[...n].some((d,j)=>key.includes(d)&&[...n].filter((_,k)=>k!==j).sort().join("")===pair));
  if(!Array.isArray(nums)||nums.length!==10||new Set(nums).size!==10||!nums.every((n,i)=>/^\d{3}$/.test(n)&&[...key].every(d=>n.includes(d))&&source(n,i))){out.innerHTML='<p class="hint">直选数据暂不可用，等待同步。</p>';return}
  const pairs=nums.map(source);
  out.innerHTML='<div class="wuxing-model-tag">最新开奖 '+safe(r.latest.issue)+'期 '+safe(r.latest.num)+' · 双飞 + 胆码 '+key+'</div><h3>直选参考 · 10组</h3><div class="wuxing-number-grid direct-five-grid">'+nums.map(n=>'<span>'+n+'</span>').join("")+'</div><button type="button" class="ghost" data-double-copy="direct-'+game+'">复制10组直选</button><textarea readonly hidden id="double-fly-copy-direct-'+game+'">'+directFormat.lines(nums)+'</textarea><p class="hint">依次对应双飞：'+pairs.join(" ")+'<br>每组均由当期实际双码与输入胆码组合，再按位置形态评分排列；无随机选号。10组直选公平随机覆盖1%，仅供统计参考。'+forwardLine(game,key)+'</p>';
 }
 function clearReport(game){delete reports[game];renderDirect(game)}
 for(const g of games){
  restore(g);
  $("double-fly-dan-"+g).addEventListener("input",()=>{delete selected[g];save(g,"");renderDirect(g)});
  $("double-fly-direct-run-"+g).addEventListener("click",()=>{const value=$("double-fly-dan-"+g).value.trim(),key=anchorKey(value);if(!key){delete selected[g];save(g,"");$("double-fly-direct-"+g).innerHTML='<p class="hint">请输入1位或2位不同的数字（0–9）。</p>';return}selected[g]=key;save(g,key);renderDirect(g)});
 }
 function latest(game){return game==="fc3d"?(typeof draws!=="undefined"?draws[0]:null):(typeof publishedPl3!=="undefined"?publishedPl3?.draws?.[0]:null)}
 function render(game,r){
  const out=$("double-fly-"+game),current=latest(game);
  if(!r||!/^\d{7}$/.test(String(r.latest?.issue))||!/^\d{3}$/.test(String(r.latest?.num))||!Array.isArray(r.pairs)||r.pairs.length!==10||new Set(r.pairs).size!==10||!r.pairs.every(p=>/^\d{2}$/.test(p))||r.coverage!==.492||!Number.isInteger(r.backtest?.n)||!Number.isInteger(r.backtest?.hits)||!Number.isInteger(r.count)||!Number.isInteger(r.training)||!Number.isInteger(r.staticControl?.n)||!Number.isInteger(r.staticControl?.hits)){
   out.innerHTML='<p class="hint">计算数据暂不可用。</p>';clearReport(game);return false;
  }
  if(current&&(String(current.issue)>String(r.latest.issue)||(String(current.issue)===String(r.latest.issue)&&String(current.num)!==String(r.latest.num)))){
   out.innerHTML='<p class="hint">最新开奖 '+safe(current.issue)+'期已同步，等待本期实验计算发布。</p>';clearReport(game);return false;
  }
  const chips=r.pairs.map(p=>'<span>'+p+'</span>').join("");
  const n=r.backtest.n,h=r.backtest.hits;
  out.innerHTML='<div class="wuxing-model-tag">正式开奖截至 '+safe(r.latest.issue)+'期 '+safe(r.latest.num)+'</div><h3>新双飞 · 10组覆盖实验</h3><div class="wuxing-chips">'+chips+'</div><button type="button" class="ghost" data-double-copy="'+game+'">复制10组</button><textarea readonly hidden id="double-fly-copy-'+game+'">'+r.pairs.join(" ")+'</textarea><p class="hint">计算池 '+r.count+'期 · 训练最近 '+r.training+'次连续变化<br>逐期实际回测 '+h+'/'+n+'（'+rate(h,n)+'） · 理论覆盖 '+rate(r.coverage,1)+'<br>固定数学对照（不预测） '+r.staticControl.hits+'/'+r.staticControl.n+'（'+rate(r.staticControl.hits,r.staticControl.n)+'）</p>';reports[game]=r;renderDirect(game);return true;
 }
 async function refresh(force=false){
  if(loading||(!force&&!active()))return;loading=true;
  const status=$("double-fly-status");
  try{
   const resp=await fetch("./double-fly-lab.json?t="+Date.now(),{cache:"no-store"});if(!resp.ok)throw Error("数据读取失败");
   const json=await resp.json();if(json.version!=="triangle-bridge-v1")throw Error("版本不一致");
   const a=render("fc3d",json.games?.fc3d),b=render("pl3",json.games?.pl3);
   status.textContent=a&&b?"已读取当前实验计算 · 正式开奖同步后自动更新":"部分计算等待同步";
   try{const v=await fetch("./double-fly-prospective-summary.json?t="+Date.now(),{cache:"no-store"});if(!v.ok)throw Error();const s=await v.json();if(s.model!=="triangle-bridge-v1/pair-anchor-v3/20261229"||s.limit!==500)throw Error();for(const g of games){showProspective(g,s.games?.[g]);renderDirect(g)}}catch{for(const g of games){showProspective(g,null);renderDirect(g)}}
  }catch(e){status.textContent="实验数据读取失败，稍后自动重试。";for(const g of games)clearReport(g);}finally{loading=false;}
 }
 $("double-fly-refresh").addEventListener("click",()=>refresh(true));
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-double-copy]");if(!b)return;const el=$("double-fly-copy-"+b.dataset.doubleCopy);if(!el)return;try{await navigator.clipboard.writeText(el.value);$("double-fly-status").textContent="已复制10组。"}catch{el.hidden=false;el.focus();el.select();$("double-fly-status").textContent="请长按复制。"}});
 for(const event of ["hashchange","fc3d:data-updated","fc3d:extras-updated"])window.addEventListener(event,()=>refresh());
 setInterval(()=>refresh(),60000);Promise.resolve().then(()=>refresh());
})();

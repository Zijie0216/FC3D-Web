/* Five-element / double-anchor enumeration. Fixed historical scoring, not a forecast guarantee. */
const wuxing1000=(()=>{
 const D=Array.from({length:10},(_,i)=>String(i)),E=["土","水","火","木","金","土","水","火","木","金"],cycle=["水","木","火","土","金"],control={水:"火",木:"土",火:"金",土:"水",金:"木"};
 const pair=(a,b)=>a<=b?a+b:b+a;
 const pairs=s=>[...new Set([pair(s[0],s[1]),pair(s[0],s[2]),pair(s[1],s[2])])];
 const rel=(a,b)=>{const x=E[+a],y=E[+b];return x===y?"同":cycle[(cycle.indexOf(x)+1)%5]===y?"生":cycle[(cycle.indexOf(y)+1)%5]===x?"被生":control[x]===y?"克":"被克"};
 const trans=(a,b)=>rel(a,b)+(+a%2===+b%2?"同":"异");
 const shape=s=>{const n=[...s].map(Number);return [n[0]+n[1]+n[2],Math.max(...n)-Math.min(...n),n.map(x=>x%3).join("")]};
 const pool=Array.from({length:1000},(_,i)=>{const num=String(i).padStart(3,"0");return {num,pairs:pairs(num),digits:[...num].map(Number),shape:shape(num)}});
 const base={pair:{},sum:{},span:{},route:{}};
 const inc=(o,k)=>o[k]=(o[k]||0)+1;
 for(const p of pool){p.pairs.forEach(x=>inc(base.pair,x));["sum","span","route"].forEach((k,i)=>inc(base[k],p.shape[i]))}
 const hasPair=(num,p)=>pairs(num).includes(p);
 function normalize(rows){
  const by=new Map();
  for(const r of Array.isArray(rows)?rows:[]){
   const issue=String(r?.issue??""),num=String(r?.num??"");
   if(/^20\d{5}$/.test(issue)&&/^\d{3}$/.test(num)&&!by.has(issue))by.set(issue,{issue,num});
  }
  return [...by.values()].sort((a,b)=>b.issue.localeCompare(a.issue));
 }
 function knownAdjacent(older,newer){return +newer.issue===+older.issue+1||(older.issue.slice(0,4)!==newer.issue.slice(0,4)&&+newer.issue.slice(0,4)===+older.issue.slice(0,4)+1&&newer.issue.endsWith("001")&&+older.issue.slice(-3)>=340)}
 function train(rows){
  const h=rows.slice(0,301),pos=Array.from({length:3},()=>({d:Array(10).fill(0),r:{},group:{},joint:{},n:0})),ps={},forms={sum:{},span:{},route:{}};let n=0;
  for(const {num} of h.slice(0,300)){pairs(num).forEach(p=>inc(ps,p));shape(num).forEach((v,i)=>inc(forms[["sum","span","route"][i]],v));n++}
  for(let j=0;j<h.length-1;j++){
   const older=h[j+1],newer=h[j];if(!knownAdjacent(older,newer))continue;
   for(let p=0;p<3;p++){const m=pos[p],a=older.num[p],b=newer.num[p],r=trans(a,b),g=E[+a];m.n++;m.d[+b]++;inc(m.r,r);inc(m.group,g);inc(m.joint,g+"|"+r)}
  }
  return {pos,ps,forms,n};
 }
 const lift=(h,n,b,prior=50)=>(h+prior*b)/((n+prior)*b);
 const byScore=(a,b)=>b.score-a.score||a.num.localeCompare(b.num);
 function predictPrepared(rows,anchor,seed=rows[0]?.num){
  if(!/^\d$/.test(anchor)||!/^\d{3}$/.test(seed||"")||rows.length<301)return null;
  const t=train(rows),weights=t.pos.map((m,p)=>D.map(y=>{const x=seed[p],g=E[+x],r=trans(x,y);return .5*((m.joint[g+"|"+r]||0)+3)/((m.group[g]||0)+30)+.3*((m.r[r]||0)+3)/(m.n+30)+.2*(m.d[+y]+3)/(m.n+30)}));
  const ranked=pool.map(p=>({num:p.num,pairs:p.pairs,score:weights[0][p.digits[0]]*weights[1][p.digits[1]]*weights[2][p.digits[2]]*Math.pow(["sum","span","route"].reduce((v,k,i)=>v*lift(t.forms[k][p.shape[i]]||0,t.n,base[k][p.shape[i]]/1000),1),.15)}));
  const mass=ranked.reduce((s,c)=>s+c.score,0);
  const doubles=D.map(d=>{const num=pair(anchor,d),coverage=base.pair[num],historical=t.ps[num]||0,weighted=ranked.reduce((s,c)=>s+(c.pairs.includes(num)?c.score:0),0)/mass;
   return {num,companion:d,coverage,historical,score:.65*weighted/(coverage/1000)+.35*lift(historical,t.n,coverage/1000),relation:rel(anchor,d)}});
  doubles.sort(byScore);
  const selected=doubles.slice(0,3).map(x=>x.num),allowed=new Set(selected);
  const candidates=ranked.filter(c=>c.num.includes(anchor)&&c.pairs.some(p=>allowed.has(p))).sort(byScore);
  const perFly=new Map();
  for(const c of candidates){const rest=c.num.replace(anchor,"").split("").sort().join("");if(!perFly.has(rest))perFly.set(rest,{num:c.num,fly:rest,pair:selected.find(p=>c.pairs.includes(p)),score:c.score})}
  const picks=[...perFly.values()].sort(byScore).slice(0,10);
  const flys=picks.map(c=>c.fly),selectedCoverage=pool.filter(c=>c.pairs.some(p=>allowed.has(p))).length;
  return {seed,anchor,latest:rows[0],doubles,selected,selectedCoverage,picks,flys,candidateCount:candidates.length,anchorCoverage:pool.filter(c=>c.num.includes(anchor)).length,training:t.n};
 }
 function predict(rows,anchor,seed){return predictPrepared(normalize(rows),anchor,seed)}
 function historyPairs(rows,anchor,limit=1000){const h=normalize(rows).slice(0,limit),counts=Object.fromEntries(D.map(d=>[pair(anchor,d),0]));for(const r of h)for(const p of pairs(r.num))if(p in counts)counts[p]++;return {n:h.length,counts}}
 // 1,000 chronological target draws; each prediction sees only preceding rows.
 async function backtest(rows,anchor,limit=1000,onProgress=()=>{},cancel=()=>false,pause=()=>Promise.resolve()){
  const data=normalize(rows);let n=0,danHits=0,doubleHits=0,directHits=0,groupHits=0,doubleExpected=0;
  for(let i=0;i<data.length-301&&n<limit;i++){
   if(cancel())return null;
   if(!knownAdjacent(data[i+1],data[i]))continue;
   const r=predictPrepared(data.slice(i+1,i+302),anchor);if(!r)continue;
   const actual=data[i].num,sorted=[...actual].sort().join("");
   n++;danHits+=Number(actual.includes(anchor));doubleHits+=Number(r.selected.some(p=>hasPair(actual,p)));directHits+=Number(r.picks.some(p=>p.num===actual));groupHits+=Number(r.picks.some(p=>[...p.num].sort().join("")===sorted));doubleExpected+=r.selectedCoverage/1000;
   if(n%20===0){onProgress(n,limit);await pause()}
  }
  return {n,danHits,doubleHits,directHits,groupHits,doubleExpected,latest:data[0]?.issue,anchor};
 }
 return {D,base,normalize,predict,predictPrepared,historyPairs,backtest,hasPair,knownAdjacent};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=wuxing1000;
if(typeof document!=="undefined"&&document.getElementById("wuxing-1000-result"))(()=>{
 const M=wuxing1000,$=id=>document.getElementById(id),out=$("wuxing-1000-result"),report=$("wuxing-1000-backtest"),btn=$("wuxing-1000-test");
 let archived=null,loading=false,serial=0,lastKey="",current=null,wasTested=false;
 const pct=(n,d)=>d?(100*n/d).toFixed(1)+"%":"—";
 const game=()=>$("wuxing-game").value;
 function live(){return game()==="fc3d"?(typeof draws!=="undefined"?draws:[]):(typeof publishedPl3!=="undefined"?publishedPl3?.draws||[]:[])}
 function getRows(){return M.normalize([...live(),...(archived?.games?.[game()]||[])])}
 async function refreshArchive(){
  if(loading)return;loading=true;
  try{const r=await fetch("./double-fly-history.json?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw Error();const j=await r.json();if(!Array.isArray(j.games?.fc3d)||!Array.isArray(j.games?.pl3))throw Error();archived=j}
  catch{if(!archived)out.textContent="历史数据联网失败，请稍后重试。"}
  finally{loading=false;render()}
 }
 function render(force=false){
  if(location.hash!=="#wuxing")return;
  const a=$("wuxing-dan").value.trim(),rows=getRows(),seed=rows[0]?.num,key=[game(),a,Boolean(archived),rows.map(r=>r.issue+":"+r.num).join(",")].join("|");
  if(!force&&key===lastKey)return;lastKey=key;serial++;current=null;btn.disabled=true;report.textContent="点击1000期历史回测，验证固定输入胆的实际结果。";
  if(!/^\d$/.test(a)){out.textContent="请输入0–9的独胆，自动计算双胆、双飞及10组直选。";return}
  if(!archived||rows.length<301){out.textContent="等待正式开奖历史同步。";return}
  const p=M.predictPrepared(rows,a,seed);if(!p||p.picks.length!==10){out.textContent="历史数据不足或无法形成完整10组，暂不输出。";return}
  const h=M.historyPairs(rows,a);
  current={rows,anchor:a};btn.disabled=false;
  const codes=p.picks.map(x=>x.num),c=(s)=>'<div class="wuxing-chips">'+s.map(x=>'<span>'+x+'</span>').join("")+'</div>';
  out.innerHTML='<div class="wuxing-model-tag">正式开奖 '+p.latest.issue+'期 '+p.latest.num+' · 独胆 '+a+'</div><h3>双胆优选</h3>'+c(p.selected)+'<p class="hint">首选补胆 '+p.doubles[0].companion+'（'+p.doubles[0].relation+'）；双胆必须同时出现，同号须出现两次。</p><h3>1000注双胆测试 · 000–999完整枚举</h3><p class="hint">含独胆 '+p.anchorCoverage+'/1000；前三组双胆合并覆盖 '+p.selectedCoverage+'/1000（'+pct(p.selectedCoverage,1000)+'）；历史统计 '+h.n+'期。以下10种均按固定历史评分排列。</p><div style="overflow:auto"><table class="wuxing-grid-table"><thead><tr><th>双胆</th><th>理论覆盖</th><th>历史同现</th><th>五行</th></tr></thead><tbody>'+p.doubles.map(x=>'<tr><td>'+x.num+'</td><td>'+x.coverage+'/1000</td><td>'+h.counts[x.num]+'/'+h.n+'</td><td>'+x.relation+'</td></tr>').join("")+'</tbody></table></div><h3>双飞 · 与独胆组合</h3>'+c(p.flys)+'<h3>10组直选（历史评分参考）</h3><div class="wuxing-number-grid direct-five-grid">'+codes.map(n=>'<span>'+n+'</span>').join("")+'</div>'+directFormat.panel(codes)+'<p class="hint">每组均含输入胆及优选双胆之一，对应上方双飞；百十个位置、五行阴阳、和值、跨度和012路固定评分；公平随机10注直选覆盖1%，不代表命中承诺。<br>来源：已核验正式开奖档案；早期部分为第三方镜像。</p>';
  if(wasTested)runTest();
 }
 async function runTest(){
  if(!current)return;wasTested=true;const token=++serial,{rows,anchor}=current;btn.disabled=true;report.textContent="正在逐期回测 0/1000…";
  try{
   const r=await M.backtest(rows,anchor,1000,(n)=>{if(token===serial)report.textContent="正在逐期回测 "+n+"/1000…"},()=>token!==serial,()=>new Promise(resolve=>setTimeout(resolve,0)));
   if(token!==serial||!r)return;
   report.textContent="固定独胆 "+anchor+"｜实际回测 "+r.n+"期\n独胆出现 "+r.danHits+"/"+r.n+"（"+pct(r.danHits,r.n)+"）\n优选双胆至少一组同现 "+r.doubleHits+"/"+r.n+"（"+pct(r.doubleHits,r.n)+"）｜对应随机 "+pct(r.doubleExpected,r.n)+"\n10组直选 "+r.directHits+"/"+r.n+"（"+pct(r.directHits,r.n)+"）｜公平随机1%\n不计顺序匹配 "+r.groupHits+"/"+r.n+"（"+pct(r.groupHits,r.n)+"）\n每期仅使用此前已开奖数据；未以本期开奖择胆。";
  }catch{if(token===serial)report.textContent="回测未完成，请重试。"}finally{if(token===serial)btn.disabled=false}
 }
 btn.addEventListener("click",runTest);
 $("wuxing-dan").addEventListener("input",()=>{wasTested=false;render(true);if(!archived)refreshArchive()});
 $("wuxing-run-dan").addEventListener("click",()=>{render(true);if(!archived)refreshArchive()});
 $("wuxing-game").addEventListener("change",()=>{wasTested=false;render(true);refreshArchive()});
 function refresh(){if(location.hash==="#wuxing"){render();refreshArchive()}}
 for(const e of ["hashchange","fc3d:data-updated","fc3d:extras-updated"])window.addEventListener(e,refresh);
 setInterval(refresh,60000);Promise.resolve().then(refresh);
})();

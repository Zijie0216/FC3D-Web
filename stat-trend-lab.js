/* Statistical trend lab: descriptive frequency ranking, fixed out-of-sample validation. */
(function(root){
"use strict";
const cfg={
 fc3d:{name:"福彩3D",digits:3},pl3:{name:"排列三",digits:3},pl5:{name:"排列五",digits:5},
 dlt:{name:"大乐透",front:35,k:5,back:12,m:2},ssq:{name:"双色球",front:33,k:6,back:16,m:1}
};
function choose(n,k){if(k<0||n<k)return 0;k=Math.min(k,n-k);let x=1;for(let i=1;i<=k;i++)x=x*(n-k+i)/i;return Math.round(x)}
function space(g){return g.digits?10**g.digits:choose(g.front,g.k)*choose(g.back,g.m)}
function clean(g,rows){
 const seen=new Map(),ok=(a,k,n)=>Array.isArray(a)&&a.length===k&&new Set(a).size===k&&a.every(x=>Number.isInteger(x)&&x>=1&&x<=n);
 for(const r of rows||[]){if(!r||!/^20\d{5}$/.test(String(r.issue))||!/^20\d{2}-\d{2}-\d{2}$/.test(String(r.date)))continue;
 const good=g.digits?new RegExp("^\\d{"+g.digits+"}$").test(String(r.num)):ok(r.front,g.k,g.front)&&ok(r.back,g.m,g.back);
 if(good&&!seen.has(r.issue))seen.set(r.issue,r);}
 return [...seen.values()].sort((a,b)=>b.issue.localeCompare(a.issue)).slice(0,500)
}
const W=[100,30,10],PRIOR=24,TRANS_PRIOR=16,HALFLIFE=12;
const pad=x=>String(x).padStart(2,"0");
function zones(g,overall=false){
 if(g.digits){const names=g.digits===3?["百位","十位","个位"]:["万位","千位","百位","十位","个位"];
 const z=names.map((name,i)=>({id:String(i),name,n:10,k:1,base:.1,offset:0,values:r=>[Number(r.num[i])]}));
 if(overall)z.unshift({id:"all",name:"整体数字频率",n:10,k:g.digits,base:.1,offset:0,overall:true,values:r=>String(r.num).split("").map(Number)});
 return z;
 }
 return [{id:"front",name:g.name==="双色球"?"红球":"前区",n:g.front,k:g.k,base:g.k/g.front,offset:1,values:r=>r.front},{id:"back",name:g.name==="双色球"?"蓝球":"后区",n:g.back,k:g.m,base:g.m/g.back,offset:1,values:r=>r.back}]
}
function windowCounts(z,rows,limit){
 let data=rows.slice(0,limit),counts=Array(z.n).fill(0);
 for(const r of data)for(const n of z.values(r))counts[n-z.offset]++;
 return {counts,draws:data.length,denom:z.overall?data.length*z.k:data.length};
}
function probabilities(z,rows,limit){
 const use=rows.slice(0,limit),n=use.length,whole=windowCounts(z,rows,limit),latest=use.length?z.values(use[0]):[];
 const weighted=Array(z.n).fill(0);let weightDen=0;
 for(let i=0;i<n;i++){const weight=2**(-i/HALFLIFE);weightDen+=weight*(z.overall?z.k:1);for(const x of z.values(use[i]))weighted[x-z.offset]+=weight}
 const rates=Array.from({length:z.n},(_,i)=>{
  const d=i+z.offset;
  const marginal=(whole.counts[i]+PRIOR*z.base)/(whole.denom+PRIOR);
  const recent=(weighted[i]+PRIOR*z.base)/(weightDen+PRIOR);
  let successes=0,t=0;
  for(let a=0;a<n-1;a++){
   const prev=z.values(use[a+1]),next=z.values(use[a]);
   const same=z.k===1&&z.n===10&&!z.overall?prev[0]===latest[0]:prev.includes(d)===latest.includes(d);
   if(same){t+=z.overall?z.k:1;successes+=next.filter(x=>x===d).length}
  }
  const transition=(successes+TRANS_PRIOR*marginal)/(t+TRANS_PRIOR);
  return .50*marginal+.30*recent+.20*transition;
 });
 const target=z.overall?1:z.k;
 if(target===1){const total=rates.reduce((a,b)=>a+b,0);return rates.map(x=>x/total)}
 // Logistic projection ensures the ball-zone marginal scores sum to its fixed draw count.
 let lo=-32,hi=32;
 const logits=rates.map(x=>Math.log(x/(1-x)));
 for(let i=0;i<70;i++){const m=(lo+hi)/2,sum=logits.reduce((a,v)=>a+1/(1+Math.exp(-v-m)),0);if(sum<target)lo=m;else hi=m}
 const shift=(lo+hi)/2;return logits.map(v=>1/(1+Math.exp(-v-shift)))
}
function modelZone(z,rows,limit){
 const windows=W.map(w=>windowCounts(z,rows,Math.min(limit,w))),whole=windowCounts(z,rows,limit),use=rows.slice(0,limit),rates=probabilities(z,rows,limit);
 return Array.from({length:z.n},(_,i)=>{
  const digit=i+z.offset,rate=rates[i];
  const recent=windows[2].denom?windows[2].counts[i]/windows[2].denom:0;
  const long=whole.denom?whole.counts[i]/whole.denom:0;
  const last=use.findIndex(r=>z.values(r).includes(digit));
  return {digit,n10:windows[2].counts[i],n30:windows[1].counts[i],nall:whole.counts[i],den10:windows[2].denom,den30:windows[1].denom,denall:whole.denom,rate,trend:recent-long,gap:last<0?use.length:last,censored:last<0,base:z.base}
 })
}
function scoreSorted(a,b){return (b.score-a.score)||a.key.localeCompare(b.key)}
function topList(a,k=5){return a.sort(scoreSorted).slice(0,k)}
function topSubsets(rows,k,limit=5){
 const dp=Array.from({length:k+1},()=>[]);dp[0]=[{nums:[],key:"",score:0}];
 for(const row of rows){const x=row.digit,p=row.rate,score=Math.log(p/(1-p));
  for(let i=k;i>=1;i--){
   const added=dp[i-1].map(q=>({nums:[...q.nums,x],key:[...q.nums,x].map(pad).join(" "),score:q.score+score}));
   dp[i]=topList([...dp[i],...added],limit)
  }
 }
 return dp[k]
}
function rankedExamples(g,rows,limit=100){
 const zz=zones(g);
 if(g.digits){let beam=[{key:"",score:0}];
  for(const z of zz){const model=modelZone(z,rows,limit);beam=topList(beam.flatMap(x=>model.map(m=>({key:x.key+String(m.digit),score:x.score+Math.log(m.rate)}))))}
  return beam.map(x=>x.key)
 }
 const a=topSubsets(modelZone(zz[0],rows,limit),g.k),b=topSubsets(modelZone(zz[1],rows,limit),g.m);
 return topList(a.flatMap(x=>b.map(y=>({key:x.key+" + "+y.key,score:x.score+y.score})))).map(x=>x.key)
}
function overlapAudit(g,rows,limit=100){
 const current=rankedExamples(g,rows,limit);
 const prior=[1,2].map(offset=>rows.length-offset>=5?{issue:rows[offset].issue,codes:rankedExamples(g,rows.slice(offset),limit)}:null);
 return {current,prior:prior.map(p=>p?{issue:p.issue,overlap:current.filter(x=>p.codes.includes(x)).length,sameOrder:p.codes.join("|")===current.join("|")}:null),actual:rows.slice(0,3).map(r=>({issue:r.issue,num:formatted(g,r)}))}
}
function formatted(g,row){return g.digits?String(row.num):[...row.front].sort((a,b)=>a-b).map(pad).join(" ")+" + "+[...row.back].sort((a,b)=>a-b).map(pad).join(" ")}
function evaluate(g,rows,limit=100){
 const horizon=Math.min(50,rows.length-15);if(horizon<1)return null;
 let score=0,base=0,hit=0;
 for(let i=horizon-1;i>=0;i--){
  const target=rows[i],train=rows.slice(i+1,i+1+limit),zz=zones(g);
  let obs=0,uniform=0;
  for(const z of zz){
   const model=modelZone(z,train,limit),actual=new Set(z.values(target));
   for(const m of model){const y=actual.has(m.digit)?1:0;obs+=(m.rate-y)**2/z.n;uniform+=(m.base-y)**2/z.n}
  }
  score+=obs/zz.length;base+=uniform/zz.length;
  if(rankedExamples(g,train,limit).includes(formatted(g,target)))hit++;
 }
 return {n:horizon,model:score/horizon,uniform:base/horizon,hit,expected:horizon*5/space(g)}
}
const api={cfg,space,clean,probabilities,zones,windowCounts,modelZone,rankedExamples,evaluate,formatted,overlapAudit};
if(typeof module==="object"&&module.exports){module.exports=api;return}
root.StatTrendLab=api;
const $=id=>document.getElementById(id),gameEl=$("stat-game"),windowEl=$("stat-window"),zoneEl=$("stat-zone"),sortEl=$("stat-sort");
if(!gameEl)return;
const cacheKey="fc3d_stat_trend_independent_official_v2";let cache={};
try{cache=JSON.parse(localStorage.getItem(cacheKey)||"{}");if(!cache||typeof cache!=="object")cache={}}catch(_){}
let copyNumbers=[],err="",checked="",busy=false,rev=0,prevGame="",lastModelKey="",lastDiagnostic=null;
function merge(key,incoming){
 let g=cfg[key],next=clean(g,incoming.draws);if(!next.length)return;
 const old=cache[key]||{},previous=clean(g,old.draws);
 if(previous.length&&next[0].issue<previous[0].issue)return;
 const a=new Map(previous.map(x=>[x.issue,x]));for(const row of next)a.set(row.issue,row);
 cache[key]={...incoming,draws:clean(g,[...a.values()])}
}
async function sync(){
 if(busy)return;busy=true;err="";
 try{
  const r=await fetch("./stat-draws.json?stat="+Date.now(),{cache:"no-store"});
  if(!r.ok)throw Error("stat-draws.json");
  const d=await r.json();
  for(const k of Object.keys(cfg))if(d.games?.[k])merge(k,d.games[k])
 }catch(e){err="独立官方样本库暂不可用，保留已验证独立缓存。";}
 checked=new Date().toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",hour12:false});
 try{localStorage.setItem(cacheKey,JSON.stringify(cache))}catch(_){}
 busy=false;render()
}
function pct(x,n=1){return (x*100).toFixed(n)+"%"}
function fix(x,n=5){return Number.isFinite(x)?x.toFixed(n):"—"}
function render(){
 const key=gameEl.value,g=cfg[key],record=cache[key]||{},rows=clean(g,record.draws),limit=Number(windowEl.value)||100,n=Math.min(rows.length,limit);
 rev++;$("stat-picks").classList.remove("direct-five-grid");copyNumbers=[];$("stat-copy").disabled=true;$("stat-copy-status").textContent="";
 $("stat-meta").textContent=(rows.length?"独立官方样本最新："+rows[0].issue+"期 · "+rows[0].date+"｜当前样本 "+n+"期（已累计 "+rows.length+"期）":"尚无真实历史，等待联网")+(checked?"｜检查 "+checked:"")+(record.status&&record.status!=="ok"?"｜来源状态："+record.status:"")+(err?"｜"+err:"");
 const zz=zones(g,true);
 if(prevGame!==key){zoneEl.replaceChildren(...zz.map(z=>{let o=document.createElement("option");o.value=z.id;o.textContent=z.name;return o}));prevGame=key;}
 const z=zz.find(z=>z.id===zoneEl.value)||zz[0];
 const metrics=rows.length?modelZone(z,rows,limit):[];
 const mode=sortEl.value,sorted=metrics.slice().sort((a,b)=>mode==="num"?a.digit-b.digit:mode==="trend"?b.trend-a.trend||a.digit-b.digit:mode==="gap"?b.gap-a.gap||a.digit-b.digit:b.rate-a.rate||a.digit-b.digit);
 const tbody=$("stat-table-body");tbody.replaceChildren(...sorted.map(x=>{
  const tr=document.createElement("tr"),vals=[g.digits?String(x.digit):pad(x.digit),String(x.n10),String(x.n30),String(x.nall),(x.trend>=0?"+":"")+(100*x.trend).toFixed(1)+"pp",(x.censored?"≥":"")+x.gap,pct(x.rate,2)];
  vals.forEach((v,i)=>{const td=document.createElement("td");td.textContent=v;td.style.padding="7px 4px";td.style.borderBottom="1px solid rgba(128,145,165,.18)";if(i===6)td.style.fontWeight="700";tr.append(td)});return tr;
 }));
 $("stat-table-note").textContent=z.name+"｜统计次数的分母：近10期 "+(metrics[0]?.den10||0)+"，近30期 "+(metrics[0]?.den30||0)+"，当前窗口 "+(metrics[0]?.denall||0)+"。"+(z.overall?"整体按出现位置计数；遗漏按整期有无。":"边际频率理论基准 "+pct(z.base,2)+"。")+"趋势=近10期频率−当前窗口频率；遗漏仅为已发生事实。";
 if(n<5){$("stat-audit").textContent="样本不足，暂无法回算前两期。";$("stat-picks").textContent="真实样本不足5期，暂不生成走势评分组合。";$("stat-backtest").textContent="等待更多正式开奖。";return}
 const audit=overlapAudit(g,rows,limit);
 const codes=audit.current;
 const previous=audit.prior.map((p,index)=>p?("按 "+p.issue+"期数据回算：重合 "+p.overlap+"/5 组"+(p.sameOrder?"（顺序也相同）":"")):"前"+(index+1)+"次样本不足");
 $("stat-audit").textContent="当前按 "+rows[0].issue+"期正式开奖计算（最新3期："+audit.actual.map(x=>x.issue+" "+x.num).join("；")+"）。"+previous.join("；")+"。这两组是使用历史截面重新计算的比较，不是当时已留档的实际预测。独立模型重新计算后仍可能出现相同号码；不强制排除旧组合，也不代表重号概率更高。";copyNumbers=codes.slice();$("stat-copy").disabled=codes.length!==5;
 const list=$("stat-picks");list.classList.toggle("direct-five-grid",!!g.digits);list.replaceChildren(...codes.map((v,index)=>{const d=document.createElement("div");d.className="draw";const small=document.createElement("small");small.textContent="历史评分 "+(index+1);const b=document.createElement("b");b.textContent=v;b.style.fontSize=g.digits?"1.25rem":"1rem";b.style.whiteSpace="normal";d.append(small,b);return d}));
 const modelKey=key+"|"+limit+"|"+rows.map(x=>x.issue+":"+formatted(g,x)).join("/");
 if(modelKey!==lastModelKey){lastDiagnostic=evaluate(g,rows,limit);lastModelKey=modelKey}
 const bt=lastDiagnostic;
 $("stat-backtest").textContent=bt?"逐期前推 "+bt.n+"期｜Brier 均方误差：趋势 "+fix(bt.model)+" / 均匀 "+fix(bt.uniform)+"（越低越好）。"+(bt.model<bt.uniform?"此小样本历史评分较低，尚不能证明未来优势。":"该样本未优于均匀基准。")+" 完整号码5组命中 "+bt.hit+"次，等概率理论期望 "+fix(bt.expected,5)+"次。":"样本不足16期，暂不能进行无未来数据泄漏回测。";
 $("stat-pick-note").textContent="独立贝叶斯频率＋时间衰减＋条件转移历史评分；数字彩按位置，乐透按前后区无放回组合。录入新开奖号时重新计算；分数不等于中奖概率，排序相同并非未刷新。";
}
gameEl.addEventListener("change",render);windowEl.addEventListener("change",render);zoneEl.addEventListener("change",render);sortEl.addEventListener("change",render);$("stat-refresh").addEventListener("click",sync);
$("stat-copy").addEventListener("click",async()=>{
 if(copyNumbers.length!==5)return;const current=rev,txt=cfg[gameEl.value].digits?directFormat.lines(copyNumbers):copyNumbers.join("\n");let ok=false;
 try{await navigator.clipboard.writeText(txt);ok=true}catch(_){const e=document.createElement("textarea");e.value=txt;e.style.position="fixed";e.style.opacity="0";document.body.append(e);e.select();try{ok=document.execCommand("copy")}catch(e){}e.remove()}
 if(rev===current)$("stat-copy-status").textContent=ok?"已复制5组":"复制失败，请长按复制";
});
const active=()=>location.hash==="#stat-trend-lab";
window.addEventListener("hashchange",()=>{if(active()){render();sync()}});
for(const event of ["fc3d:data-updated","fc3d:extras-updated"])window.addEventListener(event,()=>{if(active())sync()});
setInterval(()=>{if(active()&&!document.hidden)sync()},60000);
document.addEventListener("visibilitychange",()=>{if(active()&&!document.hidden)sync()});
if(active()){render();sync()}
})(typeof globalThis!=="undefined"?globalThis:this);

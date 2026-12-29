/* Five-game probability lab. All examples are equal-probability simulations, never predictions. */
(function(root){
"use strict";
const cfg={
 fc3d:{name:"福彩3D",digits:3,prize:1040,source:"draws.json"},
 pl3:{name:"排列三",digits:3,prize:1040,source:"pl3-draws.json"},
 pl5:{name:"排列五",digits:5,prize:100000,source:"math-draws.json"},
 dlt:{name:"大乐透",front:35,k:5,back:12,m:2,source:"math-draws.json"},
 ssq:{name:"双色球",front:33,k:6,back:16,m:1,source:"math-draws.json"}
};
function choose(n,k){
 if(k<0||n<k)return 0;k=Math.min(k,n-k);let v=1;
 for(let i=1;i<=k;i++)v=v*(n-k+i)/i;
 return Math.round(v);
}
function space(g){return g.digits?10**g.digits:choose(g.front,g.k)*choose(g.back,g.m)}
function valid(g,r){
 if(!r||!/^20\d{5}$/.test(String(r.issue))||!/^20\d{2}-\d{2}-\d{2}$/.test(String(r.date)))return false;
 if(g.digits)return new RegExp("^\\d{"+g.digits+"}$").test(String(r.num));
 const ok=(a,k,n)=>Array.isArray(a)&&a.length===k&&new Set(a).size===k&&a.every(x=>Number.isInteger(x)&&x>=1&&x<=n);
 return ok(r.front,g.k,g.front)&&ok(r.back,g.m,g.back);
}
function clean(g,rows){const m=new Map();for(const r of rows||[])if(valid(g,r)&&!m.has(r.issue))m.set(r.issue,r);return [...m.values()].sort((a,b)=>String(b.issue).localeCompare(String(a.issue))).slice(0,500)}
function vectors(g,r){return g.digits?String(r.num).split("").map(Number):[...r.front,...r.back]}
function entropy(counts){let n=counts.reduce((a,b)=>a+b,0);return n?counts.reduce((s,c)=>c?s-(c/n)*Math.log2(c/n):s,0):NaN}
function marginal(g,rows){
 if(g.digits){const out=[];for(let j=0;j<g.digits;j++){let c=Array(10).fill(0);for(const r of rows)c[Number(r.num[j])]++;out.push(c)}return out}
 let a=Array(g.front).fill(0),b=Array(g.back).fill(0);
 for(const r of rows){for(const x of r.front)a[x-1]++;for(const x of r.back)b[x-1]++}return [a,b]
}
function event(g,r){return g.digits?Number(r.num[0])===0:r.front.includes(1)}
function bernKL(q,p){return (q===0?0:q*Math.log(q/p))+(q===1?0:(1-q)*Math.log((1-q)/(1-p)))}
function eigSym(a){
 a=a.map(x=>x.slice());const n=a.length;
 for(let z=0;z<100*n*n;z++){
  let p=0,q=1,max=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.abs(a[i][j])>max){p=i;q=j;max=Math.abs(a[i][j])}
  if(max<1e-10)break;let phi=.5*Math.atan2(2*a[p][q],a[q][q]-a[p][p]),c=Math.cos(phi),s=Math.sin(phi),app=a[p][p],aqq=a[q][q],apq=a[p][q];
  for(let k=0;k<n;k++){if(k===p||k===q)continue;let x=a[k][p],y=a[k][q];a[k][p]=a[p][k]=c*x-s*y;a[k][q]=a[q][k]=s*x+c*y}
  a[p][p]=c*c*app-2*s*c*apq+s*s*aqq;a[q][q]=s*s*app+2*s*c*apq+c*c*aqq;a[p][q]=a[q][p]=0;
 }
 return a.map((x,i)=>x[i]).sort((x,y)=>x-y)
}
function mp(g,rows){
 const n=rows.length,d=g.digits;if(!d||n<d+5)return null;
 const xs=rows.map(r=>vectors(g,r).map(x=>(x-4.5)/Math.sqrt(8.25)));
 // Known zero population mean and unit variance under fair null.
 const cov=Array.from({length:d},(_,i)=>Array.from({length:d},(_,j)=>xs.reduce((t,a)=>t+a[i]*a[j],0)/n));
 const r=Math.sqrt(d/n);return {lower:(1-r)**2,upper:(1+r)**2,eig:eigSym(cov)}
}
function stats(g,rows){
 rows=clean(g,rows);let n=rows.length,p=g.digits ? 0.1 : g.k/g.front,s=space(g);
 const expectedSum=g.digits?g.digits*4.5:g.k*(g.front+1)/2+g.m*(g.back+1)/2;
 if(!n)return {n,p,s,expectedSum};
 const h=rows.filter(r=>event(g,r)).length,q=h/n;
 const hist=marginal(g,rows), ent=hist.map(c=>entropy(c)),kl=hist.map((c,i)=>(Math.log2(c.length)-ent[i])*Math.LN2);
 const mean=rows.reduce((t,r)=>t+vectors(g,r).reduce((a,b)=>a+b,0),0)/n;
 const max=Math.max(...rows.map(r=>Math.max(...(g.digits?vectors(g,r):r.front))));
 const maxCDF=g.digits?((max+1)/10)**(g.digits*n):(choose(max,g.k)/choose(g.front,g.k))**n;
 return {n,p,s,h,q,mean,expectedSum,ent,kl,mp:mp(g,rows),deviation:bernKL(q,p),tail:Math.exp(-n*bernKL(q,p)),max,maxCDF,cr:p*(1-p)/n,mart:h-n*p}
}
// Rejection sampling avoids modulo bias. Seed is pre-draw issue label, not outcome.
async function generator(seed){
 let buffer=new Uint32Array(0),idx=0,counter=0;
 async function word(){
  if(idx>=buffer.length){
   const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(seed+"|"+counter++));
   buffer=new Uint32Array(raw);idx=0
  }
  return buffer[idx++]
 }
 return async n=>{const cap=Math.floor(4294967296/n)*n;let x;do{x=await word()}while(x>=cap);return x%n}
}
async function samples(key,issue,count=5){
 const g=cfg[key];if(!g||!issue)return [];
 const randint=await generator("FC3D-probability-lab-v1|"+key+"|"+issue);
 async function group(n,k){let a=Array.from({length:n},(_,i)=>i+1);for(let i=0;i<k;i++){let j=i+await randint(n-i);[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,k).sort((a,b)=>a-b).map(x=>String(x).padStart(2,"0")).join(" ")}
 const result=new Set();while(result.size<count){
  let v;if(g.digits){let a=[];for(let i=0;i<g.digits;i++)a.push(await randint(10));v=a.join("")}
  else v=await group(g.front,g.k)+" + "+await group(g.back,g.m);
  result.add(v)
 }
 return [...result]
}
const api={cfg,choose,space,clean,entropy,stats,eigSym,samples};
if(typeof module==="object"&&module.exports)module.exports=api;
else root.ProbabilityLab=api;
if(typeof document==="undefined")return;

const $=id=>document.getElementById(id),keyEl=$("prob-game"),winEl=$("prob-window");
if(!keyEl||!winEl)return;
const cacheKey="fc3d_probability_lab_verified_v1";
let cache={};try{cache=JSON.parse(localStorage.getItem(cacheKey)||"{}");if(!cache||typeof cache!=="object")cache={}}catch(_){}
let revision=0,loading=false,error="",lastFetch="",copyList=[];
const fmt=(x,d=4)=>Number.isFinite(x)?x.toFixed(d):"—";
const pct=x=>Number.isFinite(x)?(x*100).toFixed(2)+"%":"—";
function card(name,formula,value,note){
 const node=document.createElement("div");node.className="trend-recommend-card";
 const h=document.createElement("h3");h.textContent=name;node.append(h);
 const f=document.createElement("p");f.className="hint";f.textContent=formula;node.append(f);
 const v=document.createElement("b");v.textContent=value;node.append(v);
 const p=document.createElement("p");p.className="hint";p.textContent=note;node.append(p);
 return node;
}
function merge(key,incoming){const g=cfg[key],rows=clean(g,incoming.draws);if(!rows.length)return;
 const prev=cache[key]||{},old=clean(g,prev.draws);
 if(old.length&&rows[0].issue<old[0].issue)return;
 const by=new Map(old.map(r=>[r.issue,r]));for(const r of rows)by.set(r.issue,r);
 cache[key]={...incoming,draws:clean(g,[...by.values()])};
}
async function refresh(){
 if(loading)return;loading=true;error="";
 const stamp=Date.now();const jobs=["draws.json","pl3-draws.json","math-draws.json"];
 const fetchOne=async path=>{
  const response=await fetch("./"+path+"?math="+stamp,{cache:"no-store"});
  if(!response.ok)throw Error(path);
  const d=await response.json();
  if(path==="draws.json")merge("fc3d",d);
  else if(path==="pl3-draws.json")merge("pl3",d);
  else for(const k of ["pl5","dlt","ssq"])if(d.games?.[k])merge(k,d.games[k]);
 };
 const res=await Promise.allSettled(jobs.map(fetchOne));error=res.some(x=>x.status==="rejected")?"部分来源暂不可用，保留已核验缓存。":"";
 lastFetch=new Date().toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",hour12:false});
 try{localStorage.setItem(cacheKey,JSON.stringify(cache))}catch(_){}
 loading=false;render();
}
async function render(){
 copyList=[];$("prob-copy").disabled=true;$("prob-copy-status").textContent="";
 const id=++revision,key=keyEl.value,g=cfg[key],record=cache[key]||{},all=clean(g,record.draws),rows=all.slice(0,Number(winEl.value)||100),st=stats(g,rows),latest=all[0],n=st.n,ev=g.digits?"首位为0":"前区含01";
 $("prob-meta").textContent=(latest?"最新已核历史 "+latest.issue+"期 · "+latest.date+"｜样本 "+n+" 期":"尚无真实历史，显示理论值（不伪造样本）")+(record.status&&record.status!=="ok"?"｜来源状态："+record.status:"")+(lastFetch?"｜查询："+lastFetch:"")+(error?"｜"+error:"");
 const boxes=[
 ["01 大数定律","样本均值 → 理论期望",n?ev+"："+pct(st.q)+"；理论 "+pct(st.p):"理论事件概率 "+pct(st.p),"重复试验的长期频率趋于概率，并非每期必输；负期望条件下长期平均净收益为负。"],
 ["02 概率测度空间","|Ω| = "+(g.digits?"10^"+g.digits:"C("+g.front+","+g.k+") × C("+g.back+","+g.m+")"),st.s.toLocaleString("zh-CN")+" 种完整结果","等可能假设下每个完整号码概率为 1/"+st.s.toLocaleString("zh-CN")+"；数字彩按顺序，乐透为无序区组。"],
 ["03 勒贝格积分期望","E[X]=Σ x·P(X=x)",(n?"历史和值均值 "+fmt(st.mean,2)+"；":"")+"理论 "+fmt(st.expectedSum,2)+(g.prize?"；单注固定奖净期望 "+(g.prize/st.s-2).toFixed(2)+"元":""),g.prize?"仅按标准直选固定奖与2元成本，未计派奖等。":"乐透奖金受奖池、奖级及实际分配影响，不假设固定奖金。"],
 ["04 伊藤引理","ΔM²=2MΔM+(ΔM)²",n?"离散中心化计数 Mₙ="+fmt(st.mart,2):"连续伊藤引理不直接适用","开奖是离散过程。这里只展示对应的离散平方增量恒等式，非连续伊藤公式预测。"],
 ["05 KL 散度","D(P∥U)=Σ p·ln(p/u)",n?st.kl.map(x=>fmt(x)).join(" / ")+" nats":"需真实历史样本",g.digits?"各位置经验分布与均匀分布的差异。":"前后区边际频率与均匀的差异；球组内存在无放回依赖。"],
 ["06 Marchenko–Pastur 律","λ±=(1±√(d/n))²",st.mp?"观测特征值 "+st.mp.eig.map(x=>fmt(x,3)).join(" / ")+"；渐近参考 ["+fmt(st.mp.lower,3)+", "+fmt(st.mp.upper,3)+"]":"不适用 / 样本不足","数字彩使用理论标准化位置的样本二阶矩；小维度仅为渐近参考。乐透固定球数不满足独立列条件，不强行套用。"],
 ["07 Cramér 大偏差","P(单侧偏差) ≤ exp(−nD(q∥p))",n?"预先固定事件「"+ev+"」：界 "+fmt(st.tail,6):"需真实历史样本","Bernoulli Chernoff/Cramér 上界，不是准确 p 值，更不是下一期概率。"],
 ["08 香农信息熵","H(P)=−Σ p log₂p",n?"边际经验熵 "+st.ent.map(x=>fmt(x,3)).join(" / ")+" bit；完整空间 "+fmt(Math.log2(st.s),3):"理论最大熵 "+fmt(Math.log2(st.s),3)+" bit","等可能完整结果的熵最大；历史熵不足不代表存在可利用信号。"],
 ["09 Fisher–Tippett 极值","离散精确 P(Mₙ≤m)=F(m)ⁿ",n?"样本最大值 "+st.max+"；理论 CDF "+fmt(st.maxCDF,6):"需真实历史样本","有界离散号码不直接套连续 GEV 极限；按数字最大值/前区最大值精确分布。"],
 ["10 Cramér–Rao 下界","Var(p̂)≥p(1−p)/n",n?"理论下界 "+fmt(st.cr,7)+"；标准误 "+fmt(Math.sqrt(st.cr),4):"需真实历史样本","针对独立 Bernoulli 固定事件的无偏估计量；不是预测精度或中奖保证。"],
 ["11 鞅过程公理","Mₙ=Σ(Iₜ−p), E[ΔM|Fₜ₋₁]=0",n?"观测中心化计数 "+fmt(st.mart,2):"理论条件期望增量 0","公平独立开奖下中心化过程为鞅；历史信息不改变下期理论概率。"],
 ["12 可选停止定理","E[Mτ]=E[M₀]=0（有界停止时）","最多100期的停止时：理论期望0","在满足定理条件时，选择何时停止不能制造额外数学优势。"]
 ];
 const area=$("prob-metrics");area.replaceChildren(...boxes.map(b=>card(...b)));
 $("prob-numbers").classList.remove("direct-five-grid");$("prob-numbers").textContent=latest?"正在生成本期基准样本…":"等待真实开奖号同步后生成稳定的5组演示号码";
 if(!latest)return;
 try{
  const entries=await samples(key,latest.issue,5);if(id!==revision)return;
  copyList=entries.slice();$("prob-copy").disabled=false;
  const holder=$("prob-numbers");holder.classList.toggle("direct-five-grid",!!g.digits);holder.replaceChildren();for(const [i,num] of entries.entries()){const x=document.createElement("div");x.className="draw";const s=document.createElement("small");s.textContent="基准 "+(i+1);const b=document.createElement("b");b.textContent=num;x.append(s,b);holder.append(x)}
  $("prob-sample-note").textContent="依据已核验最新期号 "+latest.issue+" 生成5组确定性均匀基准样本；下一次正式开奖数据更新时重新生成。非预测，单组完整命中概率 1/"+st.s.toLocaleString("zh-CN")+"。";
 }catch(e){if(id===revision)$("prob-numbers").textContent="当前浏览器不支持安全随机基准计算。";}
}
$("prob-copy").addEventListener("click",async()=>{
 const data=cfg[keyEl.value].digits?directFormat.lines(copyList):copyList.join("\n");if(copyList.length!==5)return;
 const status=$("prob-copy-status"),current=revision;
 let ok=false;
 try{await navigator.clipboard.writeText(data);ok=true}catch(_){
  const el=document.createElement("textarea");el.value=data;el.style.position="fixed";el.style.opacity="0";document.body.append(el);el.select();try{ok=document.execCommand("copy")}catch(e){}el.remove();
 }
 if(current===revision)status.textContent=ok?"已复制5组":"复制失败，请长按号码手动复制";
});
keyEl.addEventListener("change",render);winEl.addEventListener("change",render);
$("prob-refresh").addEventListener("click",refresh);
function active(){return location.hash==="#probability-lab"}
window.addEventListener("hashchange",()=>{if(active()){render();refresh()}});
window.addEventListener("fc3d:data-updated",()=>{if(active())refresh()});
window.addEventListener("fc3d:extras-updated",()=>{if(active())refresh()});
setInterval(()=>{if(active()&&!document.hidden)refresh()},60000);
document.addEventListener("visibilitychange",()=>{if(active()&&!document.hidden)refresh()});
if(active()){render();refresh()}
})(typeof globalThis!=="undefined"?globalThis:this);

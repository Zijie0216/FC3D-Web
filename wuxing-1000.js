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
  const h=rows.slice(0,301),long=rows.slice(0,1000),observed={},longPairs={},pos=Array.from({length:3},()=>({d:Array(10).fill(0),r:{},group:{},joint:{},n:0})),ps={},forms={sum:{},span:{},route:{}};let n=0;
  for(const {num} of h.slice(0,300)){pairs(num).forEach(p=>inc(ps,p));shape(num).forEach((v,i)=>inc(forms[["sum","span","route"][i]],v));n++}
  for(let j=0;j<h.length-1;j++){
   const older=h[j+1],newer=h[j];if(!knownAdjacent(older,newer))continue;
   for(let p=0;p<3;p++){const m=pos[p],a=older.num[p],b=newer.num[p],r=trans(a,b),g=E[+a];m.n++;m.d[+b]++;inc(m.r,r);inc(m.group,g);inc(m.joint,g+"|"+r)}
  }
  for(const r of long){inc(observed,r.num);pairs(r.num).forEach(p=>inc(longPairs,p))}
  return {pos,ps,forms,n,observed,longPairs,longN:long.length};
 }
 const lift=(h,n,b,prior=50)=>(h+prior*b)/((n+prior)*b);
 const byScore=(a,b)=>b.score-a.score||a.num.localeCompare(b.num);
 // A double-anchor is tested against all 1,000 possible three-digit outcomes.
 // Historical occurrence counts are attached to those same outcomes, not treated as more possible codes.
 // This test scores the two-digit event BEFORE choosing any three-digit picks.
 function testDoublePool(anchor,ranked,t){
  if(ranked.length!==1000||ranked.some((c,i)=>c.num!==pool[i].num||!Number.isFinite(c.score)||c.score<=0))return null;
  const mass=ranked.reduce((sum,c)=>sum+c.score,0);
  const observedTotal=ranked.reduce((sum,c)=>sum+(t.observed[c.num]||0),0);
  if(!Number.isFinite(mass)||mass<=0||observedTotal!==t.longN)return null;
  const results=D.map(d=>{
   const num=pair(anchor,d),matches=[];let tested=0,observedHits=0,weightedMass=0;
   for(const c of ranked){
    tested++;
    if(!c.pairs.includes(num))continue;
    matches.push(c.num);observedHits+=t.observed[c.num]||0;weightedMass+=c.score;
   }
   const coverage=matches.length,historical=t.ps[num]||0,baseRate=coverage/tested,weighted=weightedMass/mass;
   const verified=tested===1000&&coverage===(anchor===d?28:54)&&coverage===base.pair[num]&&observedHits===(t.longPairs[num]||0);
   return {num,companion:d,tested,coverage,observedHits,observedTotal,historical,verified,matches,score:verified?.65*weighted/baseRate+.20*lift(historical,t.n,baseRate)+.15*lift(observedHits,observedTotal,baseRate):0,relation:rel(anchor,d)};
  });
  return results.every(x=>x.verified)?results.sort(byScore):null;
 }
 function predictPrepared(rows,anchor,seed=rows[0]?.num){
  if(!/^\d$/.test(anchor)||!/^\d{3}$/.test(seed||"")||rows.length<301)return null;
  const t=train(rows),weights=t.pos.map((m,p)=>D.map(y=>{const x=seed[p],g=E[+x],r=trans(x,y);return .5*((m.joint[g+"|"+r]||0)+3)/((m.group[g]||0)+30)+.3*((m.r[r]||0)+3)/(m.n+30)+.2*(m.d[+y]+3)/(m.n+30)}));
  const ranked=pool.map(p=>({num:p.num,pairs:p.pairs,score:weights[0][p.digits[0]]*weights[1][p.digits[1]]*weights[2][p.digits[2]]*Math.pow(["sum","span","route"].reduce((v,k,i)=>v*lift(t.forms[k][p.shape[i]]||0,t.n,base[k][p.shape[i]]/1000),1),.15)*Math.pow(lift(t.observed[p.num]||0,t.longN,.001,1000),.15)}));
  const doubles=testDoublePool(anchor,ranked,t);
  if(!doubles)return null;
  // Select only a verified distinct double-anchor; subsequently rank only its tested matching outcomes.
  const best=doubles.find(x=>x.companion!==anchor&&x.verified&&x.tested===1000);
  if(!best)return null;
  const selected=[best.num],admitted=new Set(best.matches);
  const candidates=ranked.filter(c=>admitted.has(c.num)).sort(byScore);
  const picks=candidates.slice(0,10).map(c=>({num:c.num,fly:c.num.replace(anchor,"").split("").sort().join(""),pair:best.num,score:c.score}));
  const flys=picks.map(c=>c.fly),selectedCoverage=best.coverage;
  return {seed,anchor,latest:rows[0],doubles,companion:best.companion,selected,selectedCoverage,picks,flys,candidateCount:candidates.length,anchorCoverage:pool.filter(c=>c.num.includes(anchor)).length,training:t.n,comparisonTraining:t.longN,testedPossibilities:best.tested};
 }
 function predict(rows,anchor,seed){return predictPrepared(normalize(rows),anchor,seed)}
 function historyPairs(rows,anchor,limit=1000){const h=normalize(rows).slice(0,limit),counts=Object.fromEntries(D.map(d=>[pair(anchor,d),0]));for(const r of h)for(const p of pairs(r.num))if(p in counts)counts[p]++;return {n:h.length,counts}}
 // 1,000 chronological target draws; each prediction sees only preceding rows.
 async function backtest(rows,anchor,limit=1000,onProgress=()=>{},cancel=()=>false,pause=()=>Promise.resolve()){
  const data=normalize(rows);let n=0,danHits=0,doubleHits=0,directHits=0,groupHits=0,doubleExpected=0;
  for(let i=0;i<data.length-301&&n<limit;i++){
   if(cancel())return null;
   if(!knownAdjacent(data[i+1],data[i]))continue;
   const r=predictPrepared(data.slice(i+1,i+1001),anchor);if(!r)continue;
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
 const M=wuxing1000,$=id=>document.getElementById(id),out=$("wuxing-1000-result");
 let archived=null,loading=false,lastKey="",failed=false;
 const game=()=>$("wuxing-new-game").value;
 function live(){return game()==="fc3d"?(typeof draws!=="undefined"?draws:[]):(typeof publishedPl3!=="undefined"?publishedPl3?.draws||[]:[])}
 function getRows(){return M.normalize([...live(),...(archived?.games?.[game()]||[])])}
 async function refreshArchive(){
  if(loading)return;loading=true;
  try{const r=await fetch("./double-fly-history.json?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw Error();const j=await r.json();if(!Array.isArray(j.games?.fc3d)||!Array.isArray(j.games?.pl3))throw Error();archived=j;failed=false}
  catch{failed=true}
  finally{loading=false;render()}
 }
 function render(force=false){
  if(location.hash!=="#wuxing-new")return;
  const a=$("wuxing-new-dan").value.trim(),rows=getRows(),seed=rows[0]?.num,key=[game(),a,Boolean(archived),failed,rows.map(r=>r.issue+":"+r.num).join(",")].join("|");
  $("wuxing-new-last").value=rows.length?rows[0].issue+"期 "+seed:"";
  if(!force&&key===lastKey)return;lastKey=key;
  if(!/^\d$/.test(a)){out.textContent="请输入0–9的独胆。";return}
  if(!archived||rows.length<301){out.textContent=failed?"正式开奖历史暂未同步，请重试。":"正在获取正式开奖历史…";return}
  const p=M.predictPrepared(rows,a,seed);if(!p||p.picks.length!==10){out.textContent="历史数据不足，暂不输出。";return}
  const codes=p.picks.map(x=>x.num);
  out.innerHTML='<div class="wuxing-number-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))"><span><small>适配独胆</small>'+p.companion+'</span><span><small>适配双胆</small>'+p.selected[0]+'</span></div><h3>直选 · 10组</h3><div class="wuxing-number-grid direct-five-grid">'+codes.map(n=>'<span>'+n+'</span>').join("")+'</div>'+directFormat.panel(codes)+'<p class="hint">历史统计参考，非中奖保证。</p>';
 }
 $("wuxing-new-dan").addEventListener("input",()=>{render(true);if(!archived)refreshArchive()});
 $("wuxing-new-run-dan").addEventListener("click",()=>{render(true);if(!archived||failed)refreshArchive()});
 $("wuxing-new-game").addEventListener("change",()=>{render(true);refreshArchive()});
 function refresh(){if(location.hash==="#wuxing-new"){render();refreshArchive()}}
 for(const e of ["hashchange","fc3d:data-updated","fc3d:extras-updated"])window.addEventListener(e,refresh);
 setInterval(refresh,60000);Promise.resolve().then(refresh);
})();

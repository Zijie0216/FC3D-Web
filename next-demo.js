/* Standalone retrospective demonstration: no calls to daily recommendation code. */
let demoPl3Archive=[];
const demoCache=new Map();
const nextDemoDigits=Array.from({length:10},(_,i)=>String(i));
function demoRows(primary, archive=[]){
 const m=new Map();
 for(const r of [...archive,...primary])if(r&&/^20\d{5}$/.test(r.issue)&&/^\d{3}$/.test(r.num)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date))m.set(r.issue,r);
 return [...m.values()].sort((a,b)=>b.issue.localeCompare(a.issue)).slice(0,1000);
}
function demoDanGroups(history){
  if(history.length<50)return null;
  const windows=[{n:Math.min(30,history.length),w:.2},{n:Math.min(100,history.length),w:.3},{n:history.length,w:.5}];
  // Count actual draw masks rather than individual appearances; zeta transform
  // makes coverage of any subset computable without rescanning the draws.
  const masks=Array.from({length:1024},(_,mask)=>{
    const ds=[];for(let d=0;d<10;d++)if(mask&(1<<d))ds.push(d);
    const k=ds.length;return {mask,ds,k,baselineAny:1-Math.pow(1-k/10,3),baselineFull:Math.pow(k/10,3),score:0};
  }).filter(x=>x.k>=1&&x.k<=7);
  for(const {n,w} of windows){
    const sums=Array(1024).fill(0),pos=Array.from({length:3},()=>Array(10).fill(0));
    for(const r of history.slice(0,n)){let mask=0;[...r.num].forEach((d,p)=>{mask|=1<<Number(d);pos[p][Number(d)]++});sums[mask]++}
    for(let bit=0;bit<10;bit++)for(let mask=0;mask<1024;mask++)if(mask&(1<<bit))sums[mask]+=sums[mask^(1<<bit)];
    for(const c of masks){
      const observedAny=n-sums[1023^c.mask],observedFull=sums[c.mask];
      const smAny=(observedAny+20*c.baselineAny)/(n+20),smFull=(observedFull+20*c.baselineFull)/(n+20);
      const miss=pos.reduce((prod,p)=>prod*(1-c.ds.reduce((s,d)=>s+(p[d]+1)/(n+10),0)),1);
      c.score+=w*(0.55*smAny+0.25*(1-miss)+0.20*smFull);
    }
  }
  // Choose the best single digit first. At each subsequent step only consider
  // supersets of the preceding set with one new digit, retaining insertion order.
  const result=[];let priorMask=0,ordered=[];
  for(let k=1;k<=7;k++){
    let best=null;
    for(const c of masks){
      if(c.k!==k||(c.mask&priorMask)!==priorMask)continue;
      if(!best||c.score>best.score+1e-12||(Math.abs(c.score-best.score)<=1e-12&&c.mask<best.mask))best=c;
    }
    const add=best.ds.find(d=>!(priorMask&(1<<d)));
    ordered=[...ordered,String(add)];priorMask=best.mask;
    result.push({k,nums:ordered.slice(),mask:priorMask,baselineAny:best.baselineAny,baselineFull:best.baselineFull});
  }
  return result;
}
function demoModel(history){
 if(history.length<50)return null;
 const wins=[{n:Math.min(30,history.length),w:.2},{n:Math.min(100,history.length),w:.3},{n:history.length,w:.5}];
 const danScore=Array(10).fill(0), pos=Array.from({length:3},()=>Array(10).fill(0));
 const sum=Array(28).fill(0),span=Array(10).fill(0);
 for(const {n,w} of wins){
  const dc=Array(10).fill(0),pc=Array.from({length:3},()=>Array(10).fill(0)),sc=Array(28).fill(0),sp=Array(10).fill(0);
  for(const r of history.slice(0,n)){
   const ds=r.num.split("").map(Number);
   new Set(ds).forEach(d=>dc[d]++);
   ds.forEach((d,p)=>pc[p][d]++);
   sc[ds.reduce((a,b)=>a+b,0)]++;sp[Math.max(...ds)-Math.min(...ds)]++;
  }
  for(let d=0;d<10;d++){danScore[d]+=w*(dc[d]+2.71)/(n+10);for(let p=0;p<3;p++)pos[p][d]+=w*(pc[p][d]+1)/(n+10);span[d]+=w*(sp[d]+1)/(n+10)}
  for(let s=0;s<28;s++)sum[s]+=w*(sc[s]+1)/(n+28);
 }
 const groups=demoDanGroups(history),dan=groups[0].nums[0];
 const picks=[];
 for(let i=0;i<1000;i++){
  const num=String(i).padStart(3,"0");if(!num.includes(dan))continue;
  const d=num.split("").map(Number),s=d.reduce((a,b)=>a+b,0),p=Math.max(...d)-Math.min(...d);
  const score=pos[0][d[0]]*pos[1][d[1]]*pos[2][d[2]]*Math.pow(sum[s]*span[p],.15);
  picks.push({num,score});
 }
 picks.sort((a,b)=>b.score-a.score||a.num.localeCompare(b.num));
 return {dan,groups,picks:picks.slice(0,10).map(x=>x.num),sample:history.length,danHistoricalScore:danScore[+dan]};
}
function demoBacktest(rows){
 let total=0,danHits=0,directHits=0,skipped=0;
 const groups=Array.from({length:7},(_,i)=>({k:i+1,anyHits:0,fullHits:0,baselineAny:1-Math.pow(1-(i+1)/10,3),baselineFull:Math.pow((i+1)/10,3)}));
 // Each evaluation uses strictly older results only; skip missing issues and year boundaries.
 for(let i=0;i<rows.length-50&&total<100;i++){
  const target=rows[i],prior=rows[i+1];
  if(target.issue.slice(0,4)!==prior.issue.slice(0,4)||Number(target.issue)!==Number(prior.issue)+1){skipped++;continue}
  const pred=demoModel(rows.slice(i+1));if(!pred)continue;total++;
  let actual=0;for(const d of target.num)actual|=1<<Number(d);
  pred.groups.forEach((g,j)=>{if(actual&g.mask)groups[j].anyHits++;if((actual&g.mask)===actual)groups[j].fullHits++});
  if(target.num.includes(pred.dan))danHits++;
  if(pred.picks.includes(target.num))directHits++;
 }
 return {total,danHits,directHits,groups,skipped};
}
function demoTarget(r){
 const yy=Number(r.issue.slice(0,4)),seq=Number(r.issue.slice(4));
 return r.date.endsWith("-12-31")?String(yy+1)+"001":seq<999?String(yy)+String(seq+1).padStart(3,"0"):"待官宣";
}
const demoDanNames=["独胆","双胆","三胆","四胆","五胆","六胆","七胆"];
const demoPct=x=>(100*x).toFixed(1)+"%";
function renderNextDemo(id,rows,source){
 const box=document.getElementById(id);if(!box)return;
 const key=rows.map(r=>r.issue+":"+r.num).join("|");
 if(rows.length<50){box.textContent="下期号码演示：至少需要50期历史开奖记录，目前 "+rows.length+" 期。";demoCache.delete(id);return}
 if(demoCache.get(id)===key)return;
 const m=demoModel(rows),bt=demoBacktest(rows),latest=rows[0],target=demoTarget(latest);
 const highlights=num=>num.split("").map(d=>d===m.dan?"<mark>"+d+"</mark>":d).join("");
 const groupHtml=m.groups.map((g,i)=>"<div class='demo-dan-card'><div><b>"+demoDanNames[i]+"</b><span>"+g.nums.join("")+"</span></div><small>"+(bt.total?"历史至少一胆 "+bt.groups[i].anyHits+"/"+bt.total+" · 随机 "+demoPct(g.baselineAny):"历史样本不足")+"</small></div>").join("");
 const table="<details class='demo-dan-details'><summary>展开七码分层回测 · "+bt.total+"期</summary><p class='next-demo-meta'>至少一胆=开奖号码任一位含该组数字；全覆盖=三位都在该组数字内（允许重复）。理论基准随组内码数变化。跳过缺期及跨年 "+bt.skipped+" 次。</p><div class='demo-dan-table-wrap'><table class='demo-dan-table'><thead><tr><th>胆组</th><th>至少一胆<br>实际 / 基准</th><th>三位全覆盖<br>实际 / 基准</th></tr></thead><tbody>"+bt.groups.map((g,i)=>"<tr><td>"+demoDanNames[i]+"</td><td>"+(bt.total?g.anyHits+"/"+bt.total+" ("+demoPct(g.anyHits/bt.total)+")":"—")+"<br><small>"+demoPct(g.baselineAny)+"</small></td><td>"+(bt.total?g.fullHits+"/"+bt.total+" ("+demoPct(g.fullHits/bt.total)+")":"—")+"<br><small>"+demoPct(g.baselineFull)+"</small></td></tr>").join("")+"</tbody></table></div><p class='next-demo-meta'>历史回测逐期只用此前数据；多码覆盖高不代表预测更准。逐级计算：先确定独胆，再固定前一级胆组，从剩余数字中按历史覆盖与位置走势评分选择一位追加。</p></details>";
 box.innerHTML="<h3>"+target+"期 · 下期号码演示</h3><p class='next-demo-meta'>截至 "+latest.issue+"期 "+latest.num+" · "+m.sample+"期正式开奖历史<br>"+source+" · 30/100/全量走势统计 · 逐级累加</p><h3>独胆至七胆（逐级累加）</h3><div class='demo-dan-grid'>"+groupHtml+"</div>"+table+"<h3>10组直选演示（包含独胆 "+m.dan+"）</h3><div class='next-demo-picks'>"+m.picks.map(n=>"<span>"+highlights(n)+"</span>").join("")+"</div><p class='next-demo-meta'>直选滚动检验 "+bt.directHits+"/"+bt.total+"，公平随机基准1%。未证明增加实际中奖概率。</p>";
 demoCache.set(id,key);
}
function renderNextDrawDemos(fc3d,pl3,archive){
 renderNextDemo("next-demo-fc3d",demoRows(fc3d),"福彩3D独立历史");
 renderNextDemo("next-demo-pl3",demoRows(pl3,archive),"体彩实时历史＋一定牛补充档案");
}
if(typeof module!=="undefined")module.exports={demoRows,demoModel,demoDanGroups,demoBacktest,demoTarget,renderNextDemo};

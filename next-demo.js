/* Standalone retrospective demonstration: no calls to daily recommendation code. */
let demoPl3Archive=[];
const demoCache=new Map();
const nextDemoDigits=Array.from({length:10},(_,i)=>String(i));
function demoRows(primary, archive=[]){
 const m=new Map();
 for(const r of [...archive,...primary])if(r&&/^20\d{5}$/.test(r.issue)&&/^\d{3}$/.test(r.num)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date))m.set(r.issue,r);
 return [...m.values()].sort((a,b)=>b.issue.localeCompare(a.issue)).slice(0,1000);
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
 const dan=nextDemoDigits.slice().sort((a,b)=>danScore[+b]-danScore[+a]||a.localeCompare(b))[0];
 const picks=[];
 for(let i=0;i<1000;i++){
  const num=String(i).padStart(3,"0");if(!num.includes(dan))continue;
  const d=num.split("").map(Number),s=d.reduce((a,b)=>a+b,0),p=Math.max(...d)-Math.min(...d);
  const score=pos[0][d[0]]*pos[1][d[1]]*pos[2][d[2]]*Math.pow(sum[s]*span[p],.15);
  picks.push({num,score});
 }
 picks.sort((a,b)=>b.score-a.score||a.num.localeCompare(b.num));
 return {dan,picks:picks.slice(0,10).map(x=>x.num),sample:history.length,danHistoricalScore:danScore[+dan]};
}
function demoBacktest(rows){
 let total=0,danHits=0,directHits=0;
 // Each prediction uses only chronologically older results, never the target.
 for(let i=0;i<Math.min(100,rows.length-50);i++){
  const pred=demoModel(rows.slice(i+1));if(!pred)continue;total++;
  if(rows[i].num.includes(pred.dan))danHits++;
  if(pred.picks.includes(rows[i].num))directHits++;
 }
 return {total,danHits,directHits};
}
function demoTarget(r){
 const yy=Number(r.issue.slice(0,4)),seq=Number(r.issue.slice(4));
 return r.date.endsWith("-12-31")?String(yy+1)+"001":seq<999?String(yy)+String(seq+1).padStart(3,"0"):"待官宣";
}
function renderNextDemo(id,rows,source){
 const box=document.getElementById(id);if(!box)return;
 const key=rows.map(r=>r.issue+":"+r.num).join("|");
 if(!rows.length||rows.length<50){box.textContent="下期号码演示：至少需要50期历史开奖记录，目前 "+rows.length+" 期。";return}
 if(demoCache.get(id)===key)return;demoCache.set(id,key);
 const m=demoModel(rows),bt=demoBacktest(rows),latest=rows[0],target=demoTarget(latest);
 const highlights=num=>num.split("").map(d=>d===m.dan?"<mark>"+d+"</mark>":d).join("");
 box.innerHTML="<h3>"+target+"期 · 下期号码演示</h3><p class='next-demo-meta'>截至 "+latest.issue+"期 "+latest.num+" · "+m.sample+"期正式开奖历史<br>"+source+" · 30/100/全量独立统计</p><div class='next-demo-dan'>独胆演示 <b>"+m.dan+"</b> <small>10组均含此数字</small></div><div class='next-demo-picks'>"+m.picks.map(n=>"<span>"+highlights(n)+"</span>").join("")+"</div><p class='next-demo-meta'>滚动回测 "+bt.total+"期：独胆 "+bt.danHits+"/"+bt.total+"、10组直选 "+bt.directHits+"/"+bt.total+"。随机理论基准分别为27.1%和1%，不代表下一期命中率。</p>";
}
function renderNextDrawDemos(fc3d,pl3,archive){
 renderNextDemo("next-demo-fc3d",demoRows(fc3d),"福彩3D独立历史");
 renderNextDemo("next-demo-pl3",demoRows(pl3,archive),"体彩实时历史＋一定牛补充档案");
}
if(typeof module!=="undefined")module.exports={demoRows,demoModel,demoBacktest,demoTarget,renderNextDemo};

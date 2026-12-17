const REVIEW_KEY="fc3d_review_v1";
function renderAdvanced(){
 if(typeof draws==="undefined")return;
 const sample=draws.slice(0,100);
 const hotEl=document.getElementById("hot-cold");
 if(hotEl){
  hotEl.innerHTML=[0,1,2].map(k=>{
   const arr=sample.map(x=>digits(x.num)[k]),freq=counts(arr);
   const order=freq.map((v,d)=>({d,v})).sort((a,b)=>b.v-a.v);
   const hot=order.slice(0,3).map(x=>x.d).join("、"),cold=order.slice(-3).reverse().map(x=>x.d).join("、");
   return "<div class='mini-row'><b>"+["百位","十位","个位"][k]+"</b><span>热码 "+hot+"</span><span>冷码 "+cold+"</span></div>";
  }).join("")||"暂无数据";
 }
 const pairEl=document.getElementById("pair-stats");
 if(pairEl){
  const pairs={};
  sample.forEach(x=>{const d=digits(x.num);[[d[0],d[1]],[d[1],d[2]]].forEach(p=>{const key=p.join("");pairs[key]=(pairs[key]||0)+1})});
  const top=Object.entries(pairs).sort((a,b)=>b[1]-a[1]).slice(0,8);
  pairEl.innerHTML=top.length?"<div class='mini-list'>"+top.map(([p,n])=>"<div class='mini-row'><b>"+p+"</b><span>"+n+"次</span></div>").join("")+"</div>":"暂无数据";
 }
 const bc=document.getElementById("backtest-count");if(bc)bc.textContent="当前历史样本："+draws.length+"期";
 renderReview();
}
function rankCandidates(history){
 const pos=[0,1,2].map(k=>counts(history.map(x=>digits(x.num)[k])));
 const overall=counts(history.flatMap(x=>digits(x.num)));
 const maxP=Math.max(1,...pos.flat()),maxO=Math.max(1,...overall);
 const rows=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
  const p=d.reduce((v,x,k)=>v+pos[k][x]/maxP,0)/3;
  const o=d.reduce((v,x)=>v+overall[x]/maxO,0)/3;
  rows.push({s,score:p*.7+o*.3});
 }
 return rows.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));
}
function runBacktest(){
 const out=document.getElementById("backtest-results");if(!out)return;
 if(draws.length<7){out.textContent="至少需要7期真实历史数据才能进行滚动回测。";return}
 let tested=0,hits=0,positionHits=0,randomExpected=0;
 // draws are newest-first. For each older target, use only draws that occurred before it.
 for(let i=draws.length-1;i>=1;i--){
  const history=draws.slice(i+1,Math.min(draws.length,i+101));
  if(history.length<5)continue;
  const target=draws[i].num;
  const top=rankCandidates(history).slice(0,20).map(x=>x.s);
  tested++;if(top.includes(target))hits++;
  if(top.some(s=>[0,1,2].filter(k=>s[k]===target[k]).length>=2))positionHits++;
 }
 randomExpected=tested*.02;
 out.innerHTML="<div class='metric-row'><div class='metric'><b>"+tested+"</b><small>有效回测期数</small></div><div class='metric'><b>"+hits+"</b><small>前20组直选命中</small></div><div class='metric'><b>"+(tested?(hits/tested*100).toFixed(2):"0")+"%</b><small>历史命中率</small></div><div class='metric'><b>"+randomExpected.toFixed(2)+"</b><small>随机20组理论期望命中数</small></div></div><p class='hint'>另有 "+positionHits+" 期至少命中两个对应位置数字（非直选命中）。每期使用此前最多100期数据；随机基准按20/1000估算。历史回测样本有限，不能证明未来优势。</p>";
}
function saveRecommendation(picks){
 if(!picks||!picks.length||!draws.length)return;
 const key=REVIEW_KEY,records=JSON.parse(localStorage.getItem(key)||"[]");
 const latest=draws[0].issue;
 const target=String(Number(latest)+1);
 records.unshift({baseIssue:latest,targetIssue:target,picks:picks.map(x=>x.s),createdAt:new Date().toISOString(),checked:false});
 localStorage.setItem(key,JSON.stringify(records.slice(0,100)));
 renderReview();
}
function renderReview(){
 const el=document.getElementById("review-results");if(!el)return;
 const records=JSON.parse(localStorage.getItem(REVIEW_KEY)||"[]");
 if(!records.length){el.textContent="暂无推荐记录。生成胆码推荐后，将从此开始记录并复盘。";return}
 const byIssue=new Map(draws.map(x=>[x.issue,x.num]));
 el.innerHTML=records.slice(0,20).map(r=>{
  const actual=byIssue.get(r.targetIssue);
  const hit=actual?r.picks.includes(actual):false;
  return "<div class='review-row'><b>基于 "+r.baseIssue+" 期 → 目标 "+r.targetIssue+" 期</b><br>推荐："+r.picks.slice(0,10).join("、")+(r.picks.length>10?" …":"")+"<br>"+(actual?"实际 "+actual+" · "+(hit?"前20组直选命中":"未命中"):"等待开奖数据同步")+"</div>";
 }).join("");
}
document.getElementById("run-backtest")?.addEventListener("click",runBacktest);
document.getElementById("filter-combos")?.addEventListener("click",()=>{
 const out=document.getElementById("combo-results");if(!out)return;
 const odd=document.getElementById("odd-filter").value,size=document.getElementById("size-filter").value;
 const result=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number),o=d.filter(x=>x%2).length,small=d.filter(x=>x<=4).length;
  if(odd!=="any"&&o!==Number(odd))continue;
  if(size==="small"&&small<2)continue;
  if(size==="big"&&small>1)continue;
  if(size==="equal"&&small!==1)continue;
  result.push(s);
 }
 out.innerHTML="<b>"+result.length+"组</b><div class='result-chips'>"+result.slice(0,60).map(s=>"<span>"+s+"</span>").join("")+"</div><p class='hint'>显示前60组；共符合条件 "+result.length+" 组。</p>";
});
renderAdvanced();

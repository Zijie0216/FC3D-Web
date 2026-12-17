const REVIEW_KEY="fc3d_review_v1";
function rankByPosition(history){const pos=[0,1,2].map(k=>counts(history.map(x=>digits(x.num)[k])));const out=[];for(let n=0;n<1000;n++){const s=String(n).padStart(3,"0"),d=s.split("").map(Number);out.push({s,score:d.reduce((v,x,k)=>v+pos[k][x],0)});}return out.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));}
function rankByOverall(history){const freq=counts(history.flatMap(x=>digits(x.num)));const out=[];for(let n=0;n<1000;n++){const s=String(n).padStart(3,"0"),d=s.split("").map(Number);out.push({s,score:d.reduce((v,x)=>v+freq[x],0)});}return out.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));}
function rankCandidates(history){const a=rankByPosition(history),b=rankByOverall(history);const br=new Map(b.map((x,i)=>[x.s,i]));return a.map((x,i)=>({s:x.s,score:(i+1)+br.get(x.s)})).sort((x,y)=>x.score-y.score||x.s.localeCompare(y.s));}
function renderAdvanced(){
 if(typeof draws==="undefined")return;
 const sample=draws.slice(0,100),hotEl=document.getElementById("hot-cold");
 if(hotEl)hotEl.innerHTML=[0,1,2].map(k=>{const freq=counts(sample.map(x=>digits(x.num)[k]));const order=freq.map((v,d)=>({d,v})).sort((a,b)=>b.v-a.v||a.d-b.d);return "<div class='mini-row'><b>"+["百位","十位","个位"][k]+"</b><span>热码 "+order.slice(0,3).map(x=>x.d).join("、")+"</span><span>冷码 "+order.slice(-3).reverse().map(x=>x.d).join("、")+"</span></div>"}).join("")||"暂无数据";
 const pairEl=document.getElementById("pair-stats");if(pairEl){const pairs={};sample.forEach(x=>{const d=digits(x.num);[[d[0],d[1]],[d[1],d[2]]].forEach(p=>{const k=p.join("");pairs[k]=(pairs[k]||0)+1})});pairEl.innerHTML=Object.entries(pairs).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([p,n])=>"<div class='mini-row'><b>"+p+"</b><span>"+n+"次</span></div>").join("")||"暂无数据";}
 const bc=document.getElementById("backtest-count");if(bc)bc.textContent="当前历史样本："+draws.length+"期";
 renderReview();renderModelLab();
}
function renderModelLab(){
 const el=document.getElementById("model-results");if(!el)return;
 if(draws.length<5){el.textContent="至少需要5期真实开奖数据。";return}
 const h=draws.slice(0,100),models=[["位置频次",rankByPosition(h)],["整体频次",rankByOverall(h)],["双模型综合",rankCandidates(h)]];
 const top=models.map(([name,list])=>({name,nums:list.slice(0,10).map(x=>x.s)}));
 const common=top[0].nums.filter(s=>top[1].nums.includes(s));
 el.innerHTML=top.map(x=>"<p><b>"+x.name+"前10：</b>"+x.nums.join("、")+"</p>").join("")+"<p>位置频次与整体频次前10重合："+common.length+"组（"+(common.join("、")||"无")+"）</p><p class='hint'>这里只比较模型排序结果，不是概率证明。模型排名受样本长度和随机波动影响。</p>";
}
function runBacktest(){
 const out=document.getElementById("backtest-results");if(!out)return;
 if(draws.length<8){out.textContent="至少需要8期历史数据，建议100期以上。";return}
 let tested=0,hit20=0,hit10=0,position2=0,randomExpected=0;
 // draws is newest-first. For target index i, only use older draws at i+1 and beyond.
 for(let i=draws.length-2;i>=0;i--){
  const history=draws.slice(i+1,i+101);
  if(history.length<5)continue;
  const target=draws[i].num,ranked=rankCandidates(history);
  const top20=ranked.slice(0,20).map(x=>x.s),top10=ranked.slice(0,10).map(x=>x.s);
  tested++;if(top20.includes(target))hit20++;if(top10.includes(target))hit10++;
  if(top20.some(s=>[0,1,2].filter(k=>s[k]===target[k]).length>=2))position2++;
 }
 randomExpected=tested*.02;
 const pct=n=>tested?(n/tested*100).toFixed(2)+"%":"—";
 out.innerHTML="<div class='metric-row'><div class='metric'><b>"+tested+"</b><small>滚动测试期数</small></div><div class='metric'><b>"+hit20+"</b><small>综合前20直选命中</small></div><div class='metric'><b>"+pct(hit20)+"</b><small>前20命中率</small></div><div class='metric'><b>"+pct(hit10)+"</b><small>前10命中率</small></div></div><p>前20组中至少有2个位置数字相同："+position2+"期。</p><p class='hint'>随机选20个不同直选号码，单期直选命中理论概率为2%，测试"+tested+"期的期望命中数约"+randomExpected.toFixed(2)+"。此回测每期只使用该期之前的历史数据；样本仍可能有限，不能据此保证未来优势。</p>";
}
function saveRecommendation(picks){if(!picks||!picks.length||!draws.length)return;const records=JSON.parse(localStorage.getItem(REVIEW_KEY)||"[]");const base=draws[0].issue;if(records.some(r=>r.baseIssue===base))return;records.unshift({baseIssue:base,picks:picks.map(x=>typeof x==="string"?x:x.s),createdAt:new Date().toISOString()});localStorage.setItem(REVIEW_KEY,JSON.stringify(records.slice(0,100)));renderReview();}
function recordDailyPick(){const saved=JSON.parse(localStorage.getItem("fc3d_daily_picks_v1")||"{}");if(saved.picks?.length)saveRecommendation(saved.picks);}
function renderReview(){
 const el=document.getElementById("review-results");if(!el)return;
 const records=JSON.parse(localStorage.getItem(REVIEW_KEY)||"[]");if(!records.length){el.textContent="暂无推荐记录。每日推荐生成后，将从此开始记录。";return}
 el.innerHTML=records.slice(0,20).map(r=>{const later=draws.filter(x=>x.issue>r.baseIssue).sort((a,b)=>a.issue.localeCompare(b.issue))[0];const hit=later&&r.picks.includes(later.num);return "<div class='review-row'><b>基于 "+r.baseIssue+" 期推荐</b><br>推荐："+r.picks.slice(0,10).join("、")+"<br>"+(later?"后续 "+later.issue+" 期实际 "+later.num+" · "+(hit?"前10组直选命中":"未命中"):"等待后续开奖同步")+"</div>"}).join("");
}
document.getElementById("run-backtest")?.addEventListener("click",runBacktest);
document.getElementById("filter-combos")?.addEventListener("click",()=>{const out=document.getElementById("combo-results");if(!out)return;const odd=document.getElementById("odd-filter").value,size=document.getElementById("size-filter").value,result=[];for(let n=0;n<1000;n++){const s=String(n).padStart(3,"0"),d=s.split("").map(Number),o=d.filter(x=>x%2).length,small=d.filter(x=>x<=4).length;if(odd!=="any"&&o!==Number(odd))continue;if(size==="small"&&small<2)continue;if(size==="big"&&small>1)continue;if(size==="equal"&&small!==1)continue;result.push(s);}out.innerHTML="<b>"+result.length+"组</b><div class='result-chips'>"+result.slice(0,60).map(s=>"<span>"+s+"</span>").join("")+"</div><p class='hint'>显示前60组；共符合条件 "+result.length+" 组。</p>";});
renderAdvanced();recordDailyPick();

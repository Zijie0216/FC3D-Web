const REVIEW_KEY="fc3d_review_v2";
function hist(n=100){return draws.slice(0,Math.min(n,draws.length))}
function rankPosition(h){const p=[0,1,2].map(k=>counts(h.map(x=>digits(x.num)[k])));return rankBy(h,d=>d.reduce((s,x,k)=>s+p[k][x],0))}
function rankOverall(h){const f=counts(h.flatMap(x=>digits(x.num)));return rankBy(h,d=>d.reduce((s,x)=>s+f[x],0))}
function rankRecent(h){const recent=h.slice(0,Math.min(30,h.length));const p=[0,1,2].map(k=>counts(recent.map(x=>digits(x.num)[k])));return rankBy(h,d=>d.reduce((s,x,k)=>s+p[k][x],0))}
function rankBy(h,score){const out=[];for(let n=0;n<1000;n++){const s=String(n).padStart(3,"0"),d=s.split("").map(Number);out.push({s,score:score(d)})}return out.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s))}
function rankCandidates(h){const lists=[rankPosition(h),rankOverall(h),rankRecent(h)];const ranks=lists.map(list=>new Map(list.map((x,i)=>[x.s,i])));return Array.from({length:1000},(_,n)=>String(n).padStart(3,"0")).map(s=>({s,score:ranks.reduce((v,m)=>v+m.get(s),0)})).sort((a,b)=>a.score-b.score||a.s.localeCompare(b.s))}

function renderTrendSumSpan(){
 const meta=document.getElementById("trend-structure-meta");
 const spanEl=document.getElementById("trend-span-result");
 const sumEl=document.getElementById("trend-sum-result");
 if(!meta||!spanEl||!sumEl)return;
 try{
  const rows=Array.isArray(draws)?draws:[];
  if(rows.length<10){
   meta.textContent="至少需要10期真实开奖数据；当前"+rows.length+"期。";
   spanEl.textContent=sumEl.textContent="等待至少10期数据。";
   return;
  }
  const windows=[
   {rows:rows.slice(0,10),weight:.5},
   {rows:rows.slice(0,30),weight:.3},
   {rows:rows.slice(0,100),weight:.2}
  ];
  const getDigits=row=>String(row.num).padStart(3,"0").split("").map(Number);
  const distribution=(list,kind,max)=>{
   const freq=Array(max+1).fill(0);
   list.forEach(row=>{
    const d=getDigits(row);
    const value=kind==="span"?Math.max(...d)-Math.min(...d):d[0]+d[1]+d[2];
    if(Number.isInteger(value)&&value>=0&&value<=max)freq[value]++;
   });
   return freq;
  };
  const rank=(kind,max)=>{
   const score=Array(max+1).fill(0);
   windows.forEach(w=>{
    const f=distribution(w.rows,kind,max);
    f.forEach((n,i)=>score[i]+=w.weight*n/w.rows.length);
   });
   const recent=distribution(rows.slice(0,100),kind,max);
   return score.map((v,i)=>({value:i,score:v,count:recent[i]}))
    .sort((a,b)=>b.score-a.score||b.count-a.count||a.value-b.value).slice(0,5);
  };
  const render=(items,unit)=>items.map((x,i)=>
   "<div class='trend-rank-row'><b>"+(i+1)+"</b><strong>"+x.value+unit+"</strong><span>近100期 "+x.count+"次</span><em>加权指数 "+(x.score*100).toFixed(2)+"</em></div>"
  ).join("");
  spanEl.innerHTML=render(rank("span",9),"");
  sumEl.innerHTML=render(rank("sum",27),"");
  meta.textContent="已分析"+rows.length+"期历史数据｜权重：近10期50%、近30期30%、近100期20%｜最新："+rows[0].issue+" "+rows[0].num;
 }catch(error){
  meta.textContent="推荐计算异常："+(error&&error.message?error.message:String(error));
  spanEl.textContent=sumEl.textContent="计算失败，请刷新网页重试。";
  console.error("走势和值跨度推荐计算失败",error);
 }
}

function renderAdvanced(){if(typeof draws==="undefined")return;renderTrendSumSpan();const sample=hist(100),hot=document.getElementById("hot-cold");if(hot)hot.innerHTML=[0,1,2].map(k=>{const f=counts(sample.map(x=>digits(x.num)[k])),o=f.map((v,d)=>({d,v})).sort((a,b)=>b.v-a.v||a.d-b.d);return "<div class='mini-row'><b>"+["百位","十位","个位"][k]+"</b><span>热码 "+o.slice(0,3).map(x=>x.d).join("、")+"</span><span>冷码 "+o.slice(-3).reverse().map(x=>x.d).join("、")+"</span></div>"}).join("");const pairs={};sample.forEach(x=>{const d=digits(x.num);[[d[0],d[1]],[d[1],d[2]]].forEach(p=>pairs[p.join("")]=(pairs[p.join("")]||0)+1)});const pe=document.getElementById("pair-stats");if(pe)pe.innerHTML=Object.entries(pairs).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([p,n])=>"<div class='mini-row'><b>"+p+"</b><span>"+n+"次</span></div>").join("");const bc=document.getElementById("backtest-count");if(bc)bc.textContent="当前历史样本："+draws.length+"期";renderReview();renderModelLab()}
function renderModelLab(){const el=document.getElementById("model-results");if(!el)return;if(draws.length<5){el.textContent="至少需要5期真实开奖数据。";return}const specs=[["近30期",30],["近50期",50],["近100期",100],["近200期",200]].filter(x=>draws.length>=x[1]);const models=specs.map(([name,n])=>({name,nums:rankCandidates(hist(n)).slice(0,20).map(x=>x.s)}));const consensus=models.length?models[0].nums.filter(s=>models.every(m=>m.nums.includes(s))):[];el.innerHTML=models.map(m=>"<p><b>"+m.name+"综合模型前20：</b>"+m.nums.join("、")+"</p>").join("")+"<p><b>多周期共同入选：</b>"+(consensus.join("、")||"暂无共同号码")+"</p><p class='hint'>模型按历史位置频次、整体频次和近30期频次排名。多模型一致不代表真实中奖概率更高。</p>"}
function runBacktest(){
 const out=document.getElementById("backtest-results");if(!out)return;
 const data=draws.slice().sort((a,b)=>b.issue.localeCompare(a.issue));
 if(data.length<35){out.textContent="至少需要35期历史数据，才能使用至少30期训练样本进行滚动回测；当前"+data.length+"期。";return}
 const models=[
  {key:"position",name:"位置频次模型",rank:rankPosition},
  {key:"overall",name:"整体频次模型",rank:rankOverall},
  {key:"recent",name:"近30期位置模型",rank:rankRecent},
  {key:"ensemble",name:"多模型综合",rank:rankCandidates}
 ];
 const stats=Object.fromEntries(models.map(m=>[m.key,{top10:0,top20:0}]));
 let tested=0;
 // draws is newest-first. For target index i, only indices > i are older and eligible for training.
 for(let i=data.length-1;i>=0;i--){
  const train=data.slice(i+1,i+101);
  if(train.length<30)continue;
  const actual=data[i].num;
  for(const m of models){
   const ranked=m.rank(train);
   if(ranked.slice(0,10).some(x=>x.s===actual))stats[m.key].top10++;
   if(ranked.slice(0,20).some(x=>x.s===actual))stats[m.key].top20++;
  }
  tested++;
 }
 if(!tested){out.textContent="没有足够的历史测试样本。";return}
 const pct=n=>(100*n/tested).toFixed(2)+"%";
 const rows=models.map(m=>"<tr><td>"+m.name+"</td><td>"+stats[m.key].top10+"/"+tested+"（"+pct(stats[m.key].top10)+"）</td><td>"+stats[m.key].top20+"/"+tested+"（"+pct(stats[m.key].top20)+"）</td></tr>").join("");
 out.innerHTML="<p>严格时间顺序滚动回测｜测试期数："+tested+"｜每期训练窗口：目标期之前最多100期（至少30期）。</p><div class='metric-row'><div class='metric'><b>1.00%</b><small>随机10组理论基准</small></div><div class='metric'><b>2.00%</b><small>随机20组理论基准</small></div></div><div style='overflow-x:auto'><table class='review-table'><thead><tr><th>模型</th><th>前10组直选命中</th><th>前20组直选命中</th></tr></thead><tbody>"+rows+"</tbody></table></div><p class='hint'>每个目标期只使用当时之前已经开奖的数据；随机基准是等概率随机选取不同直选号码的理论命中率。模型表现若未在足够长的样本中稳定超过基准，不应称为提高中奖率；短期领先也可能只是随机波动。</p>";
}

function saveRecommendation(picks){
 if(!picks?.length||!draws.length)return;
 let rows=[];try{rows=JSON.parse(localStorage.getItem(REVIEW_KEY)||"[]");if(!Array.isArray(rows))rows=[]}catch(e){rows=[]}
 const base=draws[0].issue;if(rows.some(x=>x.baseIssue===base))return;
 rows.unshift({baseIssue:base,picks:picks.map(x=>typeof x==="string"?x:x.s),model:"近10/30/100期实时走势综合",createdAt:new Date().toISOString()});
 localStorage.setItem(REVIEW_KEY,JSON.stringify(rows.slice(0,200)));renderReview();
}
function recordDailyPick(){const s=JSON.parse(localStorage.getItem("fc3d_daily_picks_v1")||"{}");if(s.picks?.length)saveRecommendation(s.picks)}
function renderReview(){
 const el=document.getElementById("review-results");if(!el)return;
 let rows=[];try{rows=JSON.parse(localStorage.getItem(REVIEW_KEY)||"[]");if(!Array.isArray(rows))rows=[]}catch(e){rows=[]}
 if(!rows.length){el.textContent="每日推荐生成后，从此开始记录，不会补造历史记录。记录保存在当前设备浏览器中。";return}
 el.innerHTML="<p class='hint'>已留档 "+rows.length+" 期推荐；每个开奖期号只记录一次，等待后续真实开奖核对。</p>"+rows.slice(0,30).map(r=>{
  const later=draws.filter(x=>x.issue>r.baseIssue).sort((a,b)=>a.issue.localeCompare(b.issue))[0];
  return "<div class='review-row'><b>基于 "+r.baseIssue+" 期 · "+new Date(r.createdAt).toLocaleString()+"</b><br>模型："+(r.model||"历史走势推荐")+" · "+r.picks.length+"组："+r.picks.join("、")+"<br>"+(later?"后续 "+later.issue+" 期 "+later.num+" · "+(r.picks.includes(later.num)?"直选命中":"未命中"):"等待下一期开奖")+"</div>";
 }).join("");
}
document.getElementById("run-backtest")?.addEventListener("click",runBacktest);
document.getElementById("filter-combos")?.addEventListener("click",()=>{const out=document.getElementById("combo-results");if(!out)return;const odd=document.getElementById("odd-filter").value,size=document.getElementById("size-filter").value,result=[];for(let n=0;n<1000;n++){const s=String(n).padStart(3,"0"),d=s.split("").map(Number),o=d.filter(x=>x%2).length,small=d.filter(x=>x<=4).length;if(odd!=="any"&&o!==Number(odd))continue;if(size==="small"&&small<2)continue;if(size==="big"&&small>1)continue;if(size==="equal"&&small!==1)continue;result.push(s)}out.innerHTML="<b>"+result.length+"组</b><div class='result-chips'>"+result.slice(0,60).map(s=>"<span>"+s+"</span>").join("")+"</div><p class='hint'>显示前60组；共符合条件 "+result.length+" 组。筛选不会改变单注概率。</p>"});
renderAdvanced();if(typeof renderDailyPicks==="function")renderDailyPicks();recordDailyPick();

// Fixed-span shrink tool: 1-3 distinct required digits and exactly one selected span.
function runShrink(){
 const input=document.getElementById("shrink-dan"),spanInput=document.getElementById("shrink-span"),out=document.getElementById("shrink-result");
 if(!input||!spanInput||!out)return;
 const raw=input.value.trim(),span=spanInput.value;
 if(!/^[0-9]{1,3}$/.test(raw)){out.textContent="请输入1–3个胆码（0–9），不可留空。";return}
 const dan=[...new Set(raw.split("").map(Number))];
 if(dan.length!==raw.length){out.textContent="胆码不能重复，请重新输入。";return}
 if(span===""){out.textContent="请只选择一个跨度值（0–9）。";return}
 const target=Number(span),matches=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
  if(!dan.every(x=>d.includes(x)))continue;
  const actual=Math.max(...d)-Math.min(...d);
  if(actual===target)matches.push(s);
 }
 out.innerHTML="<p><b>胆码：</b>"+dan.join("、")+"　<b>指定跨度：</b>"+target+"　<b>符合组合：</b>"+matches.length+"组</p>"+(matches.length?"<div class='result-chips'>"+matches.map(s=>"<span>"+s+"</span>").join("")+"</div>":"<p>没有符合条件的直选组合，请更换跨度或胆码。</p>")+"<p class='hint'>筛选条件为包含全部胆码且跨度恰好等于所选值。该工具只筛选组合，不代表提高中奖概率。</p>";
}
document.getElementById("run-shrink")?.addEventListener("click",runShrink);

/* Descriptive charts and independently published histories. */
let publishedReviews=[],publishedSimulation=null,extraLoading=false;
function renderTrendCharts(){
 const meta=document.getElementById("chart-meta"),grid=document.getElementById("chart-grid"),dist=document.getElementById("chart-distributions");
 if(!meta||!grid||!dist)return;
 const n=Number(document.getElementById("chart-window")?.value||100),rows=draws.slice(0,n);
 if(!rows.length){meta.textContent="等待真实开奖数据。";grid.innerHTML=dist.innerHTML="";return}
 const list=rows.map(r=>({issue:r.issue,num:r.num,d:digits(r.num)}));
 const positions=[0,1,2].map(k=>counts(list.map(r=>r.d[k]))),routes=[0,0,0],sum=Array(28).fill(0),span=Array(10).fill(0);
 list.forEach(r=>{r.d.forEach(d=>routes[d%3]++);sum[r.d.reduce((a,b)=>a+b,0)]++;span[Math.max(...r.d)-Math.min(...r.d)]++});
 const bars=(title,arr)=>"<div class='chart-distribution'><h3>"+title+"</h3>"+arr.map((v,i)=>"<div class='chart-bar'><span>"+i+"</span><i style='width:"+100*v/Math.max(1,...arr)+"%'></i><b>"+v+"</b></div>").join("")+"</div>";
 meta.textContent="实际 "+rows.length+" 期｜"+rows.at(-1).issue+"—"+rows[0].issue+"｜012路数字次数："+routes.join(" / ");
 dist.innerHTML="<details><summary>展开数字频次、跨度、和值历史分布</summary><div class='chart-dist-grid'>"+bars("百位",positions[0])+bars("十位",positions[1])+bars("个位",positions[2])+bars("跨度",span)+bars("和值",sum)+"</div></details>";
 const head="<thead><tr><th rowspan='2'>期号</th>"+["百位","十位","个位"].map(t=>"<th colspan='10'>"+t+"</th>").join("")+"<th rowspan='2'>和值</th><th rowspan='2'>跨度</th><th rowspan='2'>012路</th></tr><tr>"+Array.from({length:3},()=>Array.from({length:10},(_,i)=>"<th>"+i+"</th>").join("")).join("")+"</tr></thead>";
 grid.innerHTML="<table class='lottery-chart'>"+head+"<tbody>"+list.map(r=>"<tr><th>"+r.issue+"</th>"+r.d.map(d=>Array.from({length:10},(_,i)=>"<td class='"+(i===d?"hit":"")+"'>"+(i===d?i:"·")+"</td>").join("")).join("")+"<td>"+r.d.reduce((a,b)=>a+b,0)+"</td><td>"+(Math.max(...r.d)-Math.min(...r.d))+"</td><td>"+r.d.map(d=>d%3).join("")+"</td></tr>").join("")+"</tbody></table>";
}
function renderPublishedReview(){
 const el=document.getElementById("review-results");if(!el)return;
 if(!publishedReviews.length){el.textContent="后台归档尚无记录；系统只登记实际生成的期次，不补造历史。";return}
 el.replaceChildren();
 const headline=document.createElement("p");headline.className="hint";headline.textContent="后台留档 "+publishedReviews.length+" 期 · 同一来源跨设备可核查";el.append(headline);
 publishedReviews.slice(0,30).forEach(r=>{const row=document.createElement("div");row.className="review-row";
 const heading=document.createElement("b");heading.textContent="依据正式开奖 "+r.baseIssue+" 期 · "+r.createdAt;row.append(heading,document.createElement("br"));
 row.append("首页实际10组："+r.picks.join("、"),document.createElement("br"),r.result?"核对 "+r.result.issue+" 期 "+r.result.num+" · "+(r.result.hit?"直选命中":"未命中"):"等待后续真实开奖核对");el.append(row)});
}
function renderSimulation(){
 const status=document.getElementById("simulation-status"),out=document.getElementById("simulation-results");if(!status||!out)return;
 out.innerHTML="";
 if(!publishedSimulation?.draws?.length){status.textContent="第三方数据暂不可用；未生成或填充虚构号码。";return}
 const rows=publishedSimulation.draws.filter(r=>/^20\d{5}$/.test(r.issue)&&/^\d{3}$/.test(r.num));
 if(!rows.length){status.textContent="模拟号资料格式无法验证。";return}
 status.textContent=(publishedSimulation.status==="ok"?"第三方历史记录":"第三方暂不可用，保留上次资料")+"｜最近记录 "+rows[0].issue+" "+rows[0].num+"｜检查："+(publishedSimulation.checkedAt||"未知")+"（非官方）";
 const sample=rows.slice(0,30),freq=counts(sample.flatMap(r=>digits(r.num)));
 out.innerHTML="<p class='hint'>近"+sample.length+"期模拟号码历史频次（0–9）："+freq.join("、")+"</p><div class='draws'>"+sample.slice(0,12).map(r=>"<div class='draw'><small>"+r.issue+"</small><b>"+r.num+"</b></div>").join("")+"</div>";
}
async function refreshExtraData(){
 if(extraLoading)return;extraLoading=true;
 try{
 const get=async name=>{
  for(const prefix of ["./","https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/"]){
   try{const res=await timedFetch(prefix+name+"?ts="+Date.now(),{cache:"no-store"},9000);if(res.ok)return await res.json()}catch{}
  }return null;
 };
 const [review,sim]=await Promise.all([get("recommendations.json"),get("simulations.json")]);
 if(Array.isArray(review?.records)){
  publishedReviews=review.records.filter(r=>/^20\d{5}$/.test(String(r.baseIssue))&&Array.isArray(r.picks)&&r.picks.length===10&&r.picks.every(n=>/^\d{3}$/.test(n)));
 }
 if(sim&&Array.isArray(sim.draws))publishedSimulation=sim;
 renderPublishedReview();renderSimulation();
 }finally{extraLoading=false}
}
document.getElementById("chart-window")?.addEventListener("change",renderTrendCharts);
document.getElementById("copy-shrink")?.addEventListener("click",async()=>{
 const msg=document.getElementById("copy-status"),value=(window.lastShrinkMatches||[]).join("、");if(!value)return;
 try{await navigator.clipboard.writeText(value);msg.textContent="已复制 "+window.lastShrinkMatches.length+" 组。"}
 catch{const field=document.createElement("textarea");field.value=value;field.readOnly=true;msg.replaceChildren(field);field.select();msg.append("请长按复制。")}
});
renderTrendCharts();renderPublishedReview();renderSimulation();refreshExtraData();

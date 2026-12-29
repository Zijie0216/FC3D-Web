/* Descriptive charts and independently published histories. */
let publishedReviews=[],publishedSimulation=null,publishedSimulationHistory=null,publishedPl3=null,extraLoading=false;
let extraHealth={};
const extraCacheKey="fc3d_extra_verified_v2";
try{
 const c=JSON.parse(localStorage.getItem(extraCacheKey)||"{}");
 publishedReviews=syncFreshness.mergeReviews([{records:c.review}]);
 publishedSimulation=syncFreshness.mergeFeeds([c.sim]);
 publishedSimulationHistory=syncFreshness.mergeFeeds([c.history]);
 publishedPl3=syncFreshness.mergeRows([c.pl3],true,500);
 if(Array.isArray(c.demo))demoPl3Archive=syncFreshness.mergeRows([{draws:c.demo}],true,1000)?.draws||[];
}catch(e){console.warn("辅助数据缓存不可读",e)}
function clearExtraCache(){
 publishedReviews=[];publishedSimulation=publishedSimulationHistory=publishedPl3=null;demoPl3Archive=[];extraHealth={};
 try{localStorage.removeItem(extraCacheKey)}catch{}
 renderPublishedReview();renderSimulation();renderPl3Draw();refreshNextDemos();
}
function persistExtras(){
 try{localStorage.setItem(extraCacheKey,JSON.stringify({review:publishedReviews,sim:publishedSimulation,history:publishedSimulationHistory,pl3:publishedPl3,demo:demoPl3Archive}))}catch(e){console.warn("辅助数据缓存不可写",e)}
}
function refreshNextDemos(){
 renderNextDrawDemos(draws,publishedPl3?.draws||[],demoPl3Archive);
 updateDataHealth();
}
function updateDataHealth(){
 const el=document.getElementById("data-continuity-status");if(!el)return;
 const fc=draws[0],pl=publishedPl3?.draws?.[0],rev=publishedReviews[0];
 const labels={ok:"已联网读取",cached:"联网失败，保留缓存",stale:"镜像较旧，保留较新记录",waiting:"等待联网"};
 const state=k=>labels[extraHealth[k]||"waiting"];
 const rows=[["福彩正式开奖",fc?.issue||"无"],["排列三正式开奖",pl?.issue||"无",state("pl3-draws.json")],["开奖自动复盘（留档）",rev?.baseIssue||"无",state("recommendations.json")],["下期号码演示（福彩/排列三）",(fc?demoTarget(fc):"—")+" / "+(pl?demoTarget(pl):"—")]];
 for(const game of ["fc3d","pl3"])for(const prefix of ["ydniu","lecai","pinble","report"]){
  const f=getTrials(prefix+"_"+game);rows.push([f.name+(f.name.endsWith("）")?"":"（"+(game==="fc3d"?"福":"体")+"）"),f.rows[0]?.issue||"无",f.status==="ok"?state("simulations-v2.json"):f.status==="screenshot"?"截图资料": "最近缓存/未核验"]);
 }
 el.replaceChildren(...rows.map(([name,issue,status])=>{const p=document.createElement("p");p.textContent=name+"："+issue+(status?" · "+status:"");return p}));
}
window.addEventListener("fc3d:data-updated",refreshNextDemos);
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
let trialGame="fc3d";
const trialSources={
 report_fc3d:{name:"用户提供彩神通简报（福）",source:"https://mp.weixin.qq.com/s/LFvEUDOIdfpKhPxsZus2KQ",game:"fc3d"},
 report_pl3:{name:"用户提供彩神通简报（体）",source:"https://mp.weixin.qq.com/s/LFvEUDOIdfpKhPxsZus2KQ",game:"pl3"},
 pinble_fc3d:{name:"拼搏历史镜像（福）",source:"https://711kc.com/lottery/FC3DKJH",game:"fc3d"},
 pinble_pl3:{name:"拼搏历史镜像（体）",source:"https://711kc.com/lottery/PL3KJH",game:"pl3"},
 ydniu_fc3d:{name:"一定牛",source:"https://www.ydniu.com/",game:"fc3d"},
 ydniu_pl3:{name:"一定牛",source:"https://www.ydniu.com/",game:"pl3"},
 lecai_fc3d:{name:"乐彩网",source:"https://3dx.17500.cn/",game:"fc3d"},
 lecai_pl3:{name:"乐彩网",source:"https://www.17500.cn/kj/list-pl3.html",game:"pl3"}
};
const safeDigits=(x,n=3)=>typeof x==="string"&&new RegExp("^\\d{"+n+"}$").test(x);
function getTrials(key){
 const meta=trialSources[key],legacy=key==="pinble_fc3d"?publishedSimulation:null;
 const feed=publishedSimulation?.feeds?.[key]||legacy||{};
 const historyFeed=publishedSimulationHistory?.feeds?.[key];
 const history=historyFeed?.draws;
 const byIssue=new Map();
 for(const r of [...(Array.isArray(history)?history:[]),...(Array.isArray(feed.draws)?feed.draws:[])])if(safeDigits(r.issue,7)&&safeDigits(r.num))byIssue.set(r.issue,r);
 const rows=[...byIssue.values()].filter(r=>safeDigits(r.issue,7)&&safeDigits(r.num)).map(r=>({issue:r.issue,num:r.num,watch:(safeDigits(r.watch)||typeof r.watch==="string"&&/^\d,\d$/.test(r.watch))?r.watch:null,gold:safeDigits(r.gold,1)?r.gold:null,recommend:safeDigits(r.recommend,1)?r.recommend:null,correspond:safeDigits(r.correspond)?r.correspond:null,articleUrl:typeof r.source==="string"&&r.source.startsWith("https://mp.weixin.qq.com/s/")?r.source:null})).sort((a,b)=>b.issue.localeCompare(a.issue));
 return {...meta,source:typeof historyFeed?.source==="string"&&historyFeed.source.startsWith("https://mp.weixin.qq.com/s/")?historyFeed.source:meta.source,rows,status:extraHealth["simulations-v2.json"]==="cached"&&feed.status==="ok"?"unavailable":feed.status||historyFeed?.status||"unavailable",checkedAt:typeof feed.checkedAt==="string"?feed.checkedAt:"",publishedAt:typeof historyFeed?.publishedAt==="string"?historyFeed.publishedAt:""};
}
function trialWaiting(game,issue){
 const latest=game==="fc3d"?draws[0]:publishedPl3?.draws?.[0];if(!latest||!latest.date)return false;
 const now=new Date(),today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
 const time=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",hour12:false}).format(now);
 return latest.date<today&&time>="17:00"&&issue<=latest.issue;
}
function renderHomeTrials(){
 const out=document.getElementById("home-trials-result");if(!out)return;out.replaceChildren();
 for(const game of ["fc3d","pl3"]){
  // One coherent provider for each row; don't attach attention code from another provider.
  const providers=["lecai_"+game,"ydniu_"+game].map(getTrials).filter(f=>f.rows.length);
  const report=getTrials("report_"+game);
  providers.sort((a,b)=>b.rows[0].issue.localeCompare(a.rows[0].issue)||(b.status==="ok")-(a.status==="ok"));
  const card=document.createElement("div");card.className="home-trial-card";
  const h=document.createElement("b");h.textContent=game==="fc3d"?"福彩3D":"排列三";card.append(h);
  if(report.rows.length){const r=report.rows[0],label=document.createElement("small");label.textContent="用户提供简报（来源未核验） · "+r.issue+"期 · "+(report.status==="screenshot"?"截图核对":"来源记录")+(trialWaiting(game,r.issue)?" · 新期待确认":"");card.append(label);const detail=document.createElement("span");detail.textContent="模试 "+r.num+" / 对应 "+(r.correspond||"—")+" / 关注 "+(r.watch||"—")+" / "+(r.recommend?"荐 "+r.recommend:"金 "+(r.gold||"—"));card.append(detail);}
  if(!providers.length){if(!report.rows.length)card.append("暂无已核记录");out.append(card);continue}
  const f=providers[0],row=f.rows[0],stamp=document.createElement("small");stamp.textContent=f.name+" · "+row.issue+"期"+(f.status!=="ok"?"（缓存）":"")+(trialWaiting(game,row.issue)?" · 今日待确认":"");card.append(stamp);
  const nums=document.createElement("span");nums.textContent="试机 "+row.num+"  /  关注 "+(row.watch||"未提供");card.append(nums);out.append(card)
 }
}
function renderSimulation(){
 const status=document.getElementById("simulation-status"),out=document.getElementById("simulation-results");if(!status||!out)return;
 out.replaceChildren();
 const title=trialGame==="fc3d"?"福彩3D":"排列三";
 status.textContent=title+" · 拼搏官网暂无法读取（2026-12-26 12:20 查询提示无访问权限）；以下是独立来源或用户截图，不代表拼搏官网实时同步。";
 for(const prefix of ["report","pinble","ydniu","lecai"]){
  const key=prefix+"_"+trialGame,f=getTrials(key);
  const section=document.createElement("section");section.className="trial-source-card";
  const h=document.createElement("h3");h.textContent=f.name;section.append(h);
  const info=document.createElement("p");info.className="hint";
  info.textContent=(f.status==="screenshot"?"按用户提供截图录入，公众号官方身份未核验；新期需取得可核验数据"+(f.publishedAt?"｜原文发布："+f.publishedAt:""):f.status==="ok"?"来源同步正常":f.rows.length?"来源当前未确认，显示最近缓存":"来源暂不可用，无已核记录")+(f.checkedAt?"｜最近检查："+f.checkedAt:"");
  section.append(info);
  if(f.rows.length){
   const p=document.createElement("p");p.className="trial-source-current";const r=f.rows[0];
   p.textContent=r.issue+"期 · 模拟试机号 "+r.num+" · 关注码 "+(r.watch||"该来源未提供")+(trialWaiting(trialGame,r.issue)?" · 今日待确认":"");section.append(p);
   if(r.gold||r.recommend||r.correspond){const extra=document.createElement("small");extra.textContent=(r.recommend?"荐 "+r.recommend:"金码 "+(r.gold||"未提供"))+" · 对应码 "+(r.correspond||"未提供");section.append(extra)}
   const details=document.createElement("details"),summary=document.createElement("summary");summary.textContent="查看最近"+Math.min(50,f.rows.length)+"期同源记录";details.append(summary);
   const table=document.createElement("table");table.className="review-table trial-history";table.innerHTML="<thead><tr><th>期号</th><th>模拟号</th><th>关注码</th><th>对应码</th><th>"+(prefix==="report"?"金/荐":"金码")+"</th></tr></thead><tbody>"+f.rows.slice(0,50).map(x=>"<tr><td>"+x.issue+"</td><td>"+x.num+"</td><td>"+(x.watch||"—")+"</td><td>"+(x.correspond||"—")+"</td><td>"+(x.recommend?"荐 "+x.recommend:x.gold?(prefix==="report"?"金 "+x.gold:x.gold):"—")+"</td></tr>").join("")+"</tbody></table>";details.append(table);section.append(details);
  }
  if(prefix==="report"&&!f.rows[0]?.articleUrl){const provenance=document.createElement("p");provenance.className="hint";provenance.textContent=f.rows.length?"本期来源：用户提供截图（未提供原文链接）":"暂无本期原文链接";section.append(provenance)}else{const link=document.createElement("a");link.href=prefix==="report"?f.rows[0].articleUrl:f.source;link.target="_blank";link.rel="noopener noreferrer";link.textContent=prefix==="report"?"本期原文链接（身份未核验）":"原始来源";section.append(link)}out.append(section)
 }
 renderTrialTrend();renderHomeTrials();
}
function computeTrialStatistics(rows){
 const sample=rows.slice(0,50),positions=[0,1,2].map(pos=>{
  const counts=Array(10).fill(0);
  const recent=Array(10).fill(0);
  sample.forEach((r,i)=>{counts[Number(r.num[pos])]++;if(i<20)recent[Number(r.num[pos])]++});
  const rank=Array.from({length:10},(_,d)=>({d,count:counts[d],recent:recent[d]})).sort((a,b)=>b.count-a.count||b.recent-a.recent||a.d-b.d);
  return rank;
 });
 return {sample,positions};
}
function renderTrialTrend(){
 const meta=document.getElementById("trial-trend-meta"),out=document.getElementById("trial-position-picks"),chart=document.getElementById("trial-chart");
 if(!meta||!out||!chart)return;
 const selection=document.getElementById("trial-source-choice")?.value||"auto";
 const feeds=["pinble","ydniu","lecai"].map(k=>({key:k,...getTrials(k+"_"+trialGame)}));
 const f=feeds.find(x=>x.key===selection)||feeds.slice().sort((a,b)=>String(b.rows[0]?.issue||"").localeCompare(String(a.rows[0]?.issue||""))||Math.min(50,b.rows.length)-Math.min(50,a.rows.length))[0];
 const {sample,positions}=computeTrialStatistics(f.rows);
 const n=sample.length;
 meta.textContent=f.name+" · 实际 "+n+"/50 期"+(n?" · "+sample.at(-1).issue+"—"+sample[0].issue:"")+(n<50?" · 数据不足50期，保持真实记录":"")+(f.status!=="ok"?" · 历史缓存":"")+"；仅统计该来源的模拟试机号。";
 if(!n){out.textContent="暂无真实记录。";chart.textContent="暂无走势。";return}
 if(n<10)out.textContent="少于10期，不生成定位参考。";
 else{
  out.innerHTML="<h3>百十个位直选定位参考（各3码）</h3><div class='trial-pick-grid'>"+positions.map((rank,i)=>"<div class='trial-pick'><b>"+["百位","十位","个位"][i]+"</b><div class='trial-pick-balls'>"+rank.slice(0,3).map(x=>"<span>"+x.d+"</span>").join("")+"</div><small>"+rank.slice(0,3).map(x=>x.d+"："+x.count+"/"+n+"次").join(" · ")+"</small></div>").join("")+"</div><p class='hint'>按历史出现次数排序，同频按近20期次数排序，再按数字排序。历史频率不是未来命中概率；公平独立随机模型下，每位3码覆盖率30%，三位同时覆盖2.7%。</p>";
 }
 const head="<thead><tr><th rowspan='2'>期号</th><th rowspan='2'>模拟号</th>"+["百位","十位","个位"].map(t=>"<th colspan='10'>"+t+"</th>").join("")+"<th rowspan='2'>和值</th><th rowspan='2'>跨度</th><th rowspan='2'>012</th></tr><tr>"+Array.from({length:3},()=>Array.from({length:10},(_,i)=>"<th>"+i+"</th>").join("")).join("")+"</tr></thead>";
 chart.innerHTML="<table class='lottery-chart trial-position-chart'>"+head+"<tbody>"+sample.map(r=>{const d=r.num.split("").map(Number);return "<tr><th>"+r.issue+"</th><td><b>"+r.num+"</b></td>"+d.map((x,pos)=>Array.from({length:10},(_,i)=>"<td class='"+(i===x?"hit trial-hit-"+pos:"")+"'>"+(i===x?i:"·")+"</td>").join("")).join("")+"<td>"+d.reduce((a,b)=>a+b,0)+"</td><td>"+(Math.max(...d)-Math.min(...d))+"</td><td>"+d.map(x=>x%3).join("")+"</td></tr>"}).join("")+"</tbody></table>";
}
document.getElementById("trial-source-choice")?.addEventListener("change",renderTrialTrend);
function chooseTrial(game){trialGame=game;for(const k of ["fc3d","pl3"]){const b=document.getElementById("trial-"+k);if(b){b.setAttribute("aria-pressed",String(k===game));b.className=k===game?"":"ghost"}}renderSimulation()}
document.getElementById("trial-fc3d")?.addEventListener("click",()=>chooseTrial("fc3d"));
document.getElementById("trial-pl3")?.addEventListener("click",()=>chooseTrial("pl3"));
document.getElementById("refresh-trials")?.addEventListener("click",refreshExtraData);
function renderPl3Draw(){
 const rows=Array.isArray(publishedPl3?.draws)?publishedPl3.draws.filter(r=>safeDigits(r.issue,7)&&safeDigits(r.num)&&/^\d{4}-\d{2}-\d{2}$/.test(r.date)):[],latest=rows[0];
 const balls=document.getElementById("pl3-balls"),heading=document.getElementById("pl3-latest"),status=document.getElementById("pl3-status"),history=document.getElementById("pl3-history");
 if(balls){balls.replaceChildren();for(const digit of (latest?.num||"---")){const el=document.createElement("span");el.textContent=digit;balls.append(el)}}
 if(heading)heading.textContent=latest?latest.issue+"期 · "+latest.date:"等待已核数据";
 if(status){const labels={ok:"已取得核验记录",waiting_for_confirmation:"新期等待多源核验",waiting_for_today_draw:"今日正式开奖仍待核验",unavailable:"来源暂不可用，保留已核历史"};status.textContent=(extraHealth["pl3-draws.json"]==="cached"?"联网失败，保留已核历史":extraHealth["pl3-draws.json"]==="stale"?"镜像滞后，保留较新核验数据":labels[publishedPl3?.status]||"等待同步")+"｜实际"+rows.length+"期"+(publishedPl3?.checkedAt?"｜最近检查："+publishedPl3.checkedAt:"")+(Array.isArray(latest?.sources)?"｜核对："+latest.sources.join("、"):"")}
 if(history)history.innerHTML=rows.slice(0,20).map(r=>"<div class='draw'><small>"+r.issue+"</small><b>"+r.num+"</b></div>").join("");
}
async function refreshExtraData(){
 if(extraLoading)return;extraLoading=true;
 try{
 const get=async name=>{
  const prefixes=["./","https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/"];
  const responses=await Promise.allSettled(prefixes.map(async prefix=>{
   const res=await timedFetch(prefix+name+"?ts="+Date.now(),{cache:"no-store"},9000);
   if(!res.ok)throw Error("HTTP "+res.status);
   return await res.json();
  }));
  const isUsable=v=>name==="recommendations.json"?Array.isArray(v?.records):name==="simulations-v2.json"||name==="simulation-history.json"?v?.feeds&&typeof v.feeds==="object":Array.isArray(v?.draws)&&v.draws.some(r=>syncFreshness.validRow(r,true));
  const values=responses.filter(r=>r.status==="fulfilled"&&isUsable(r.value)).map(r=>r.value);
  extraHealth[name]=values.length?"ok":"cached";return values;
 };
 const [reviews,sims,pl3s,histories,archives]=await Promise.all([get("recommendations.json"),get("simulations-v2.json"),get("pl3-draws.json"),get("simulation-history.json"),get("pl3-demo-history.json")]);
 demoPl3Archive=syncFreshness.mergeRows([...archives,{draws:demoPl3Archive}],true,1000)?.draws||[];
 publishedSimulationHistory=syncFreshness.mergeFeeds([...histories,publishedSimulationHistory])||publishedSimulationHistory;
 publishedReviews=syncFreshness.mergeReviews([{records:publishedReviews},...reviews]);
 publishedSimulation=syncFreshness.mergeFeeds([...sims,publishedSimulation])||publishedSimulation;
 const onlinePl3=syncFreshness.mergeRows(pl3s,true,500);
 publishedPl3=syncFreshness.mergeRows([...pl3s,publishedPl3],true,500)||publishedPl3;
 if(onlinePl3&&publishedPl3?.draws?.[0]?.issue>onlinePl3.draws[0].issue)extraHealth["pl3-draws.json"]="stale";
 persistExtras();
 for(const render of [renderPublishedReview,renderSimulation,renderPl3Draw,refreshNextDemos]){
  try{render()}catch(e){console.error("辅助模块刷新失败",render.name,e)}
 }
 window.dispatchEvent(new Event("fc3d:extras-updated"));
 }finally{extraLoading=false}
}
document.getElementById("chart-window")?.addEventListener("change",renderTrendCharts);
document.getElementById("copy-shrink")?.addEventListener("click",async()=>{
 const msg=document.getElementById("copy-status"),value=directFormat.lines(window.lastShrinkMatches||[]);if(!value)return;
 try{await navigator.clipboard.writeText(value);msg.textContent="已复制 "+window.lastShrinkMatches.length+" 组。"}
 catch{const field=document.createElement("textarea");field.value=value;field.readOnly=true;msg.replaceChildren(field);field.select();msg.append("请长按复制。")}
});
renderTrendCharts();renderPublishedReview();renderSimulation();renderHomeTrials();renderPl3Draw();refreshNextDemos();refreshExtraData();

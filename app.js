const KEY="fc3d_draws_v1";let draws=JSON.parse(localStorage.getItem(KEY)||"[]");const $=id=>document.getElementById(id);function save(){localStorage.setItem(KEY,JSON.stringify(draws));render();if(typeof renderOmissions==="function")renderOmissions();if(typeof renderAdvanced==="function")renderAdvanced()}function digits(n){return String(n).padStart(3,"0").split("").map(Number)}function counts(a){return Array.from({length:10},(_,d)=>a.filter(x=>x===d).length)}function bars(el,arr){const max=Math.max(1,...arr);el.innerHTML=arr.map((v,i)=>'<div class="barrow"><span>'+i+'</span><div class="bar"><i style="width:'+(v/max*100)+'%"></i></div><strong>'+v+'</strong></div>').join("")}function render(){draws.sort((a,b)=>b.issue.localeCompare(a.issue));$("count").innerHTML=draws.length+' <em>期</em>';$("latest").textContent=draws[0]?'最近一期：'+draws[0].issue+' · '+draws[0].num:'尚未录入开奖数据';const recent=draws.slice(0,30);$("draws").className="draws"+(draws.length?"":" empty");$("draws").innerHTML=draws.slice(0,12).map(x=>'<div class="draw"><small>'+x.issue+'</small><b>'+x.num+'</b></div>').join("")||"暂无数据，请联网更新。";const all=recent.flatMap(x=>digits(x.num));const c=counts(all);if(recent.length){const hot=c.map((v,i)=>({i,v})).sort((a,b)=>b.v-a.v).slice(0,3).map(x=>x.i);const latest=digits(recent[0].num);$("insights").innerHTML='<p>近'+recent.length+'期整体出现较多的数字：<b>'+hot.join("、")+'</b>。</p><p>最近一期和值：<b>'+latest.reduce((a,b)=>a+b,0)+'</b>；跨度：<b>'+ (Math.max(...latest)-Math.min(...latest))+'</b>。</p><p>当前统计样本仅'+recent.length+'期，样本较小时波动较大。</p>'}else $("insights").textContent="录入数据后生成统计摘要。";if(typeof renderDailyPicks==="function"){try{renderDailyPicks()}catch(e){const m=$("daily-meta");if(m)m.textContent="推荐计算失败："+e.message}}} $("clear").onclick=()=>{if(confirm("确定清空本机保存的全部数据？")){draws=[];save()}};$("export").onclick=()=>{const csv="期号,开奖号码\n"+draws.map(x=>x.issue+","+x.num).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv"}));a.download="福彩3D历史数据.csv";a.click();URL.revokeObjectURL(a.href)};render();
function selectedSample(){const n=Number($("sample-size")?.value||100);return draws.slice(0,Math.min(n,200))}
function renderOmissions(){
 const el=$("omissions");if(!el)return;
 const sample=selectedSample();
 if(!sample.length){el.textContent="暂无开奖数据";return}
 const positionSections=["百位","十位","个位"].map((name,k)=>{
  const arr=sample.map(x=>digits(x.num)[k]);
  const rows=Array.from({length:10},(_,d)=>{const at=arr.indexOf(d);return {d,miss:at<0?sample.length:at}});
  return "<h3>"+name+"遗漏（近"+sample.length+"期）</h3><div class='freq'>"+rows.map(x=>"<div class='digit'><b>"+x.d+"</b><small>"+(x.miss===sample.length?"未出现":x.miss+"期")+"</small></div>").join("")+"</div>";
 });
 el.innerHTML=positionSections.reduce((html,section)=>html+section,"");
}
function generateDan(){
 const raw=$("danma").value.trim();
 if(!/^[0-9]{1,3}$/.test(raw)){alert("请输入1到3个数字胆码，例如 2 或 25 或 258");return}
 const dan=[...new Set(raw.split("").map(Number))];
 if(dan.length!==raw.length){alert("胆码请勿重复输入");return}
 if(draws.length<5){$("dan-result").textContent="目前只有"+draws.length+"期数据，至少录入5期后再推演。";return}
 const sample=selectedSample();
 const pos=[0,1,2].map(k=>counts(sample.map(x=>digits(x.num)[k])));
 const overall=counts(sample.flatMap(x=>digits(x.num)));
 const maxP=Math.max(1,...pos.flat()),maxO=Math.max(1,...overall);
 const sumMin=Number($("sum-min")?.value||0),sumMax=Number($("sum-max")?.value||27);
 const spanMin=Number($("span-min")?.value||0),spanMax=Number($("span-max")?.value||9);
 if(sumMin>sumMax||spanMin>spanMax){$("dan-result").textContent="筛选范围设置无效，请检查最小值和最大值。";return}
 const scored=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
  if(!dan.every(x=>d.includes(x)))continue;
  const sum=d.reduce((a,b)=>a+b,0),span=Math.max(...d)-Math.min(...d);
  if(sum<sumMin||sum>sumMax||span<spanMin||span>spanMax)continue;
  const p=d.reduce((v,x,k)=>v+pos[k][x]/maxP,0)/3;
  const o=d.reduce((v,x)=>v+overall[x]/maxO,0)/3;
  const score=p*.7+o*.3;
  scored.push({s,score,sum,span});
 }
 scored.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));
 const top=scored.slice(0,20);
 $("dan-result").innerHTML='<div class="dan-meta">胆码：<b>'+dan.join("、")+'</b>　样本：近'+sample.length+'期　筛选后：'+scored.length+'组　和值：'+sumMin+'–'+sumMax+'　跨度：'+spanMin+'–'+spanMax+'</div>'+(top.length?'<div class="dan-grid">'+top.map((x,i)=>'<div class="dan-card"><small>第'+(i+1)+'位</small><b>'+x.s+'</b><span>和值 '+x.sum+' · 跨度 '+x.span+'</span></div>').join("")+'</div>':"<p>当前筛选条件下没有符合的直选组合，请放宽范围。</p>")+'<p class="hint">排序依据：百十个位历史频次70% + 整体数字频次30%。这是历史统计排序，不是中奖概率预测。</p>';
 if(typeof saveRecommendation==="function")saveRecommendation(top);
}

if($("generate"))$("generate").onclick=generateDan;
["sample-size","sum-min","sum-max","span-min","span-max"].forEach(id=>{if($(id))$(id).onchange=()=>{renderOmissions();if($("danma")?.value)generateDan()}});
renderOmissions();

async function refreshOfficial(){
 const status=$("sync-status"),button=$("refresh");
 if(button)button.disabled=true;
 if(status)status.textContent="正在连接历史数据源…";
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),15000);
 try{
  const url="https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/draws.json?v="+Date.now();
  const response=await fetch(url,{cache:"no-store",signal:controller.signal});
  if(!response.ok)throw new Error("数据源HTTP "+response.status);
  const payload=await response.json();
  if(!Array.isArray(payload.draws)||payload.draws.length<100)throw new Error("数据文件不足100期，当前收到"+(payload.draws?.length||0)+"期");
  const raw=payload.draws;
  const valid=raw.filter(x=>/^\d{7,8}$/.test(String(x.issue))&&/^\d{3}$/.test(String(x.num))&&(!x.date||/^\d{4}-\d{2}-\d{2}$/.test(String(x.date))));
  const seen=new Set();for(const x of valid){if(seen.has(String(x.issue)))throw new Error("发现重复期号："+x.issue);seen.add(String(x.issue))}
  if(valid.length!==raw.length)throw new Error("数据校验失败：存在期号、号码或日期格式错误");
  if(valid.length<100)throw new Error("有效号码不足100期，当前"+valid.length+"期");
  draws=valid.map(x=>({issue:String(x.issue),num:String(x.num),date:x.date||"",source:"synced"})).sort((a,b)=>b.issue.localeCompare(a.issue));
  save();
  renderDailyPicks();
  let checkInfo="";try{const sr=await fetch("./sync-status.json?v="+Date.now(),{cache:"no-store"});if(sr.ok){const st=await sr.json();checkInfo="｜上次成功检查 "+new Date(st.checkedAt).toLocaleString()+"｜预计下次检查 "+new Date(st.nextCheckAt).toLocaleString()}}catch(e){} if(status)status.textContent="已同步："+(payload.source||"历史数据镜像")+"｜"+draws.length+"期｜最新 "+draws[0].issue+" "+draws[0].num+"（开奖日期 "+(draws[0].date||"未知")+"）｜数据生成 "+new Date(payload.updatedAt).toLocaleString()+checkInfo;
 }catch(error){
  const reason=error.name==="AbortError"?"连接超时（15秒）":error.message;
  if(status)status.textContent="同步失败："+reason+"；当前本机缓存 "+draws.length+" 期。请稍后重试。";
 }finally{
  clearTimeout(timeout);
  if(button)button.disabled=false;
 }
}
if($("refresh"))$("refresh").onclick=refreshOfficial;
refreshOfficial();
renderDailyPicks();

function runShrink(){
 const raw=$("shrink-dan").value.trim();
 if(raw&&!/^[0-9]{1,3}$/.test(raw)){alert("胆码请输入1至3个数字，或留空");return}
 const dan=[...new Set(raw.split("").map(Number))];
 if(dan.length!==raw.length){alert("胆码不能重复");return}
 const min=Number($("shrink-min").value),max=Number($("shrink-max").value);
 if(min>max){$("shrink-result").textContent="最小跨度不能大于最大跨度。";return}
 const result=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
  if(!dan.every(x=>d.includes(x)))continue;
  const span=Math.max(...d)-Math.min(...d);
  if(span<min||span>max)continue;
  result.push({s,span});
 }
 const groups={};result.forEach(x=>(groups[x.span]??=[]).push(x.s));
 $("shrink-result").innerHTML="<p>胆码：<b>"+(dan.length?dan.join("、"):"不限")+"</b>　跨度："+min+"–"+max+"</p><div class='metric-row'><div class='metric'><b>"+result.length+"</b><small>缩水后直选组合</small></div><div class='metric'><b>"+(1000-result.length)+"</b><small>排除组合</small></div><div class='metric'><b>"+(result.length/10).toFixed(1)+"%</b><small>剩余比例</small></div></div>"+Object.keys(groups).sort((a,b)=>a-b).map(k=>"<h3>跨度 "+k+"（"+groups[k].length+"组）</h3><div class='result-chips'>"+groups[k].map(s=>"<span>"+s+"</span>").join("")+"</div>").join("")+"<p class='hint'>已完整列出符合条件的组合。缩水只减少组合数量；每一注直选的理论概率不因筛选而改变。</p>";
}
$("run-shrink")?.addEventListener("click",runShrink);

function renderDailyPicks(){
 const box=$("daily-result"),meta=$("daily-meta"),dateEl=$("daily-date");
 if(!box||!meta)return;
 const now=new Date(),day=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0")+"-"+String(now.getDate()).padStart(2,"0");
 if(dateEl)dateEl.textContent=day;
 if(draws.length<5){meta.textContent="至少需要5期真实历史数据；当前 "+draws.length+" 期。";box.innerHTML="";return}
 const sample=draws.slice(0,100),pos=[0,1,2].map(k=>counts(sample.map(x=>digits(x.num)[k]))),overall=counts(sample.flatMap(x=>digits(x.num)));
 const maxP=Math.max(1,...pos.flat()),maxO=Math.max(1,...overall),ranked=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
  const p=d.reduce((v,x,k)=>v+pos[k][x]/maxP,0)/3,o=d.reduce((v,x)=>v+overall[x]/maxO,0)/3;
  ranked.push({s,score:p*.7+o*.3,sum:d.reduce((a,b)=>a+b,0),span:Math.max(...d)-Math.min(...d)});
 }
 ranked.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));
 const top=ranked.slice(0,20);
 meta.textContent="基于最新 "+sample.length+" 期｜最新开奖 "+sample[0].issue+" "+sample[0].num+"｜每日生成";
 const singlePct=(100/1000).toFixed(1),groupPct=(top.length/1000*100).toFixed(1);
  box.innerHTML=top.map((x,i)=>"<div class='dan-card'><small>推荐 "+(i+1)+"</small><b>"+x.s+"</b><span>和值 "+x.sum+" · 跨度 "+x.span+"</span><span class='probability'>单注理论直选概率 "+singlePct+"%</span></div>").join("")+"<div class='probability-summary'><b>"+top.length+"组不同直选号码合计理论概率："+groupPct+"%</b><span>按每期1000种等可能直选结果计算；历史评分不会提高单注真实概率。</span></div>";
 const key="fc3d_daily_picks_v1",old=JSON.parse(localStorage.getItem(key)||"{}");
 if(old.day!==day||old.baseIssue!==sample[0].issue)localStorage.setItem(key,JSON.stringify({day,baseIssue:sample[0].issue,picks:top.map(x=>x.s),generatedAt:now.toISOString()}));
 if(typeof recordDailyPick==="function")recordDailyPick();
}

// Refresh data automatically while the page is open. The server-side verified
// workflow checks every 15 minutes; this browser check keeps open screens current.
let lastBrowserSync=0;
async function refreshIfDue(){
 const button=$("refresh");
 if(button?.disabled)return;
 const now=Date.now();
 if(now-lastBrowserSync<4*60*1000)return;
 lastBrowserSync=now;
 await refreshOfficial();
}
setInterval(refreshIfDue,5*60*1000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshIfDue()});

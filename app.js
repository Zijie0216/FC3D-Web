const KEY="fc3d_draws_v1";let draws=[];try{const cached=JSON.parse(localStorage.getItem(KEY)||"[]");if(Array.isArray(cached))draws=cached.filter(x=>x&&/^\d{7,8}$/.test(String(x.issue))&&/^\d{3}$/.test(String(x.num)));}catch(e){console.warn("本机缓存无法解析，等待联网数据恢复",e)}const $=id=>document.getElementById(id);function save(){try{localStorage.setItem(KEY,JSON.stringify(draws))}catch(e){console.warn('本机缓存不可写',e)}render();if(typeof renderOmissions==="function")renderOmissions();if(typeof renderAiKill==="function")renderAiKill();if(typeof renderAdvanced==="function")renderAdvanced()}function digits(n){return String(n).padStart(3,"0").split("").map(Number)}function counts(a){return Array.from({length:10},(_,d)=>a.filter(x=>x===d).length)}function bars(el,arr){const max=Math.max(1,...arr);el.innerHTML=arr.map((v,i)=>'<div class="barrow"><span>'+i+'</span><div class="bar"><i style="width:'+(v/max*100)+'%"></i></div><strong>'+v+'</strong></div>').join("")}function render(){draws.sort((a,b)=>b.issue.localeCompare(a.issue));$("count").innerHTML=draws.length+' <em>期</em>';$("latest").textContent=draws[0]?'最近一期：'+draws[0].issue+' · '+draws[0].num:'尚未录入开奖数据';const recent=draws.slice(0,30);$("draws").className="draws"+(draws.length?"":" empty");$("draws").innerHTML=draws.slice(0,12).map(x=>'<div class="draw"><small>'+x.issue+'</small><b>'+x.num+'</b></div>').join("")||"暂无数据，请联网更新。";const all=recent.flatMap(x=>digits(x.num));const c=counts(all);if(recent.length){const hot=c.map((v,i)=>({i,v})).sort((a,b)=>b.v-a.v).slice(0,3).map(x=>x.i);const latest=digits(recent[0].num);$("insights").innerHTML='<p>近'+recent.length+'期整体出现较多的数字：<b>'+hot.join("、")+'</b>。</p><p>最近一期和值：<b>'+latest.reduce((a,b)=>a+b,0)+'</b>；跨度：<b>'+ (Math.max(...latest)-Math.min(...latest))+'</b>。</p><p>当前统计样本仅'+recent.length+'期，样本较小时波动较大。</p>'}else $("insights").textContent="录入数据后生成统计摘要。";if(typeof renderDailyPicks==="function"){try{renderDailyPicks()}catch(e){const m=$("daily-meta");if(m)m.textContent="推荐计算失败："+e.message}}if(typeof renderSmartDan==="function"){try{renderSmartDan()}catch(e){console.warn("智能胆码计算失败",e)}}} $("clear").onclick=()=>{if(confirm("确定清空本机保存的全部数据？")){draws=[];save()}};$("export").onclick=()=>{const csv="期号,开奖号码\n"+draws.map(x=>x.issue+","+x.num).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv"}));a.download="福彩3D历史数据.csv";a.click();URL.revokeObjectURL(a.href)};render();
function renderDailyPicks(){
 const meta=$("daily-meta"),out=$("daily-result"),dateEl=$("daily-date"),posOut=$("daily-position-result");
 if(!meta||!out)return;
 const now=new Date();
 const stamp=new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(now);
 if(dateEl)dateEl.textContent="每分钟刷新走势 · 北京时间 "+stamp;
 if(draws.length<10){meta.textContent="至少需要10期真实历史数据；当前"+draws.length+"期。";out.innerHTML="";if(posOut)posOut.innerHTML="";return}
 const sample=draws.slice(0,Math.min(100,draws.length));
 const w10=draws.slice(0,Math.min(10,draws.length));
 const w30=draws.slice(0,Math.min(30,draws.length));
 const names=["百位","十位","个位"];
 const freq=(rows,k)=>counts(rows.map(x=>digits(x.num)[k]));
 const pos100=[0,1,2].map(k=>freq(sample,k));
 const pos30=[0,1,2].map(k=>freq(w30,k));
 const pos10=[0,1,2].map(k=>freq(w10,k));
 const overall100=counts(sample.flatMap(x=>digits(x.num)));
 const overall30=counts(w30.flatMap(x=>digits(x.num)));
 const rate=(arr,d)=>arr[d]/Math.max(1,arr.reduce((a,b)=>a+b,0));
 const digitScore=(k,d)=>.5*rate(pos10[k],d)+.3*rate(pos30[k],d)+.2*rate(pos100[k],d);
 const positionPicks=names.map((name,k)=>Array.from({length:10},(_,d)=>({d,score:digitScore(k,d),r10:pos10[k][d],r30:pos30[k][d],r100:pos100[k][d]})).sort((a,b)=>b.score-a.score||a.d-b.d).slice(0,3));
 if(posOut)posOut.innerHTML=positionPicks.map((arr,k)=>"<div class='position-pick'><b>"+names[k]+"推荐</b><div class='position-digits'>"+arr.map(x=>"<span>"+x.d+"</span>").join("")+"</div><small>近10期50% · 近30期30% · 近100期20%</small></div>").join("");
 const ranked=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
  const position=d.reduce((v,x,k)=>v+digitScore(k,x),0)/3;
  const overall=.5*rate(overall30,d[0])*.0 + d.reduce((v,x)=>v+(.65*rate(overall30,x)+.35*rate(overall100,x)),0)/3;
  const trend=d.reduce((v,x,k)=>v+digitScore(k,x),0)/3;
  ranked.push({s,score:trend*.8+overall*.2,sum:d.reduce((a,b)=>a+b,0),span:Math.max(...d)-Math.min(...d)});
 }
 ranked.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));
 const picks=ranked.slice(0,10);
 meta.textContent="按近10/30/100期走势动态加权｜样本"+sample.length+"期｜最新开奖 "+draws[0].issue+" "+draws[0].num+"｜10组综合直选｜每分钟重算";
 out.innerHTML=picks.map((x,i)=>"<div class='dan-card'><small>推荐 "+(i+1)+"</small><b>"+x.s+"</b><span>和值 "+x.sum+" · 跨度 "+x.span+"</span></div>").join("");
 const total=$("daily-total-probability");
 if(total)total.textContent="10组不同直选号码合计理论概率：1.0%（仅理论覆盖率）";
 if(typeof saveRecommendation==="function")saveRecommendation(picks);
}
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

function renderAiKill(){
 const out=$("ai-kill-result");if(!out)return;
 const sample=selectedSample(),killed=Math.max(1,Math.min(3,Number($("kill-count")?.value||2)));
 if(sample.length<5){out.textContent="至少需要5期真实历史数据；当前"+sample.length+"期。";return}
 const names=["百位","十位","个位"];
 const sections=names.map((name,k)=>{
  const arr=sample.map(x=>digits(x.num)[k]),recent=arr.slice(0,Math.min(30,arr.length));
  const allFreq=counts(arr),recentFreq=counts(recent);
  const ranked=Array.from({length:10},(_,d)=>({d,all:allFreq[d],recent:recentFreq[d],last:arr.indexOf(d)}))
   .map(x=>({...x,score:.65*x.all/sample.length+.35*x.recent/recent.length}))
   .sort((a,b)=>a.score-b.score||b.last-a.last||a.d-b.d);
  const removed=ranked.slice(0,killed),keep=ranked.slice(killed).sort((a,b)=>b.score-a.score);
  return "<div class='ai-group'><h4>"+name+"排除观察："+removed.map(x=>x.d).join("、")+"</h4><p class='hint'>候选依据：近"+sample.length+"期出现 "+removed.map(x=>x.d+"("+x.all+"次)").join("、")+"；近30期："+removed.map(x=>x.d+"("+x.recent+"次)").join("、")+"</p><div class='result-chips'>"+keep.map(x=>"<span>"+x.d+"</span>").join("")+"</div></div>";
 });
 const remaining=Math.pow(10-killed,3),removedCount=1000-remaining;
 out.innerHTML="<p>样本：近"+sample.length+"期｜最新一期："+draws[0].issue+" "+draws[0].num+"｜每个位置排除 "+killed+" 个数字。</p>"+sections.join("")+"<div class='metric-row'><div class='metric'><b>"+removedCount+"</b><small>理论排除直选组合</small></div><div class='metric'><b>"+remaining+"</b><small>剩余直选组合</small></div></div><p class='hint'>算法按位置历史频次（65%）与近30期频次（35%）排序，低分数字列为排除观察。每个位置排除"+killed+"码会留下"+remaining+"组直选组合。所有直选号码理论上仍等可能；杀号存在误杀风险，不能视为提高中奖率。</p>";
}


function runAiKillBacktest(){
 const out=$("ai-kill-backtest-result");if(!out)return;
 const data=selectedSample(),killed=Math.max(1,Math.min(3,Number($("kill-count")?.value||2)));
 const windowSize=100,minTrain=30;
 let trials=0,totalHits=0,positionHits=[0,0,0],positionTrials=[0,0,0];
 for(let i=0;i+minTrain<data.length;i++){
  const train=data.slice(i+1,i+1+windowSize);
  if(train.length<minTrain)continue;
  const recent=train.slice(0,Math.min(30,train.length));
  for(let k=0;k<3;k++){
   const arr=train.map(x=>digits(x.num)[k]),recentArr=recent.map(x=>digits(x.num)[k]);
   const allFreq=counts(arr),recentFreq=counts(recentArr);
   const ranked=Array.from({length:10},(_,d)=>({d,score:.65*allFreq[d]/train.length+.35*recentFreq[d]/recentArr.length}))
    .sort((a,b)=>a.score-b.score||a.d-b.d);
   const removed=new Set(ranked.slice(0,killed).map(x=>x.d));
   const actual=digits(data[i].num)[k];
   positionTrials[k]++;trials++;
   if(removed.has(actual)){positionHits[k]++;totalHits++}
  }
 }
 if(!trials){out.textContent="可用历史期数不足。至少需要"+(minTrain+1)+"期，建议选择100期以上样本。";return}
 const names=["百位","十位","个位"];
 const rows=names.map((n,k)=>"<p>"+n+"：排除命中 "+positionHits[k]+"/"+positionTrials[k]+"（"+(100*positionHits[k]/positionTrials[k]).toFixed(1)+"%）</p>").join("");
 const rate=100*totalHits/trials,expected=10*killed;
 out.innerHTML="<p>严格时间顺序回测｜训练窗口最多"+windowSize+"期｜每位置杀号"+killed+"码｜有效位置测试"+trials+"次。</p>"+rows+"<div class='metric-row'><div class='metric'><b>"+rate.toFixed(1)+"%</b><small>历史排除命中率</small></div><div class='metric'><b>"+expected+"%</b><small>随机排除参考值</small></div></div><p class='hint'>命中率表示实际开奖号码落入被排除数字的比例；数值越高，历史上误杀越多。随机排除k码的理论参考值为"+expected+"%。该回测只反映这段历史，不保证未来表现，也不能证明号码可预测。</p>";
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
if($("run-ai-kill"))$("run-ai-kill").onclick=renderAiKill;
if($("run-ai-kill-backtest"))$("run-ai-kill-backtest").onclick=runAiKillBacktest;
["sample-size","sum-min","sum-max","span-min","span-max"].forEach(id=>{if($(id))$(id).onchange=()=>{renderOmissions();renderAiKill();if($("danma")?.value)generateDan()}});
renderOmissions();renderAiKill();

async function refreshOfficial(){
 const status=$("sync-status"),button=$("refresh");
 if(button)button.disabled=true;
 if(status)status.textContent="正在读取联网历史数据…";
 try{
  const rawBase="https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/";
  const fetchCandidate=async url=>{
   const response=await fetch(url+(url.includes("?")?"&":"?")+"ts="+Date.now(),{cache:"no-store"});
   if(!response.ok)throw new Error("HTTP "+response.status+"："+url);
   const payload=await response.json();
   if(!payload||!Array.isArray(payload.draws)||payload.draws.length<100)throw new Error("数据结构或期数不足："+url);
   const rows=payload.draws;
   for(const row of rows){
    if(!/^\\d{7,8}$/.test(String(row.issue??""))||!/^\\d{3}$/.test(String(row.num??"")))throw new Error("数据格式异常："+url);
   }
   rows.sort((x,y)=>String(y.issue).localeCompare(String(x.issue)));
   return {payload,latest:rows[0],url};
  };
  const fetchApiCandidate=async()=>{
   const url="https://api.github.com/repos/Zijie0216/FC3D-Web/contents/draws.json?ref=main&ts="+Date.now();
   const response=await fetch(url,{cache:"no-store",headers:{Accept:"application/vnd.github+json"}});
   if(!response.ok)throw new Error("GitHub API HTTP "+response.status);
   const file=await response.json();
   if(!file.content||file.encoding!=="base64")throw new Error("GitHub API未返回可解析文件");
   const binary=atob(file.content.replace(/\\s/g,""));
   const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
   const payload=JSON.parse(new TextDecoder("utf-8").decode(bytes));
   if(!payload||!Array.isArray(payload.draws)||payload.draws.length<100)throw new Error("GitHub API数据结构或期数不足");
   for(const row of payload.draws){
    if(!/^\\d{7,8}$/.test(String(row.issue??""))||!/^\\d{3}$/.test(String(row.num??"")))throw new Error("GitHub API数据格式异常");
   }
   payload.draws.sort((x,y)=>String(y.issue).localeCompare(String(x.issue)));
   return {payload,latest:payload.draws[0],url};
  };
  const candidates=await Promise.allSettled([
   fetchCandidate("./draws.json"),
   fetchCandidate(rawBase+"draws.json"),
   fetchApiCandidate()
  ]);
  const available=candidates.filter(x=>x.status==="fulfilled").map(x=>x.value);
  if(!available.length){
   const errors=candidates.map(x=>x.status==="rejected"?(x.reason?.message||"请求失败"):"").filter(Boolean);
   throw new Error("所有在线数据源读取失败："+errors.join("；"));
  }
  available.sort((x,y)=>{
   const issueCmp=String(y.latest.issue).localeCompare(String(x.latest.issue));
   if(issueCmp)return issueCmp;
   return String(y.payload.updatedAt||"").localeCompare(String(x.payload.updatedAt||""));
  });
  const {payload}=available[0];
  const valid=[],seen=new Set();
  for(const row of payload.draws){
   const issue=String(row.issue??""),num=String(row.num??""),date=String(row.date??"");
   if(!/^\d{7,8}$/.test(issue)||!/^\d{3}$/.test(num)||(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)))throw new Error("数据格式异常，期号："+issue);
   if(seen.has(issue))throw new Error("数据存在重复期号："+issue);
   seen.add(issue);valid.push({issue,num,date,source:"synced"});
  }
  valid.sort((a,b)=>b.issue.localeCompare(a.issue));
  if(valid.length<100)throw new Error("有效数据不足100期");
  if(!valid[0]||!valid[0].issue)throw new Error("最新一期数据缺失");
  draws=valid;save();
  if(typeof renderDailyPicks==="function")renderDailyPicks();
  let statusText="同步成功："+(payload.source||"历史数据镜像")+"｜"+draws.length+"期｜最新 "+draws[0].issue+" "+draws[0].num;
  if(draws[0].date)statusText+="｜开奖日期 "+draws[0].date;
  if(payload.updatedAt)statusText+="｜数据生成时间 "+String(payload.updatedAt);
  try{
   let sr;try{sr=await fetch("./sync-status.json?ts="+Date.now(),{cache:"no-store"});if(!sr.ok)throw new Error("同域状态请求失败")}catch(statusLocalError){sr=await fetch("https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/sync-status.json?ts="+Date.now(),{cache:"no-store"})}
   if(sr.ok){
    const syncInfo=await sr.json();
    if(syncInfo.status && syncInfo.status!=="ok"){const labels={waiting_for_confirmation:"发现更新候选号码，等待多源核验",waiting_for_today_draw:"已过开奖发布时间，但数据源仍未提供今日新期开奖"};statusText="同步未完成："+(labels[syncInfo.status]||syncInfo.status)+"｜当前已核验数据 "+draws[0].issue+" "+draws[0].num;}
    if(syncInfo.checkedAt)statusText+="｜最近检查 "+String(syncInfo.checkedAt);
    if(syncInfo.nextCheckAt)statusText+="｜下次计划检查 "+String(syncInfo.nextCheckAt);
    if(syncInfo.schedule)statusText+="｜"+String(syncInfo.schedule);
   }
  }catch(statusError){statusText+="｜检查时间暂不可用"}
  if(status)status.textContent=statusText;
 }catch(error){
  const reason=error&&error.message?error.message:String(error);
  if(status)status.textContent="同步失败："+reason+"；本机保留 "+draws.length+" 期缓存。请稍后重试。";
 }finally{if(button)button.disabled=false}
}
if($("refresh"))$("refresh").onclick=refreshOfficial;
refreshOfficial();

// Refresh published draw data every minute while the page is open.
// The upstream GitHub Actions sync publishes at least every five minutes;
// this browser poll picks up each published update without a manual reload.
let lastBrowserSync=0;
async function refreshIfDue(){
 const button=$("refresh");
 if(button?.disabled)return;
 const now=Date.now();
 if(now-lastBrowserSync<55*1000)return;
 lastBrowserSync=now;
 await refreshOfficial();
}
setInterval(refreshIfDue,60*1000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshIfDue()});

if("serviceWorker" in navigator && location.protocol==="https:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(e=>console.warn("离线缓存注册失败",e)));}

// Recalculate the ten direct-pick recommendations every minute, even when history has not changed.
setInterval(()=>{if(typeof renderDailyPicks==="function")renderDailyPicks()},60*1000);

const KEY="fc3d_draws_v1";let draws=[];try{const cached=JSON.parse(localStorage.getItem(KEY)||"[]");if(Array.isArray(cached))draws=cached.filter(x=>x&&/^\d{7,8}$/.test(String(x.issue))&&/^\d{3}$/.test(String(x.num))).map(x=>({...x,issue:String(x.issue),num:String(x.num)}));}catch(e){console.warn("本机缓存无法解析，等待联网数据恢复",e)}const $=id=>document.getElementById(id);function save(){try{localStorage.setItem(KEY,JSON.stringify(draws))}catch(e){console.warn('本机缓存不可写',e)}for(const fn of [render,typeof renderOmissions==="function"?renderOmissions:null,typeof renderAiKill==="function"?renderAiKill:null,typeof renderAdvanced==="function"?renderAdvanced:null,typeof renderTrendCharts==="function"?renderTrendCharts:null]){if(fn)try{fn()}catch(e){console.error("开奖更新模块异常",fn.name,e)}}window.dispatchEvent(new Event("fc3d:data-updated"))}function digits(n){return String(n).padStart(3,"0").split("").map(Number)}function counts(a){return Array.from({length:10},(_,d)=>a.filter(x=>x===d).length)}function bars(el,arr){const max=Math.max(1,...arr);el.innerHTML=arr.map((v,i)=>'<div class="barrow"><span>'+i+'</span><div class="bar"><i style="width:'+(v/max*100)+'%"></i></div><strong>'+v+'</strong></div>').join("")}function render(){draws.sort((a,b)=>b.issue.localeCompare(a.issue));$("count").innerHTML=draws.length+' <em>期</em>';$("latest").textContent=draws[0]?'最近一期：'+draws[0].issue+' · '+draws[0].num:'尚未录入开奖数据';const recent=draws.slice(0,30);$("draws").className="draws"+(draws.length?"":" empty");$("draws").innerHTML=draws.slice(0,12).map(x=>'<div class="draw"><small>'+x.issue+'</small><b>'+x.num+'</b></div>').join("")||"暂无数据，请联网更新。";const all=recent.flatMap(x=>digits(x.num));const c=counts(all);if(recent.length){const hot=c.map((v,i)=>({i,v})).sort((a,b)=>b.v-a.v).slice(0,3).map(x=>x.i);const latest=digits(recent[0].num);$("insights").innerHTML='<p>近'+recent.length+'期整体出现较多的数字：<b>'+hot.join("、")+'</b>。</p><p>最近一期和值：<b>'+latest.reduce((a,b)=>a+b,0)+'</b>；跨度：<b>'+ (Math.max(...latest)-Math.min(...latest))+'</b>。</p><p>当前统计样本仅'+recent.length+'期，样本较小时波动较大。</p>'}else $("insights").textContent="录入数据后生成统计摘要。";if(typeof renderDailyPicks==="function"){try{renderDailyPicks()}catch(e){const m=$("daily-meta");if(m)m.textContent="推荐计算失败："+e.message}}if(typeof renderSmartDan==="function"){try{renderSmartDan()}catch(e){console.warn("智能胆码计算失败",e)}}} $("clear").onclick=()=>{if(confirm("确定清空本机保存的全部数据？")){draws=[];if(typeof clearExtraCache==="function")clearExtraCache();save()}};$("export").onclick=()=>{const csv="期号,开奖号码\n"+draws.map(x=>x.issue+","+x.num).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv"}));a.download="福彩3D历史数据.csv";a.click();URL.revokeObjectURL(a.href)};render();
// Single source of truth for rendered picks and chronological backtests.
function rankDailyPicks(rows){
 if(rows.length<10)return {picks:[],positionPicks:[]};
 const sample=rows.slice(0,100),w10=sample.slice(0,10),w30=sample.slice(0,30);
 const freq=(r,k)=>counts(r.map(x=>digits(x.num)[k]));
 const pos100=[0,1,2].map(k=>freq(sample,k)),pos30=[0,1,2].map(k=>freq(w30,k)),pos10=[0,1,2].map(k=>freq(w10,k));
 const overall100=counts(sample.flatMap(x=>digits(x.num))),overall30=counts(w30.flatMap(x=>digits(x.num)));
 const rate=(arr,d)=>arr[d]/Math.max(1,arr.reduce((a,b)=>a+b,0));
 const digitScore=(k,d)=>.5*rate(pos10[k],d)+.3*rate(pos30[k],d)+.2*rate(pos100[k],d);
 const positionPicks=[0,1,2].map(k=>Array.from({length:10},(_,d)=>({d,score:digitScore(k,d)})).sort((a,b)=>b.score-a.score||a.d-b.d).slice(0,3));
 const ranked=[];
 for(let n=0;n<1000;n++){
  const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
  const position=d.reduce((v,x,k)=>v+digitScore(k,x),0)/3;
  const overall=d.reduce((v,x)=>v+(.65*rate(overall30,x)+.35*rate(overall100,x)),0)/3;
  ranked.push({s,score:position*.8+overall*.2,sum:d.reduce((a,b)=>a+b,0),span:Math.max(...d)-Math.min(...d)});
 }
 ranked.sort((a,b)=>Math.round(b.score*1e12)-Math.round(a.score*1e12)||a.s.localeCompare(b.s));
 return {picks:ranked,positionPicks};
}
function renderLatestHome(){
 const root=$("home-balls"),date=$("home-date");if(!root)return;const latest=draws[0];
 root.replaceChildren();for(const digit of (latest?.num||"---")){const span=document.createElement("span");span.textContent=digit;root.append(span)}
 if(date)date.textContent=latest?.date?"开奖日期："+latest.date:"等待官方核验";
}
function renderDailyPicks(){
 if(typeof renderLatestHome==="function")renderLatestHome();
 const meta=$("daily-meta"),out=$("daily-result"),dateEl=$("daily-date"),posOut=$("daily-position-result"),total=$("daily-total-probability");
 if(!meta||!out)return;
 if(dateEl)dateEl.textContent="每分钟检查开奖 · 北京时间 "+new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date());
 if($("daily-copy-panel"))$("daily-copy-panel").innerHTML="";
 if(draws.length<10){meta.textContent="至少需要10期真实历史数据；当前"+draws.length+"期。";out.innerHTML="";if(posOut)posOut.innerHTML="";if(total)total.textContent="暂无参考号码";return}
 const names=["百位","十位","个位"],{picks:all,positionPicks}=rankDailyPicks(draws),picks=all.slice(0,10);
 if(posOut)posOut.innerHTML=positionPicks.map((arr,k)=>"<div class='position-pick'><b>"+names[k]+"参考</b><div class='position-digits'>"+arr.map(x=>"<span>"+x.d+"</span>").join("")+"</div><small>近10期50% · 近30期30% · 近100期20%</small></div>").join("");
 meta.textContent="样本"+Math.min(100,draws.length)+"期｜最新正式开奖 "+draws[0].issue+" "+draws[0].num+"｜10组历史统计候选";
 out.innerHTML=picks.map((x,i)=>"<div class='dan-card'><small>参考 "+(i+1)+"</small><b>"+x.s+"</b><span>和值 "+x.sum+" · 跨度 "+x.span+"</span><small>单组理论概率 0.1%</small></div>").join("");
 if($("daily-copy-panel"))$("daily-copy-panel").innerHTML=directFormat.panel(picks.map(x=>x.s));
 if(total)total.textContent=picks.length+"组不同直选号码合计理论概率："+(picks.length/10).toFixed(1)+"%（仅理论覆盖率）";
}
function selectedSample(){const n=Number($("sample-size")?.value||100);return draws.slice(0,Math.min(n,1000))}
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

function rankKillDigits(sample,k){
 const arr=sample.map(x=>digits(x.num)[k]),recent=arr.slice(0,30),allFreq=counts(arr),recentFreq=counts(recent);
 return Array.from({length:10},(_,d)=>({d,all:allFreq[d],recent:recentFreq[d],last:arr.indexOf(d)<0?arr.length:arr.indexOf(d)}))
 .map(x=>({...x,score:.65*x.all/sample.length+.35*x.recent/recent.length}))
 .sort((a,b)=>a.score-b.score||b.last-a.last||a.d-b.d);
}
function renderAiKill(){
 const out=$("ai-kill-result");if(!out)return;
 const sample=selectedSample(),killed=5;
 if(sample.length<5){out.textContent="至少需要5期真实历史数据；当前"+sample.length+"期。";return}
 const names=["百位","十位","个位"];
 const sections=names.map((name,k)=>{
  const ranked=rankKillDigits(sample,k);
  const removed=ranked.slice(0,killed),keep=ranked.slice(killed).sort((a,b)=>b.score-a.score);
  return "<div class='ai-group'><h4>"+name+"排除观察："+removed.map(x=>x.d).join("、")+"</h4><p class='hint'>候选依据：近"+sample.length+"期出现 "+removed.map(x=>x.d+"("+x.all+"次)").join("、")+"；近30期："+removed.map(x=>x.d+"("+x.recent+"次)").join("、")+"</p><div class='result-chips'>"+keep.map(x=>"<span>"+x.d+"</span>").join("")+"</div></div>";
 });
 const remaining=Math.pow(10-killed,3),removedCount=1000-remaining;
 out.innerHTML="<p>样本：近"+sample.length+"期｜最新一期："+draws[0].issue+" "+draws[0].num+"｜每个位置排除 "+killed+" 个数字。</p>"+sections.join("")+"<div class='metric-row'><div class='metric'><b>"+removedCount+"</b><small>理论排除直选组合</small></div><div class='metric'><b>"+remaining+"</b><small>剩余直选组合</small></div></div><p class='hint'>算法按位置历史频次（65%）与近30期频次（35%）排序，低分数字列为排除观察。每个位置排除"+killed+"码会留下"+remaining+"组直选组合。所有直选号码理论上仍等可能；杀号存在误杀风险，不能视为提高中奖率。</p>";
}


function runAiKillBacktest(){
 const out=$("ai-kill-backtest-result");if(!out)return;
 const data=draws,killed=5,windowSize=Number($("sample-size")?.value||100),minTrain=30;
 let trials=0,totalHits=0,positionHits=[0,0,0],positionTrials=[0,0,0],allKept=0,periods=0;
 for(let i=0;i+minTrain<data.length&&i<200;i++){
  const train=data.slice(i+1,i+1+windowSize);
  if(train.length<minTrain)continue;
  let survived=true;
  for(let k=0;k<3;k++){
   const removed=new Set(rankKillDigits(train,k).slice(0,killed).map(x=>x.d));
   const actual=digits(data[i].num)[k];positionTrials[k]++;trials++;
   if(removed.has(actual)){positionHits[k]++;totalHits++;survived=false}
  }
  periods++;if(survived)allKept++;
 }
 if(!trials){out.textContent="可用历史期数不足。至少需要"+(minTrain+1)+"期，建议选择100期以上样本。";return}
 const names=["百位","十位","个位"];
 const rows=names.map((n,k)=>"<p>"+n+"：误杀 "+positionHits[k]+"/"+positionTrials[k]+"（"+(100*positionHits[k]/positionTrials[k]).toFixed(1)+"%）</p>").join("");
 const rate=100*totalHits/trials,expected=10*killed;out.dataset.historyKey=syncFreshness.historyKey(draws);
 out.innerHTML="<p>严格时间顺序回测｜数据截至 "+data[0].issue+" 期｜训练窗口最多"+windowSize+"期｜每位置杀号"+killed+"码｜有效位置测试"+trials+"次。</p>"+rows+"<div class='metric-row'><div class='metric'><b>"+rate.toFixed(1)+"%</b><small>历史误杀率</small></div><div class='metric'><b>"+expected+"%</b><small>随机误杀参考值</small></div></div><p class='hint'>三位同时保留："+allKept+"/"+periods+"（"+(100*allKept/periods).toFixed(1)+"%）；随机保留5码/位理论基准12.5%。误杀率越高，错误排除越多。随机排除k码的理论参考值为"+expected+"%。该回测只反映这段历史，不保证未来表现，也不能证明号码可预测。</p>";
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
 const top=scored.slice(0,10);
 $("dan-result").dataset.historyKey=syncFreshness.historyKey(draws);$("dan-result").dataset.lastInput=raw;
 $("dan-result").innerHTML='<div class="dan-meta">胆码：<b>'+dan.join("、")+'</b>　样本：近'+sample.length+'期 · 截至 '+draws[0].issue+'期　筛选后：'+scored.length+'组　和值：'+sumMin+'–'+sumMax+'　跨度：'+spanMin+'–'+spanMax+'</div>'+(top.length?'<div class="dan-grid direct-five-grid">'+top.map((x,i)=>'<div class="dan-card"><small>第'+(i+1)+'位</small><b>'+x.s+'</b><span>和值 '+x.sum+' · 跨度 '+x.span+'</span></div>').join("")+'</div>'+directFormat.panel(top.map(x=>x.s)):"<p>当前筛选条件下没有符合的直选组合，请放宽范围。</p>")+'<p class="hint">排序依据：百十个位历史频次70% + 整体数字频次30%。这是历史统计排序，不是中奖概率预测。</p>';
 
}

if($("generate"))$("generate").onclick=generateDan;
function refreshPreviouslyRunViews(){
 const view=location.hash.slice(1),key=syncFreshness.historyKey(draws);if(!key)return;
 const rerun=(id,fn)=>{const e=$(id);if(e?.dataset.historyKey&&e.dataset.historyKey!==key&&typeof fn==="function")try{Promise.resolve(fn()).catch(err=>{e.textContent="重新计算失败："+err.message})}catch(err){e.textContent="重新计算失败："+err.message}};
 if(view==="dan"){
  const out=$("dan-result"),current=$("danma")?.value.trim();
  if(out?.dataset.lastInput===current&&/^[0-9]{1,3}$/.test(current))rerun("dan-result",generateDan);
  else if(out?.dataset.historyKey&&out.dataset.historyKey!==key){out.textContent="开奖数据已更新，请按当前输入重新生成。";delete out.dataset.historyKey}
 }
 if(view==="kill")rerun("ai-kill-backtest-result",runAiKillBacktest);
 if(view==="backtest")rerun("backtest-results",typeof runBacktest==="function"?runBacktest:null);
 if(view==="gold")rerun("smart-dan-backtest-results",window.runSmartDanBacktest);
}
window.addEventListener("fc3d:data-updated",refreshPreviouslyRunViews);
window.addEventListener("hashchange",refreshPreviouslyRunViews);
if($("run-ai-kill"))$("run-ai-kill").onclick=renderAiKill;
if($("run-ai-kill-backtest"))$("run-ai-kill-backtest").onclick=runAiKillBacktest;
["sample-size","sum-min","sum-max","span-min","span-max"].forEach(id=>{if($(id))$(id).onchange=()=>{renderOmissions();renderAiKill();if($("danma")?.value)generateDan()}});
renderOmissions();renderAiKill();

async function timedFetch(url,opts={},ms=12000){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),ms);
 try{return await fetch(url,{...opts,signal:controller.signal})}finally{clearTimeout(timer)}
}
function validatePayload(payload,url){
 if(!payload||!Array.isArray(payload.draws)||payload.draws.length<100)throw Error("数据不足100期："+url);
 const seen=new Set(),valid=payload.draws.map(row=>{
  const issue=String(row.issue??""),num=String(row.num??""),date=String(row.date??"");
  if(!/^20\d{5}$/.test(issue)||!/^\d{3}$/.test(num)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||seen.has(issue))throw Error("数据格式/重复期号异常："+issue);
  seen.add(issue);return {issue,num,date,source:"synced"};
 }).sort((x,y)=>y.issue.localeCompare(x.issue));
 if(valid.some((r,i)=>i>0&&r.issue.slice(0,4)===valid[i-1].issue.slice(0,4)&&+valid[i-1].issue-+r.issue!==1))throw Error("历史数据期号有缺口："+url);
 return {payload,valid,latest:valid[0],url};
}
async function refreshOfficial(){
 const status=$("sync-status"),button=$("refresh");
 if(button)button.disabled=true;
 if(status)status.textContent="正在读取联网历史数据…";
 try{
  const rawBase="https://raw.githubusercontent.com/Zijie0216/FC3D-Web/main/";
  const urls=["./draws.json",rawBase+"draws.json"];
  const read=async url=>{
   const response=await timedFetch(url+"?ts="+Date.now(),{cache:"no-store"});
   if(!response.ok)throw Error("HTTP "+response.status+"："+url);
   return validatePayload(await response.json(),url);
  };
  let candidates=await Promise.allSettled(urls.map(read));
  let available=candidates.filter(x=>x.status==="fulfilled").map(x=>x.value);
  if(!available.length){
   const u="https://api.github.com/repos/Zijie0216/FC3D-Web/contents/draws.json?ref=main&ts="+Date.now();
   const res=await timedFetch(u,{cache:"no-store",headers:{Accept:"application/vnd.github+json"}});
   if(!res.ok)throw Error("GitHub API HTTP "+res.status);
   const f=await res.json();
   available=[validatePayload(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\s/g,"")),c=>c.charCodeAt(0)))),u)];
  }
  available.sort((x,y)=>y.latest.issue.localeCompare(x.latest.issue)||String(y.payload.updatedAt||"").localeCompare(String(x.payload.updatedAt||"")));
  const {payload,valid}=available[0];
  if(draws[0]?.issue>valid[0].issue)throw Error("在线镜像旧于本机已核验数据，保留本机记录");
  if(JSON.stringify(draws)!==JSON.stringify(valid)){draws=valid;save()}
  let statusText="同步成功："+draws.length+"期｜最新 "+draws[0].issue+" "+draws[0].num+"｜开奖日期 "+draws[0].date;
  if(payload.updatedAt)statusText+="｜数据生成："+payload.updatedAt;
  statusText+=payload.officialSourceStatus==="ok"?"｜中国福彩网官方接口已参与":"｜中国福彩网官方接口未参与";if(payload.shanghaiSourceStatus==="ok")statusText+="｜上海福彩官方档案已参与";else statusText+="｜上海福彩官方档案暂不可用";
  try{
   const statusUrls=["./sync-status.json",rawBase+"sync-status.json"];
   const statuses=await Promise.allSettled(statusUrls.map(async u=>{const r=await timedFetch(u+"?ts="+Date.now(),{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);return await r.json()}));
   const info=statuses.filter(r=>r.status==="fulfilled"&&r.value?.checkedAt).map(r=>r.value).sort((a,b)=>String(b.latestConfirmedIssue||b.latestIssue||"").localeCompare(String(a.latestConfirmedIssue||a.latestIssue||""))||String(b.checkedAt).localeCompare(String(a.checkedAt)))[0];
   if(info&&String(info.latestConfirmedIssue||info.latestIssue||"")>=draws[0].issue){
    if(info.status&&info.status!=="ok")statusText="同步未完成："+({waiting_for_confirmation:"新期开奖等待多源核验",waiting_for_today_draw:"已过开奖时间，等待新数据",sources_unavailable:"数据源暂不可用，保留核验数据"}[info.status]||info.status)+"｜当前已核验 "+draws[0].issue+" "+draws[0].num;
    if(info.checkedAt)statusText+="｜最近实际检查 "+info.checkedAt;
    if(info.nextCheckAt)statusText+="｜预计下次检查 "+info.nextCheckAt;
    if(info.schedule)statusText+="｜"+info.schedule;
   }else if(!info)statusText+="｜检查状态暂不可用";else statusText+="｜状态文件滞后，采用较新的已核验开奖";

  }catch{statusText+="｜检查状态暂不可用"}
  const china=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const hhmm=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date());
  if(hhmm>="21:35"&&draws[0].date<china)statusText+="｜今日开奖尚未确认";
  if(status)status.textContent=statusText;
 }catch(error){
  if(status)status.textContent="同步失败："+(error?.message||String(error))+"；本机保留 "+draws.length+" 期缓存，稍后自动重试。";
 }finally{if(typeof refreshExtraData==="function")try{await refreshExtraData()}catch(e){console.error("辅助数据同步失败",e)}if(button)button.disabled=false}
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
window.addEventListener("pageshow",()=>refreshIfDue());
window.addEventListener("focus",()=>refreshIfDue());
window.addEventListener("online",()=>{lastBrowserSync=0;refreshIfDue()});

if("serviceWorker" in navigator && location.protocol==="https:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(e=>console.warn("离线缓存注册失败",e)));}

// Refresh the visible timestamp only; no new result means no recomputation.
setInterval(()=>{const el=$("daily-date");if(el)el.textContent="每分钟检查开奖 · 北京时间 "+new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(new Date())},60*1000);

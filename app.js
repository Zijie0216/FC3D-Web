const KEY="fc3d_draws_v1";let draws=JSON.parse(localStorage.getItem(KEY)||"[]");const $=id=>document.getElementById(id);function save(){localStorage.setItem(KEY,JSON.stringify(draws));render();if(typeof renderOmissions==="function")renderOmissions()}function digits(n){return String(n).padStart(3,"0").split("").map(Number)}function counts(a){return Array.from({length:10},(_,d)=>a.filter(x=>x===d).length)}function bars(el,arr){const max=Math.max(1,...arr);el.innerHTML=arr.map((v,i)=>'<div class="barrow"><span>'+i+'</span><div class="bar"><i style="width:'+(v/max*100)+'%"></i></div><strong>'+v+'</strong></div>').join("")}function render(){draws.sort((a,b)=>b.issue.localeCompare(a.issue));$("count").innerHTML=draws.length+' <em>期</em>';$("latest").textContent=draws[0]?'最近一期：'+draws[0].issue+' · '+draws[0].num:'尚未录入开奖数据';const recent=draws.slice(0,30);$("draws").className="draws"+(draws.length?"":" empty");$("draws").innerHTML=draws.slice(0,12).map(x=>'<div class="draw"><small>'+x.issue+'</small><b>'+x.num+'</b></div>').join("")||"暂无数据，请联网更新或手动录入真实开奖数据。";const all=recent.flatMap(x=>digits(x.num));const c=counts(all);$("freq").innerHTML=c.map((v,i)=>'<div class="digit"><b>'+i+'</b><small>'+v+'次</small></div>').join("");const pos=[0,1,2].map(k=>counts(recent.map(x=>digits(x.num)[k])));$("positions").innerHTML=pos.map((a,i)=>'<div class="hint">'+["百位","十位","个位"][i]+'</div><div class="freq">'+a.map((v,d)=>'<div class="digit"><b>'+d+'</b><small>'+v+'</small></div>').join("")+'</div>').join("");const sums=Array(28).fill(0),spans=Array(10).fill(0);recent.forEach(x=>{const d=digits(x.num);sums[d[0]+d[1]+d[2]]++;spans[Math.max(...d)-Math.min(...d)]++});$("sum").innerHTML=sums.map((v,i)=>v?'<div class="stat"><span>'+i+'</span><b>'+v+'期</b></div>':"").join("")||"暂无";$("span").innerHTML=spans.map((v,i)=>v?'<div class="stat"><span>'+i+'</span><b>'+v+'期</b></div>':"").join("")||"暂无";if(recent.length){const hot=c.map((v,i)=>({i,v})).sort((a,b)=>b.v-a.v).slice(0,3).map(x=>x.i);const latest=digits(recent[0].num);$("insights").innerHTML='<p>近'+recent.length+'期整体出现较多的数字：<b>'+hot.join("、")+'</b>。</p><p>最近一期和值：<b>'+latest.reduce((a,b)=>a+b,0)+'</b>；跨度：<b>'+ (Math.max(...latest)-Math.min(...latest))+'</b>。</p><p>当前统计样本仅'+recent.length+'期，样本较小时波动较大。</p>'}else $("insights").textContent="录入数据后生成统计摘要。"}$("add").onclick=()=>{const issue=$("issue").value.trim(),num=$("number").value.trim();if(!/^\d{3,8}$/.test(issue)||!/^[0-9]{3}$/.test(num)){alert("请填写正确期号和三位号码（例如 2026336、058）");return}draws=draws.filter(x=>x.issue!==issue);draws.push({issue,num});$("issue").value="";$("number").value="";save()};$("clear").onclick=()=>{if(confirm("确定清空本机保存的全部数据？")){draws=[];save()}};$("export").onclick=()=>{const csv="期号,开奖号码\n"+draws.map(x=>x.issue+","+x.num).join("\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv"}));a.download="福彩3D历史数据.csv";a.click();URL.revokeObjectURL(a.href)};$("file").onchange=async e=>{const t=await e.target.files[0]?.text();if(!t)return;t.split(/\r?\n/).slice(1).forEach(line=>{const [issue,num]=line.split(/[,，]/).map(x=>x?.trim());if(/^\d{3,8}$/.test(issue||"")&&/^\d{3}$/.test(num||"")){draws=draws.filter(x=>x.issue!==issue);draws.push({issue,num})}});save();e.target.value=""};$("demo").onclick=()=>{const sample=[["2026336","258"],["2026335","955"],["2026334","137"],["2026333","604"],["2026332","821"],["2026331","390"],["2026330","472"],["2026329","116"],["2026328","783"],["2026327","049"]];draws=sample.map(([issue,num])=>({issue,num}));save()};render();
function selectedSample(){const n=Number($("sample-size")?.value||100);return draws.slice(0,Math.min(n,100))}
function renderOmissions(){
 const el=$("omissions");if(!el)return;
 const sample=selectedSample();
 if(!sample.length){el.textContent="暂无开奖数据";return}
 const pos=["百位","十位","个位"].map((name,k)=>{
  const arr=sample.map(x=>digits(x.num)[k]);
  const rows=Array.from({length:10},(_,d)=>{const at=arr.indexOf(d);return {d,miss:at<0?sample.length:at}});
  return "<h3>"+name+"遗漏（近"+sample.length+"期）</h3><div class='freq'>"+rows.map(x=>"<div class='digit'><b>"+x.d+"</b><small>"+(x.miss===sample.length?"未出现":x.miss+"期")+"</small></div>").join("")+"</div>";
 }).join("");
 el.innerHTML=pos.join("");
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
}

if($("generate"))$("generate").onclick=generateDan;
["sample-size","sum-min","sum-max","span-min","span-max"].forEach(id=>{if($(id))$(id).onchange=()=>{renderOmissions();if($("danma")?.value)generateDan()}});
renderOmissions();

async function refreshOfficial(){
 const status=$("sync-status"),button=$("refresh");
 if(button)button.disabled=true;
 if(status)status.textContent="正在获取官方开奖数据…";
 try{
  const response=await fetch("./draws.json?t="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw new Error("数据文件暂不可用（HTTP "+response.status+"）");
  const payload=await response.json();
  if(!Array.isArray(payload.draws)||payload.draws.length<20)throw new Error("官方数据条数不足，未覆盖本机数据");
  const byIssue=new Map(draws.map(x=>[x.issue,x]));
  payload.draws.forEach(x=>{if(/^\d{7,8}$/.test(x.issue)&&/^\d{3}$/.test(x.num))byIssue.set(x.issue,{issue:x.issue,num:x.num,source:"official"})});
  draws=[...byIssue.values()].sort((a,b)=>b.issue.localeCompare(a.issue));
  save();
  if(status)status.textContent="数据来源："+payload.source+" · 共同步"+payload.draws.length+"期 · 更新时间："+new Date(payload.updatedAt).toLocaleString()+" · "+(draws[0]?"最新："+draws[0].issue+"期 "+draws[0].num:"");
 }catch(error){if(status)status.textContent="联网同步失败："+error.message+"。保留本机数据，可稍后重试。"}
 finally{if(button)button.disabled=false}
}
if($("refresh"))$("refresh").onclick=refreshOfficial;
refreshOfficial();

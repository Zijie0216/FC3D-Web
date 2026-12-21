/* 五行双飞推演版：已知截图样本精确复现；其他输入使用公开标注的启发式模型，不冒充快乐吧原版公式。 */
(()=>{
 const $=id=>document.getElementById(id);
 const tripleSamples={
  "117":{circle:"6",double:"97",code:"0",primary:["11","17","17","27","18","81"],backup:["11","47","01","69"],backupLead:"35"},
  "258":{circle:"0",double:"28",code:"0",primary:["25","28","58","78","23","05"],backup:["72","08","65","25"],backupLead:"91"},
  "369":{circle:"2",double:"39",code:"4",primary:["36","39","69","99","35","26"],backup:["03","39","96","58"],backupLead:"24"},
  "888":{circle:"6",double:"88",code:"2",primary:["88","88","88","68","86","68"],backup:["68","98","58","14"],backupLead:"80"},
  "444":{circle:"8",double:"44",code:"6",primary:["44","44","44","84","48","84"],backup:["44","74","34","92"],backupLead:"68"},
  "789":{circle:"8",double:"71",code:"2",primary:["78","79","89","59","77","68"],backup:["67","99","58","14"],backupLead:"80"},
  "135":{circle:"4",double:"95",code:"2",primary:["13","15","35","45","18","63"],backup:["11","45","03","69"],backupLead:"35"},
  "468":{circle:"2",double:"48",code:"4",primary:["46","48","68","08","44","26"],backup:["04","38","96","58"],backupLead:"24"},
  "246":{circle:"8",double:"26",code:"6",primary:["24","26","46","66","20","84"],backup:["42","76","34","92"],backupLead:"68"},
  "123":{circle:"2",double:"93",code:"8",primary:["12","13","23","33","15","42"],backup:["81","13","72","36"],backupLead:"02"},
  "999":{circle:"0",double:"91",code:"6",primary:["99","99","99","89","98","89"],backup:["99","29","89","47"],backupLead:"13"},
  "000":{circle:"0",double:"00",code:"0",primary:["00","00","00","00","00","00"],backup:["20","50","10","70"],backupLead:"46"},
  "001":{circle:"9",double:"09",code:"1",primary:["00","01","01","01","01","10"],backup:["30","61","20","81"],backupLead:"57"}
 };
 const danSamples={
  "0":{primary:["015","640","406","012","084","970","460","210"],defense:["100","290","650","078"]},
  "7":{primary:["447","873","287","487","697","712","791","472"],defense:["718","679","117","879"]},
  "3":{primary:["385","396","463","833","131","385","043","236"],defense:["353","836","653","338"]}
 };
 const chips=a=>a.map(x=>'<span>'+x+'</span>').join("");
 const draws=()=>Array.isArray(window.draws)?window.draws:(typeof window.drawsData!=="undefined"&&Array.isArray(window.drawsData)?window.drawsData:[]);
 const digitsOfDraw=d=>String(d.num??d.number??d.code??"").padStart(3,"0").slice(-3).split("").map(Number);
 function historyScores(){
  const ds=draws().slice(0,100),pos=[Array(10).fill(0),Array(10).fill(0),Array(10).fill(0)],all=Array(10).fill(0);
  ds.forEach((d,i)=>{const ns=digitsOfDraw(d);ns.forEach((n,p)=>{pos[p][n]+=(100-i)/100;all[n]+=(100-i)/100})});
  return {pos,all,has:ds.length>0};
 }
 function renderTriple(){
  const value=$("wuxing-last").value.trim(),out=$("wuxing-triple-result");
  if(!/^\d{3}$/.test(value)){setStatus("请输入三位数字，前导0请保留。");return}
  let x=tripleSamples[value],model=false;
  if(!x){
   const [a,b,c]=value.split("").map(Number),circle=(a+b+c)%10,fly1=(a+b)%10,fly2=(b+c)%10,code=(a+2*b+3*c)%10;
   const pool=[a,b,c,(a+b)%10,(b+c)%10,(c+a)%10,(a+b+c)%10,(a+2*b+c)%10];
   const pairs=[];for(let i=0;i<pool.length&&pairs.length<6;i++){const p=String(pool[i])+String(pool[(i+1)%pool.length]);if(!pairs.includes(p))pairs.push(p)}
   const backup=[];for(let i=0;i<10&&backup.length<4;i++){const p=String((circle+i*3)%10)+String((code+i*7+fly2)%10);if(!pairs.includes(p)&&!backup.includes(p))backup.push(p)}
   x={circle:String(circle),double:String(fly1)+String(fly2),code:String(code),primary:pairs,backup,backupLead:String((circle+5)%10)+String((code+7)%10)};model=true;
  }
  out.innerHTML='<div class="wuxing-model-tag">'+(model?"模型推演结果 · 非快乐吧原版公式":"截图已核对样本")+'</div><div class="wuxing-metrics"><div><small>圈</small><b>'+x.circle+'</b></div><div><small>双飞</small><b>'+x.double+'</b></div><div><small>配码</small><b>'+x.code+'</b></div></div><h3>正选双飞</h3><div class="wuxing-chips">'+chips(x.primary)+'</div><h3>备选双飞</h3><p class="hint">括号参考：'+x.backupLead+'</p><div class="wuxing-chips">'+chips(x.backup)+'</div>';
  setStatus(model?"已按本工具启发式规则生成；与快乐吧原版结果可能不同。":"已显示截图中核对过的原版样本。");
 }
 function renderDan(){
  const value=$("wuxing-dan").value.trim(),out=$("wuxing-dan-result");
  if(!/^\d$/.test(value)){setStatus("独胆请输入一个0–9的数字。");return}
  let x=danSamples[value],model=false;
  if(!x){
   const {pos,all,has}=historyScores(),d=Number(value),rank=(n,p)=>pos[p][n]*.55+all[n]*.45;
   const candidates=[];
   for(let n=0;n<1000;n++){const s=String(n).padStart(3,"0"),a=+s[0],b=+s[1],c=+s[2];if(!s.includes(value))continue;
    const score=rank(a,0)+rank(b,1)+rank(c,2)+((a*7+b*3+c*5+d)%11)*.001;
    candidates.push({s,score});
   }
   candidates.sort((a,b)=>b.score-a.score);
   const primary=[],defense=[],used=new Set();
   for(const item of candidates){if(primary.length===8)break;const key=[...item.s].sort().join("");if(!used.has(key)){primary.push(item.s);used.add(key)}}
   for(const item of candidates){if(defense.length===4)break;if(!primary.includes(item.s)&&!defense.includes(item.s))defense.push(item.s)}
   x={primary,defense};model=true;
  }
  out.innerHTML='<div class="wuxing-model-tag">'+(model?"历史频次启发式推演 · 非快乐吧原版结果":"截图已核对样本")+'</div><h3>正选 · 8组</h3><div class="wuxing-number-grid">'+chips(x.primary)+'</div><h3>防守 · 4组</h3><div class="wuxing-number-grid">'+chips(x.defense)+'</div>';
  setStatus(model?"已生成模型参考组合；"+(draws().length?"已结合网站历史开奖频次排序。":"当前无历史数据，使用数字结构排序。"):"已显示截图中核对过的独胆样本。");
 }
 function setStatus(m){$("wuxing-status").textContent=m}
 $("wuxing-use-latest")?.addEventListener("click",()=>{const latest=draws()[0];if(!latest){setStatus("尚未读取到最新开奖数据。");return}$("wuxing-last").value=String(latest.num??latest.number??latest.code).padStart(3,"0");setStatus("已填入网站最新开奖号；点击计算双飞。")});
 $("wuxing-run-triple")?.addEventListener("click",renderTriple);
 $("wuxing-run-dan")?.addEventListener("click",renderDan);
 const latest=draws()[0];if(latest)$("wuxing-last").value=String(latest.num??latest.number??latest.code).padStart(3,"0");
})();
/* 五行双飞：仅内置用户提供截图中可核对的样本，不臆造未知公式。 */
(()=>{
 const $=id=>document.getElementById(id);
 const tripleSamples={
  "117":{circle:"6",double:"97",code:"0",primary:["11","17","17","27","18","81"],backup:["11","47","01","69"],backupLead:"35"},
  "258":{circle:"0",double:"28",code:"0",primary:["25","28","58","78","23","05"],backup:["72","08","65","25"],backupLead:"91"},
  "369":{circle:"2",double:"39",code:"4",primary:["36","39","69","99","35","26"],backup:["03","39","96","58"],backupLead:"24"}
 };
 const danSamples={
  "7":{primary:["447","873","287","487","697","712","791","472"],defense:["718","679","117","879"]},
  "3":{primary:["385","396","463","833","131","385","043","236"],defense:["353","836","653","338"]}
 };
 const chips=a=>a.map(x=>'<span>'+x+'</span>').join("");
 function setStatus(message){$("wuxing-status").textContent=message}
 function renderTriple(){
  const input=$("wuxing-last"),value=input.value.trim();
  if(!/^\d{3}$/.test(value)){setStatus("请输入三位数字，包含前导0时也请保留。");return}
  const x=tripleSamples[value],out=$("wuxing-triple-result");
  if(!x){out.innerHTML='<p class="hint">这个号码尚无可核对的原版截图样本。当前没有完整公式，因此暂不生成推测号码，避免把猜测当成原版结果。</p>';setStatus("未找到已核验样本："+value+"；请补充原版结果截图以验证公式。");return}
  out.innerHTML='<div class="wuxing-metrics"><div><small>圈</small><b>'+x.circle+'</b></div><div><small>双飞</small><b>'+x.double+'</b></div><div><small>配码</small><b>'+x.code+'</b></div></div>'+
   '<h3>正选双飞</h3><div class="wuxing-chips">'+chips(x.primary)+'</div>'+
   '<h3>备选双飞</h3><p class="hint">括号参考：'+x.backupLead+'</p><div class="wuxing-chips">'+chips(x.backup)+'</div>';
  setStatus("已显示输入 "+value+" 的截图核对样本；这不是对未知输入的通用算法。");
 }
 function renderDan(){
  const value=$("wuxing-dan").value.trim(),out=$("wuxing-dan-result");
  if(!/^\d$/.test(value)){setStatus("独胆请输入一个0–9的数字。");return}
  const x=danSamples[value];
  if(!x){out.innerHTML='<p class="hint">独胆 '+value+' 暂无可核对的原版截图样本。原版计算公式尚未确认，暂不编造正选和防守号码。</p>';setStatus("未找到独胆 "+value+" 的已核验样本；请补充原版结果截图。");return}
  out.innerHTML='<h3>正选 · 8组（按原截图保留重复号码）</h3><div class="wuxing-number-grid">'+chips(x.primary)+'</div>'+
   '<h3>防守 · 4组</h3><div class="wuxing-number-grid">'+chips(x.defense)+'</div>';
  setStatus("已显示独胆 "+value+" 的截图核对样本；号码仅供历史样本核对，不代表中奖概率。");
 }
 $("wuxing-use-latest")?.addEventListener("click",()=>{
  const latest=typeof draws!=="undefined"&&Array.isArray(draws)?draws[0]:null;
  if(!latest){setStatus("尚未读取到最新开奖数据。");return}
  $("wuxing-last").value=String(latest.num).padStart(3,"0");
  setStatus("已填入网站最新一期 "+latest.issue+" 开奖号码 "+latest.num+"；点击计算查看是否有已核对样本。");
 });
 $("wuxing-run-triple")?.addEventListener("click",renderTriple);
 $("wuxing-run-dan")?.addEventListener("click",renderDan);
 const latest=Array.isArray(window.draws)?window.draws[0]:null;
 if(latest)$("wuxing-last").value=String(latest.num).padStart(3,"0");
})();

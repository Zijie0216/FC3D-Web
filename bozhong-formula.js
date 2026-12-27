/* Public examples from https://www.bzsoft.com.cn/news/18520.htm.
   This is not the proprietary Bozhong AI model or a forecast. */
function calculateBozhongPublic(number){
  if(typeof number!=="string"||!/^\d{3}$/.test(number))return null;
  const [A,B,C]=number.split("").map(Number);
  const H=A+B+C,HW=H%10,K=Math.max(A,B,C)-Math.min(A,B,C);
  return {number,A,B,C,H,HW,K,tailSpan:(HW+K)%10,weightedTail:B*2+C*3,modFive:(B+C)%5};
}
if(typeof module!=="undefined"&&module.exports)module.exports=calculateBozhongPublic;
if(typeof document!=="undefined"&&document.getElementById("bozhong-formula")){
  const $=id=>document.getElementById(id),game=$("bozhong-game"),input=$("bozhong-number"),out=$("bozhong-result"),status=$("bozhong-status");
  let auto=true,lastKey="";
  function latest(){
    const data=game.value==="fc3d"?(typeof draws!=="undefined"?draws:[]):(typeof publishedPl3!=="undefined"?publishedPl3?.draws||[]:[]);
    return data?.[0];
  }
  function card(title,formula,value){return '<div class="trend-recommend-card"><h3>'+title+'</h3><p class="hint">'+formula+'</p><strong style="font-size:28px">'+value+'</strong></div>'}
  function calculate(){
    const x=calculateBozhongPublic(input.value.trim());
    if(!x){out.innerHTML="";status.textContent="请输入000–999的完整三位数。";return}
    const r=latest();
    status.textContent=(game.value==="fc3d"?"福彩3D":"排列三")+" · "+(auto&&r?.num===x.number?r.issue+"期":"手动输入")+" "+x.number+"｜和值 "+x.H+" · 和尾 "+x.HW+" · 跨度 "+x.K;
    out.innerHTML=card("和尾加跨度取尾","(和尾 + 跨度) mod 10",x.tailSpan)+card("十位×2 + 个位×3","B×2 + C×3（不取尾）",x.weightedTail)+card("十位个位和除5余数","(B + C) mod 5",x.modFive);
  }
  function refresh(force=false){
    if(!auto)return;
    const r=latest(),key=game.value+":"+String(r?.issue)+":"+String(r?.num);
    if(!force&&lastKey===key)return;
    lastKey=key;input.value=/^\d{3}$/.test(String(r?.num))?String(r.num):"";
    if(input.value)calculate();else{out.innerHTML="";status.textContent="等待该彩种正式开奖同步，可手动输入。"}
  }
  input.addEventListener("input",()=>{auto=false;out.innerHTML="";status.textContent="号码已修改，请点击计算公式。"});
  game.addEventListener("change",()=>{auto=true;refresh(true)});
  $("bozhong-latest").addEventListener("click",()=>{auto=true;refresh(true)});
  $("bozhong-run").addEventListener("click",calculate);
  window.addEventListener("hashchange",()=>{if(location.hash==="#bozhong")refresh(true)});
  window.addEventListener("fc3d:data-updated",()=>{if(location.hash==="#bozhong")refresh()});
  window.addEventListener("fc3d:extras-updated",()=>{if(location.hash==="#bozhong")refresh()});
  setInterval(()=>{if(location.hash==="#bozhong")refresh()},60000);
  Promise.resolve().then(()=>{if(location.hash==="#bozhong")refresh(true)});
}

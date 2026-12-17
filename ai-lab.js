/* 独立的三位数/独胆统计推演模块：透明启发式，不复刻第三方私有算法。 */
(()=>{
 const $=id=>document.getElementById(id);
 const digits=n=>String(n).padStart(3,"0").split("").map(Number);
 const getDraws=()=>Array.isArray(window.draws)?window.draws:(typeof draws!=="undefined"?draws:[]);
 const count=a=>Array.from({length:10},(_,d)=>a.filter(x=>x===d).length);
 const hist=()=>{
  const data=getDraws().slice(0,100);
  const pos=[0,1,2].map(k=>count(data.map(x=>digits(x.num)[k])));
  const all=count(data.flatMap(x=>digits(x.num)));
  return {data,pos,all};
 };
 const score=(d,h)=>{
  if(!h.data.length)return 0;
  const maxP=Math.max(1,...h.pos.flat()),maxA=Math.max(1,...h.all);
  return d.reduce((s,x,k)=>s+.7*h.pos[k][x]/maxP+.3*h.all[x]/maxA,0)/3;
 };
 const renderGroup=(title,items)=>'<div class="ai-group"><h4>'+title+'</h4><div class="ai-numbers">'+items.map(x=>'<span>'+x+'</span>').join("")+'</div></div>';
 const pairKey=(a,b)=>[a,b].sort((x,y)=>x-y).join("");
 function runTriplet(){
  const raw=$("ai-triplet").value.trim();
  if(!/^\d{3}$/.test(raw)){ $("ai-triplet-output").textContent="请输入恰好3位数字，例如 017（允许前导0）。";return; }
  const input=raw.split("").map(Number),h=hist();
  // 本工具采用固定五点环映射：0→7→9→2→1→0；其余数字按数字循环补位。
  const ring=[0,7,9,2,1],ringIndex=ring.indexOf(input[1]);
  const circle=ringIndex>=0?ring[(ringIndex+1)%ring.length]:ring[(input[1]+1)%ring.length];
  const unique=[...new Set(input)];
  const pairCandidates=[];
  for(let a=0;a<10;a++)for(let b=a;b<10;b++){
   const affinity=(h.all[a]+h.all[b])+(h.pos[1][a]+h.pos[1][b])*.5;
   pairCandidates.push({pair:String(a)+String(b),score:affinity});
  }
  pairCandidates.sort((a,b)=>b.score-a.score||a.pair.localeCompare(b.pair));
  const fly=[...new Set([input[0],input[2],circle])].slice(0,2);
  const pair=fly.sort((a,b)=>a-b).join("");
  const match=[...new Set([circle,...input])].slice(0,3);
  const combos=[];
  for(let n=0;n<1000;n++){
   const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
   const overlap=d.filter(x=>match.includes(x)).length;
   combos.push({s,score:score(d,h)+overlap*.035});
  }
  combos.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));
  const chosen=combos.slice(0,6).map(x=>x.s);
  const backup=combos.slice(6,12).map(x=>x.s);
  $("ai-triplet-output").innerHTML=
   '<div class="ai-statline"><span class="ai-pill">圈码：'+circle+'</span><span class="ai-pill">双飞参考：'+pair+'</span><span class="ai-pill">配码参考：'+match.join("")+'</span></div>'+
   renderGroup("正选双飞参考",chosen)+renderGroup("备选双飞参考",backup)+
   '<p class="hint">依据：输入数字映射 + 最近100期频次排序。当前历史样本 '+h.data.length+' 期。双飞/配码是本工具定义的参考字段，不是已验证的官方公式。</p>';
 }
 function runSingle(){
  const raw=$("ai-single").value.trim();
  if(!/^\d$/.test(raw)){ $("ai-single-output").textContent="请输入一个数字胆码（0–9）。";return; }
  const single=Number(raw),h=hist(),ranked=[];
  for(let n=0;n<1000;n++){
   const s=String(n).padStart(3,"0"),d=s.split("").map(Number);
   if(!d.includes(single))continue;
   const sum=d.reduce((a,b)=>a+b,0),span=Math.max(...d)-Math.min(...d);
   const recent=h.data.slice(0,30);
   const recentFreq=d.reduce((v,x,k)=>v+recent.filter(row=>digits(row.num)[k]===x).length,0);
   ranked.push({s,score:score(d,h)+recentFreq/Math.max(1,recent.length*3)*.12,sum,span});
  }
  ranked.sort((a,b)=>b.score-a.score||a.s.localeCompare(b.s));
  const main=ranked.slice(0,10).map(x=>x.s);
  const defence=ranked.slice(10,20).map(x=>x.s);
  $("ai-single-output").innerHTML='<div class="ai-statline"><span class="ai-pill">独胆：'+single+'</span><span class="ai-pill">符合直选：'+ranked.length+'组</span><span class="ai-pill">历史样本：'+h.data.length+'期</span></div>'+
   renderGroup("正选直选（前10组）",main)+renderGroup("防守直选（后10组）",defence)+
   '<p class="hint">正选与防守按本工具的历史频次评分分层，不是实际中奖概率；每一注直选理论概率不因评分改变。</p>';
 }
 $("ai-triplet-run")?.addEventListener("click",runTriplet);
 $("ai-single-run")?.addEventListener("click",runSingle);
})();

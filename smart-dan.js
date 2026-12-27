/* 福彩3D全方位智能胆码推荐 + 无未来数据泄漏的逐期滚动回测 */
(()=>{
 const $=id=>document.getElementById(id);
 const digs=n=>String(n).padStart(3,"0").split("").map(Number);
 const data=()=>Array.isArray(draws)?draws:[];
 const count=a=>Array.from({length:10},(_,d)=>a.filter(x=>x===d).length);
 const windows=rows=>[10,30,100].map(n=>rows.slice(0,Math.min(n,rows.length)));
 const rate=(arr,d)=>arr[d]/Math.max(1,arr.reduce((a,b)=>a+b,0));
 const prepareStats=rows=>{
  const ws=windows(rows).map(w=>w.map(r=>digs(r.num)));
  const pos=ws.map(w=>{const p=[0,1,2].map(()=>Array(10).fill(0));w.forEach(ds=>ds.forEach((d,k)=>p[k][d]++));return p});
  const overall=pos.map(p=>Array.from({length:10},(_,d)=>p[0][d]+p[1][d]+p[2][d]));
  return {ws,pos,overall};
 };
 const makeModel=(rows,weights=[.5,.3,.2],prepared=null)=>{
  const {ws,pos,overall}=prepared||prepareStats(rows);
  const digitScore=(d,k)=>weights.reduce((sum,w,i)=>sum+w*rate(pos[i][k],d),0);
  const allScore=d=>weights.reduce((sum,w,i)=>sum+w*rate(overall[i],d),0);
  const pairCache=new Map();
  const pairScore=(a,b)=>{
   const key=a*10+b;
   if(!pairCache.has(key)){
    const vals=ws.map(w=>!w.length?0:w.filter(ds=>ds.includes(a)&&ds.includes(b)).length/w.length);
    pairCache.set(key,weights.reduce((sum,w,i)=>sum+w*vals[i],0));
   }
   return pairCache.get(key);
  };
  const singleScore=d=>.55*allScore(d)+.45*([0,1,2].reduce((s,k)=>s+digitScore(d,k),0)/3);
  return {digitScore,singleScore,pairScore};
 };
 const calibrateWeights=rows=>{
  // Evaluate all four choices on identical prepared counts. Same chronological
  // windows and scoring; no target draw is used in the training sample.
  const candidates=[[.5,.3,.2],[.6,.25,.15],[.4,.35,.25],[.7,.2,.1]];
  const scores=candidates.map(weights=>({weights,hits:0,tested:0}));
  for(let i=0;i+10<rows.length&&scores[0].tested<40;i++){
    const older=rows.slice(i+1,i+101);if(older.length<10)continue;
    const prepared=prepareStats(older),actual=digs(rows[i].num);
    for(const item of scores){
      const pick=rankDigits(makeModel(older,item.weights,prepared))[0].digits[0];
      if(actual.includes(pick))item.hits++;item.tested++;
    }
  }
  for(const item of scores)item.rate=item.tested?item.hits/item.tested:0;
  if(scores.every(x=>x.tested<10))return candidates[0];
  scores.sort((a,b)=>b.rate-a.rate||candidates.indexOf(a.weights)-candidates.indexOf(b.weights));
  return scores[0].weights;
 };
 const relative=(v,min,max)=>max-min<1e-12?100:Math.round(100*(v-min)/(max-min));
 const rankDigits=h=>Array.from({length:10},(_,d)=>({digits:[d],score:h.singleScore(d)})).sort((a,b)=>b.score-a.score||a.digits.join("").localeCompare(b.digits.join("")));
 const rankCombos=(h,size)=>{
  const out=[];
  const walk=(start,arr)=>{
   if(arr.length===size){
    const individual=arr.reduce((s,d)=>s+h.singleScore(d),0)/size;
    let pair=0,pairs=0;
    for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){pair+=h.pairScore(arr[i],arr[j]);pairs++}
    out.push({digits:arr.slice(),score:.72*individual+.28*(pairs?pair/pairs:0)});
    return;
   }
   for(let d=start;d<=10-(size-arr.length);d++)walk(d+1,[...arr,d]);
  };
  walk(0,[]);
  return out.sort((a,b)=>b.score-a.score||a.digits.join("").localeCompare(b.digits.join("")));
 };
 const chip=d=>'<span class="smart-dan-chip">'+d+'</span>';
 const render=()=>{
  const root=$("smart-dan-result"),meta=$("smart-dan-meta");
  if(!root||!meta)return;
  const rows=data();
  if(rows.length<10){meta.textContent="至少需要10期真实开奖数据；当前 "+rows.length+" 期。";root.innerHTML='<p class="hint">请先同步历史开奖数据，再生成一码、二码、三码金胆。</p>';return}
  const activeWeights=calibrateWeights(rows.slice(0,100));
  const h=makeModel(rows.slice(0,100),activeWeights);
  const singles=rankDigits(h),pairs=rankCombos(h,2),triples=rankCombos(h,3);
  const range=arr=>({min:Math.min(...arr.map(x=>x.score)),max:Math.max(...arr.map(x=>x.score))});
  const sr=range(singles),pr=range(pairs),tr=range(triples);
  const names=["百位","十位","个位"];
  const posHtml=names.map((name,k)=>{
   const ranked=Array.from({length:10},(_,d)=>({d,score:h.digitScore(d,k)})).sort((a,b)=>b.score-a.score||a.d-b.d).slice(0,3);
   return '<div class="smart-pos-card"><b>'+name+'</b><div class="smart-dan-chips">'+ranked.map(x=>chip(x.d)).join("")+'</div><small>位置频次综合排序</small></div>';
  }).join("");
  const one=singles[0];
  const five=singles.slice(0,5);
  const fiveHtml=five.map(x=>chip(x.digits[0])).join("");
  const pairHtml=pairs.slice(0,1).map((x,i)=>'<div class="smart-rank-row"><b>#'+(i+1)+'</b><div class="smart-dan-chips">'+x.digits.map(chip).join("")+'</div><strong>'+relative(x.score,pr.min,pr.max)+'</strong></div>').join("");
  const tripleHtml=triples.slice(0,1).map((x,i)=>'<div class="smart-rank-row"><b>#'+(i+1)+'</b><div class="smart-dan-chips">'+x.digits.map(chip).join("")+'</div><strong>'+relative(x.score,tr.min,tr.max)+'</strong></div>').join("");
  meta.textContent="最新开奖："+rows[0].issue+" "+rows[0].num+"｜样本 "+rows.length+" 期｜自动校准权重 "+activeWeights.map(x=>Math.round(x*100)+"%").join("/");
  root.innerHTML='<div class="smart-gold-single"><div><small>一码金胆 · 综合排名第一</small><div class="smart-gold-number">'+one.digits[0]+'</div></div><div><b>相对评分 '+relative(one.score,sr.min,sr.max)+'/100</b><p class="hint">综合整体频次与百十个位历史表现，不代表该数字下一期概率更高。</p></div></div>'+
   '<h3>五码推荐 · 综合评分前五</h3><div class="smart-five-picks"><div class="smart-dan-chips">'+fiveHtml+'</div><p class="hint">从0–9中选出当前模型综合评分最高的5个不同数字；随最新开奖数据同步自动重算。</p></div>'+
   '<h3>二码金胆 · 唯一首选组合</h3><div class="smart-rank-list">'+pairHtml+'</div>'+
   '<h3>三码金胆 · 唯一首选组合</h3><div class="smart-rank-list">'+tripleHtml+'</div>'+
   '<h3>百位 / 十位 / 个位位置参考</h3><div class="smart-pos-grid">'+posHtml+'</div>'+
   '<p class="hint">模型构成：近10/30/100期，当前自动权重 '+activeWeights.map(w=>Math.round(w*100)+'%').join('/')+'；组合评分另加入同期开奖中数字共同出现的历史频次。评分是候选之间的相对排序，不是概率、命中率或投注建议。</p>';
 };
 let backtestVersion=0;
 const runBacktest=async()=>{
  const out=$("smart-dan-backtest-results"),meta=$("smart-dan-backtest-meta");
  if(!out||!meta)return;
  const version=++backtestVersion,historyKey=syncFreshness.historyKey(data());
  const rows=data().slice(0,300);
  const minTrain=10;
  if(rows.length<=minTrain){meta.textContent="历史样本不足：至少需要11期数据。";out.innerHTML='<p class="hint">积累至少11期真实开奖数据后才能进行逐期回测。</p>';return}
  out.dataset.historyKey=historyKey;out.innerHTML="";meta.textContent="正在计算… 数据截至 "+rows[0].issue+" 期。";
  const stats={adaptive:{1:0,2:0,3:0},fixed:{1:0,2:0,3:0}};
  const details=[];
  // 外层目标期严格留出；内层校准只接收目标期之前的训练数据。
  for(let i=Math.min(199,rows.length-minTrain-1);i>=0;i--){
   if(version!==backtestVersion)return;
   if(details.length%5===0){meta.textContent="正在逐期回测 "+details.length+" 期 · 截至 "+rows[0].issue;await new Promise(resolve=>setTimeout(resolve,0));if(version!==backtestVersion)return}
   const train=rows.slice(i+1,i+101);
   if(train.length<minTrain)continue;
   const target=rows[i],actual=digs(target.num);
   const weights=calibrateWeights(train);
   const adaptive=makeModel(train,weights);
   const fixed=makeModel(train,[.5,.3,.2]);
   const picks={
    adaptive:{1:rankDigits(adaptive)[0].digits,2:rankCombos(adaptive,2)[0].digits,3:rankCombos(adaptive,3)[0].digits},
    fixed:{1:rankDigits(fixed)[0].digits,2:rankCombos(fixed,2)[0].digits,3:rankCombos(fixed,3)[0].digits}
   };
   for(const mode of ["adaptive","fixed"])for(const size of [1,2,3]){
    if(picks[mode][size].every(d=>actual.includes(d)))stats[mode][size]++;
   }
   details.push({issue:target.issue,actual:target.num,train:train.length,weights,picks});
  }
  const baselines={1:27.1,2:5.4,3:.6};
  const labels={1:"一码",2:"二码",3:"三码"};
  const pct=n=>(n/details.length*100).toFixed(1)+"%";
  const cards=[1,2,3].map(size=>
   '<div class="smart-bt-card"><b>'+labels[size]+'命中率</b>'+
   '<div class="hint">自动调权：<strong>'+pct(stats.adaptive[size])+'</strong>（'+stats.adaptive[size]+'/'+details.length+'）</div>'+
   '<div class="hint">固定权重：<strong>'+pct(stats.fixed[size])+'</strong>（'+stats.fixed[size]+'/'+details.length+'）</div>'+
   '<div class="hint">随机基准：'+baselines[size].toFixed(1)+'%</div></div>'
  ).join("");
  const recent=details.slice(-10).reverse().map(x=>'<tr><td>'+x.issue+'</td><td>'+x.actual+'</td><td>'+x.train+'期</td><td>'+x.weights.map(v=>Math.round(v*100)).join("/")+'%</td><td>'+x.picks.adaptive[1][0]+'</td><td>'+x.picks.adaptive[2].join("")+'</td><td>'+x.picks.adaptive[3].join("")+'</td></tr>').join("");
  if(version!==backtestVersion)return;
  out.dataset.historyKey=historyKey;
  meta.textContent="真实历史数据回测 "+details.length+" 期｜数据截至 "+rows[0].issue+"｜嵌套滚动验证，无目标期数据泄漏";
  out.innerHTML='<div class="smart-bt-grid">'+cards+'</div><p class="hint">自动调权与固定权重均在同一批目标期上比较；调权只在每期训练集内部进行。随机基准按独立均匀开奖计算：一码27.1%、二码5.4%、三码0.6%。</p><h3>最近10期逐期核对</h3><div class="smart-bt-table-wrap"><table class="smart-bt-table"><thead><tr><th>期号</th><th>开奖号</th><th>训练样本</th><th>权重(10/30/100)</th><th>一码</th><th>二码</th><th>三码</th></tr></thead><tbody>'+recent+'</tbody></table></div><p class="hint">回测只反映这段历史样本，不是未来命中率保证；如果自动调权未稳定超过固定权重及随机基准，不应把它视为有效提升。</p>';
 };
 window.renderSmartDan=render;
 window.runSmartDanBacktest=runBacktest;
 $("run-smart-dan-backtest")?.addEventListener("click",runBacktest);
 render();
})();

/* 福彩3D全方位智能胆码推荐 + 无未来数据泄漏的逐期滚动回测 */
(()=>{
 const $=id=>document.getElementById(id);
 const digs=n=>String(n).padStart(3,"0").split("").map(Number);
 const data=()=>Array.isArray(draws)?draws:[];
 const count=a=>Array.from({length:10},(_,d)=>a.filter(x=>x===d).length);
 const windows=rows=>[10,30,100].map(n=>rows.slice(0,Math.min(n,rows.length)));
 const rate=(arr,d)=>arr[d]/Math.max(1,arr.reduce((a,b)=>a+b,0));
 const makeModel=(rows,weights=[.5,.3,.2])=>{
  const ws=windows(rows);
  const pos=ws.map(w=>[0,1,2].map(k=>count(w.map(x=>digs(x.num)[k]))));
  const overall=ws.map(w=>count(w.flatMap(x=>digs(x.num))));
  const digitScore=(d,k)=>weights.reduce((sum,w,i)=>sum+w*rate(pos[i][k],d),0);
  const allScore=d=>weights.reduce((sum,w,i)=>sum+w*rate(overall[i],d),0);
  const pairScore=(a,b)=>{
   const vals=ws.map(w=>!w.length?0:w.filter(x=>{const ds=digs(x.num);return ds.includes(a)&&ds.includes(b)}).length/w.length);
   return weights.reduce((sum,w,i)=>sum+w*vals[i],0);
  };
  const singleScore=d=>.55*allScore(d)+.45*([0,1,2].reduce((s,k)=>s+digitScore(d,k),0)/3);
  return {digitScore,singleScore,pairScore};
 };
 const calibrateWeights=rows=>{
  // 内层滚动验证只使用传入训练集；外层目标期完全留作独立检验。
  const candidates=[[.5,.3,.2],[.6,.25,.15],[.4,.35,.25],[.7,.2,.1]];
  const scores=candidates.map(weights=>{
   let hits=0,tested=0;
   for(let i=rows.length-1;i>=10&&tested<40;i--){
    const older=rows.slice(i+1,i+101);
    if(older.length<10)continue;
    const pick=rankDigits(makeModel(older,weights))[0].digits[0];
    if(digs(rows[i].num).includes(pick))hits++;
    tested++;
   }
   return {weights,rate:tested?hits/tested:0,tested};
  });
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
  const pairHtml=pairs.slice(0,5).map((x,i)=>'<div class="smart-rank-row"><b>#'+(i+1)+'</b><div class="smart-dan-chips">'+x.digits.map(chip).join("")+'</div><strong>'+relative(x.score,pr.min,pr.max)+'</strong></div>').join("");
  const tripleHtml=triples.slice(0,5).map((x,i)=>'<div class="smart-rank-row"><b>#'+(i+1)+'</b><div class="smart-dan-chips">'+x.digits.map(chip).join("")+'</div><strong>'+relative(x.score,tr.min,tr.max)+'</strong></div>').join("");
  meta.textContent="最新开奖："+rows[0].issue+" "+rows[0].num+"｜样本 "+rows.length+" 期｜自动校准权重 "+activeWeights.map(x=>Math.round(x*100)+"%").join("/");
  root.innerHTML='<div class="smart-gold-single"><div><small>一码金胆 · 综合排名第一</small><div class="smart-gold-number">'+one.digits[0]+'</div></div><div><b>相对评分 '+relative(one.score,sr.min,sr.max)+'/100</b><p class="hint">综合整体频次与百十个位历史表现，不代表该数字下一期概率更高。</p></div></div>'+
   '<h3>二码金胆 · 双胆组合 TOP 5</h3><div class="smart-rank-list">'+pairHtml+'</div>'+
   '<h3>三码金胆 · 三胆组合 TOP 5</h3><div class="smart-rank-list">'+tripleHtml+'</div>'+
   '<h3>百位 / 十位 / 个位位置参考</h3><div class="smart-pos-grid">'+posHtml+'</div>'+
   '<p class="hint">模型构成：近10期50%、近30期30%、近100期20%；组合评分另加入同期开奖中数字共同出现的历史频次。评分是候选之间的相对排序，不是概率、命中率或投注建议。</p>';
 };
 const runBacktest=()=>{
  const out=$("smart-dan-backtest-results"),meta=$("smart-dan-backtest-meta");
  if(!out||!meta)return;
  const rows=data().slice(0,100);
  const minTrain=10;
  const total=Math.max(0,rows.length-minTrain);
  if(total<1){meta.textContent="历史样本不足：至少需要11期数据。";out.innerHTML='<p class="hint">积累至少11期真实开奖数据后才能进行逐期回测。</p>';return}
  const stats={1:{hit:0},2:{hit:0},3:{hit:0}};
  const details=[];
  // 数据按新到旧排列；预测第 i 期时，只能使用数组中 i+1 之后的更早开奖。
  for(let i=rows.length-minTrain-1;i>=0;i--){
   const train=rows.slice(i+1,i+101);
   if(train.length<minTrain)continue;
   const target=rows[i],actual=digs(target.num);
   const activeWeights=calibrateWeights(train);
   const model=makeModel(train,activeWeights);
   const picks={1:rankDigits(model)[0].digits,2:rankCombos(model,2)[0].digits,3:rankCombos(model,3)[0].digits};
   for(const size of [1,2,3]){
    if(picks[size].every(d=>actual.includes(d)))stats[size].hit++;
   }
   details.push({issue:target.issue,actual:target.num,train:train.length,picks});
  }
  const baselines={1:27.1,2:6.0,3:.6};
  const labels={1:"一码（出现该数字）",2:"二码（两个数字同时出现）",3:"三码（三个数字同时出现）"};
  const pct=n=>(n/details.length*100).toFixed(1);
  const cards=[1,2,3].map(size=>{
   const p=Number(pct(stats[size].hit)),delta=(p-baselines[size]).toFixed(1);
   const deltaText=(delta>0?"+":"")+delta+" 个百分点";
   return '<div class="smart-bt-card"><b>'+labels[size]+'</b><div class="smart-bt-rate">'+p+'%</div><div class="hint">命中 '+stats[size].hit+' / '+details.length+' 期</div><div class="hint">理论随机基准约 '+baselines[size].toFixed(1)+'% · 差值 '+deltaText+'</div></div>';
  }).join("");
  const recent=details.slice(0,10).map(x=>'<tr><td>'+x.issue+'</td><td>'+x.actual+'</td><td>'+x.train+'期</td><td>'+x.picks[1][0]+'</td><td>'+x.picks[2].join("")+'</td><td>'+x.picks[3].join("")+'</td></tr>').join("");
  meta.textContent="有效回测 "+details.length+" 期｜每期先在训练集内部滚动验证调权，再预测独立目标期｜按最新到较早期展示";
  out.innerHTML='<div class="smart-bt-grid">'+cards+'</div><p class="hint">判定规则：胆码数字不要求固定位置；二码、三码要求所选不同数字全部出现在当期三个位置中。随机基准按三位数字各0–9等可能且独立计算。回测期数有限，结果有较大波动，不能外推为未来中奖概率。</p><h3>最近10期逐期核对</h3><div class="smart-bt-table-wrap"><table class="smart-bt-table"><thead><tr><th>期号</th><th>开奖号</th><th>训练样本</th><th>一码</th><th>二码</th><th>三码</th></tr></thead><tbody>'+recent+'</tbody></table></div>';
 };
 window.renderSmartDan=render;
 window.runSmartDanBacktest=runBacktest;
 $("run-smart-dan-backtest")?.addEventListener("click",runBacktest);
 render();
})();

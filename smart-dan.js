/* 福彩3D全方位智能胆码推荐：透明统计模型，不宣称预测随机开奖结果。 */
(()=>{
 const $=id=>document.getElementById(id);
 const digs=n=>String(n).padStart(3,"0").split("").map(Number);
 const data=()=>Array.isArray(draws)?draws:[];
 const count=a=>Array.from({length:10},(_,d)=>a.filter(x=>x===d).length);
 const windows=rows=>[10,30,100].map(n=>rows.slice(0,Math.min(n,rows.length)));
 const rate=(arr,d)=>arr[d]/Math.max(1,arr.reduce((a,b)=>a+b,0));
 const buildModel=()=>{
  const rows=data(),ws=windows(rows);
  const pos=ws.map(w=>[0,1,2].map(k=>count(w.map(x=>digs(x.num)[k]))));
  const overall=ws.map(w=>count(w.flatMap(x=>digs(x.num))));
  const digitScore=(d,k)=>.5*rate(pos[0][k],d)+.3*rate(pos[1][k],d)+.2*rate(pos[2][k],d);
  const allScore=d=>.5*rate(overall[0],d)+.3*rate(overall[1],d)+.2*rate(overall[2],d);
  const pairScore=(a,b)=>{
   const vals=ws.map(w=>{
    if(!w.length)return 0;
    const hits=w.filter(x=>{const ds=digs(x.num);return ds.includes(a)&&ds.includes(b)}).length;
    return hits/w.length;
   });
   return .5*vals[0]+.3*vals[1]+.2*vals[2];
  };
  const singleScore=d=>.55*allScore(d)+.45*([0,1,2].reduce((s,k)=>s+digitScore(d,k),0)/3);
  return {rows,ws,pos,overall,digitScore,allScore,pairScore,singleScore};
 };
 const relative=(v,min,max)=>max-min<1e-12?100:Math.round(100*(v-min)/(max-min));
 const fmtScore=(score,range)=>relative(score,range.min,range.max);
 const rankDigits=h=>Array.from({length:10},(_,d)=>({d,score:h.singleScore(d)})).sort((a,b)=>b.score-a.score||a.d-b.d);
 const combos=(h,size)=>{
  const out=[];
  const walk=(start,arr)=>{
   if(arr.length===size){
    const individual=arr.reduce((s,d)=>s+h.singleScore(d),0)/size;
    let pair=0,pairs=0;
    for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){pair+=h.pairScore(arr[i],arr[j]);pairs++}
    const co=pairs?pair/pairs:0;
    out.push({digits:arr.slice(),score:.72*individual+.28*co,co});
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
  const h=buildModel();
  if(h.rows.length<10){
   meta.textContent="至少需要10期真实开奖数据；当前 "+h.rows.length+" 期。";
   root.innerHTML='<p class="hint">请先同步历史开奖数据，再生成一码、二码、三码金胆。</p>';return;
  }
  const singles=rankDigits(h),pairs=combos(h,2),triples=combos(h,3);
  const singleRange={min:Math.min(...singles.map(x=>x.score)),max:Math.max(...singles.map(x=>x.score))};
  const pairRange={min:Math.min(...pairs.map(x=>x.score)),max:Math.max(...pairs.map(x=>x.score))};
  const tripleRange={min:Math.min(...triples.map(x=>x.score)),max:Math.max(...triples.map(x=>x.score))};
  const names=["百位","十位","个位"];
  const posHtml=names.map((name,k)=>{
   const ranked=Array.from({length:10},(_,d)=>({d,score:h.digitScore(d,k)})).sort((a,b)=>b.score-a.score||a.d-b.d).slice(0,3);
   return '<div class="smart-pos-card"><b>'+name+'</b><div class="smart-dan-chips">'+ranked.map(x=>chip(x.d)).join("")+'</div><small>位置频次综合排序</small></div>';
  }).join("");
  const one=singles[0];
  const pairHtml=pairs.slice(0,5).map((x,i)=>'<div class="smart-rank-row"><b>#'+(i+1)+'</b><div class="smart-dan-chips">'+x.digits.map(chip).join("")+'</div><strong>'+fmtScore(x.score,pairRange)+'</strong></div>').join("");
  const tripleHtml=triples.slice(0,5).map((x,i)=>'<div class="smart-rank-row"><b>#'+(i+1)+'</b><div class="smart-dan-chips">'+x.digits.map(chip).join("")+'</div><strong>'+fmtScore(x.score,tripleRange)+'</strong></div>').join("");
  meta.textContent="最新开奖："+h.rows[0].issue+" "+h.rows[0].num+"｜样本 "+h.rows.length+" 期｜近10/30/100期动态加权";
  root.innerHTML=
   '<div class="smart-gold-single"><div><small>一码金胆 · 综合排名第一</small><div class="smart-gold-number">'+one.d+'</div></div><div><b>相对评分 '+fmtScore(one.score,singleRange)+'/100</b><p class="hint">综合整体频次与百十个位历史表现，不代表该数字下一期概率更高。</p></div></div>'+
   '<h3>二码金胆 · 双胆组合 TOP 5</h3><div class="smart-rank-list">'+pairHtml+'</div>'+
   '<h3>三码金胆 · 三胆组合 TOP 5</h3><div class="smart-rank-list">'+tripleHtml+'</div>'+
   '<h3>百位 / 十位 / 个位位置参考</h3><div class="smart-pos-grid">'+posHtml+'</div>'+
   '<p class="hint">模型构成：近10期50%、近30期30%、近100期20%；组合评分另加入同期开奖中数字共同出现的历史频次。评分是候选之间的相对排序，不是概率、命中率或投注建议。历史规律不能保证未来结果。</p>';
 };
 window.renderSmartDan=render;
 render();
})();

/* FC3D Strategy Arena: transparent descriptive models; no claimed predictive edge. */
(()=>{
 const $=id=>document.getElementById(id);
 const get=()=>Array.isArray(window.draws)?window.draws:(typeof draws!=="undefined"?draws:[]);
 const digs=s=>String(s).padStart(3,"0").split("").map(Number);
 const freq=(a)=>Array.from({length:10},(_,d)=>a.filter(x=>x===d).length);
 const sample=(n)=>get().slice(0,Math.min(n,get().length));
 function stats(h){
  const pos=[0,1,2].map(k=>freq(h.map(x=>digs(x.num)[k])));
  const all=freq(h.flatMap(x=>digs(x.num)));
  const recent=sampleFrom(h,Math.min(30,h.length));
  const rp=[0,1,2].map(k=>freq(recent.map(x=>digs(x.num)[k])));
  const gaps=[0,1,2].map(k=>Array.from({length:10},(_,d)=>{const i=h.findIndex(x=>digs(x.num)[k]===d);return i<0?h.length:i;}));
  return {pos,all,rp,gaps};
 }
 function sampleFrom(a,n){return a.slice(0,n)}
 function score(s,h,mode){
  const d=digs(s),p=h.pos,a=h.all,r=h.rp,g=h.gaps;
  const norm=(v,m)=>v/Math.max(1,m);
  if(mode==="position")return d.reduce((v,x,k)=>v+norm(p[k][x],Math.max(...p[k])),0)/3;
  if(mode==="overall")return d.reduce((v,x)=>v+norm(a[x],Math.max(...a)),0)/3;
  if(mode==="recency")return d.reduce((v,x,k)=>v+norm(r[k][x],Math.max(...r[k])),0)/3;
  // Explicitly heuristic blend. Omission is a descriptive input with a small capped weight.
  return d.reduce((v,x,k)=>v+.42*norm(p[k][x],Math.max(...p[k]))+.28*norm(r[k][x],Math.max(...r[k]))+.20*norm(a[x],Math.max(...a))+.10*Math.min(g[k][x],12)/12,0)/3;
 }
 function ranked(h,mode){const a=[];for(let n=0;n<1000;n++){const s=String(n).padStart(3,"0");a.push({s,score:score(s,h,mode)});}return a.sort((x,y)=>y.score-x.score||x.s.localeCompare(y.s));}
 function diverse(h){
  const pool=ranked(h,"blend"),chosen=[],usage=[Array(10).fill(0),Array(10).fill(0),Array(10).fill(0)];
  while(chosen.length<20&&pool.length){
   let best=-1,bestVal=-Infinity;
   for(let i=0;i<Math.min(pool.length,160);i++){
    const d=digs(pool[i].s);
    const coverage=d.reduce((v,x,k)=>v+1/(1+usage[k][x]),0);
    const dupPenalty=chosen.some(c=>c.s===pool[i].s)?100:0;
    const value=pool[i].score+.045*coverage-dupPenalty;
    if(value>bestVal){bestVal=value;best=i;}
   }
   if(best<0)break;
   const item=pool.splice(best,1)[0];chosen.push(item);digs(item.s).forEach((x,k)=>usage[k][x]++);
  }
  return chosen;
 }
 function render(){
  const h=sample(100),el=$("strategy-position"),picksEl=$("strategy-picks"),meta=$("strategy-meta");
  if(!el||!picksEl||!meta)return;
  if(h.length<5){meta.textContent="至少需要5期历史数据；当前"+h.length+"期。";el.innerHTML="";picksEl.innerHTML="";return;}
  const st=stats(h);
  el.innerHTML=["百位","十位","个位"].map((name,k)=>{
   const order=st.pos[k].map((v,d)=>({d,v,g:st.gaps[k][d]})).sort((a,b)=>a.v-b.v||b.g-a.g);
   const cold=order.slice(0,3),hot=order.slice(-3).reverse();
   return "<div class='strategy-position-row'><b>"+name+"</b><span>低频观察："+cold.map(x=>x.d+"("+x.v+")").join("、")+"</span><span>高频观察："+hot.map(x=>x.d+"("+x.v+")").join("、")+"</span></div>";
  }).join("");
  const picks=diverse(st);
  picksEl.innerHTML=picks.map((x,i)=>"<div class='dan-card'><small>分散组合 "+(i+1)+"</small><b>"+x.s+"</b><span>和值 "+digs(x.s).reduce((a,b)=>a+b,0)+" · 跨度 "+(Math.max(...digs(x.s))-Math.min(...digs(x.s)))+"</span><span>模型相对评分 "+(x.score*100).toFixed(1)+"（非概率）</span></div>").join("");
  meta.textContent="使用最近"+h.length+"期；位置频次、近30期频次、整体频次与遗漏描述加权；按位置数字覆盖度做组合分散。";
 }
 function compareRecommendations(){
  const daily=[...document.querySelectorAll("#daily-result .dan-card b")].map(x=>x.textContent.trim()).filter(x=>/^\\d{3}$/.test(x));
  const arena=[...document.querySelectorAll("#strategy-picks .dan-card b")].map(x=>x.textContent.trim()).filter(x=>/^\\d{3}$/.test(x));
  const out=$("recommendation-compare-result");if(!out)return;
  if(!daily.length||!arena.length){out.textContent="请先等待每日走势推荐和20组分散组合生成。";return;}
  const set=new Set(daily),common=arena.filter(x=>set.has(x)),onlyDaily=daily.filter(x=>!arena.includes(x)),onlyArena=arena.filter(x=>!set.has(x));
  const chips=a=>a.length?a.join("、"):"无";
  out.innerHTML="<div class='metric-row'><div class='metric'><b>"+common.length+"</b><small>重复号码</small></div><div class='metric'><b>"+onlyDaily.length+"</b><small>每日推荐独有</small></div><div class='metric'><b>"+onlyArena.length+"</b><small>分散组合独有</small></div></div><p><b>两边重复：</b>"+chips(common)+"</p><p><b>每日推荐独有：</b>"+chips(onlyDaily)+"</p><p><b>分散组合独有：</b>"+chips(onlyArena)+"</p><p class='hint'>按当前页面显示的号码逐一比对；重复只表示两种模型选中了相同号码，不代表该号码更容易中奖。</p>";
 }
 window.renderStrategyComparison=compareRecommendations;
 function backtest(){
  const out=$("strategy-backtest");if(!out)return;
  const data=get();if(data.length<35){out.textContent="建议至少35期数据进行滚动回测；当前"+data.length+"期。";return;}
  let tested=0,hit=0,top5=0,randomExpected=0;
  // Newest-first data: for target i, training data must be strictly older (indices > i).
  for(let i=data.length-1;i>=0;i--){
   const train=data.slice(i+1,i+101);if(train.length<30)continue;
   const model=diverse(stats(train)).map(x=>x.s),actual=data[i].num;
   tested++;if(model.includes(actual))hit++;if(model.slice(0,5).includes(actual))top5++;
  }
  randomExpected=tested*.02;
  const rate=tested?hit/tested*100:0,baseline=2;
  out.innerHTML="<div class='metric-row'><div class='metric'><b>"+tested+"</b><small>逐期测试数</small></div><div class='metric'><b>"+hit+"</b><small>20组命中期数</small></div><div class='metric'><b>"+rate.toFixed(2)+"%</b><small>实测命中率</small></div><div class='metric'><b>"+baseline.toFixed(2)+"%</b><small>20组随机理论基准</small></div></div><p>随机基准期望命中约 "+randomExpected.toFixed(1)+" 期；本模型前5组命中 "+top5+" 期。</p><p class='hint'>回测按时间顺序，仅用目标期之前数据。样本有限、参数可能过拟合；若未显著优于随机基准，不应称为提高中奖率。</p>";
 }
 $("strategy-run")?.addEventListener("click",()=>{render();compareRecommendations()});
 $("compare-recommendations")?.addEventListener("click",compareRecommendations);
 $("strategy-backtest-run")?.addEventListener("click",backtest);
 render();compareRecommendations();
})();

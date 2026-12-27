/* User-specified comprehensive historical demonstration. No claim of forecast advantage.
   Deterministic operational definitions for qualitative rules; all data newest first. */
const comprehensiveDemo=(()=>{
 const digits="0123456789".split(""),positions=["百位","十位","个位"],rangeNames=["0–9 小和","10–14 中和","15–19 大和","20–27 超大和"];
 const region=s=>s<10?0:s<15?1:s<20?2:3;
 const pair=(a,b)=>a<b?a+b:b+a;
 const count=(arr,fn)=>arr.reduce((n,x)=>n+Number(fn(x)),0);
 const freq=(arr)=>{const m=new Map();for(const x of arr)m.set(x,(m.get(x)||0)+1);return [...m].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0])))};
 const omit=(arr,fn)=>{const i=arr.findIndex(fn);return i<0?arr.length:i};
 const features=s=>{
  const ds=[...s].map(Number),sum=ds.reduce((a,b)=>a+b,0),span=Math.max(...ds)-Math.min(...ds),routes=ds.map(x=>x%3).join(""),parity=ds.map(x=>x%2).join("");
  return {s,ds,sum,tail:sum%10,region:region(sum),span,routes,parity,odd:ds.reduce((n,d)=>n+d%2,0),big:count(ds,d=>d>=5),type:new Set(ds).size,pairs:[...new Set([pair(s[0],s[1]),pair(s[0],s[2]),pair(s[1],s[2])])]};
 };
 const pool=Array.from({length:1000},(_,i)=>features(String(i).padStart(3,"0")));
 const adjacent=(a,b)=>a&&b&&String(a.issue).slice(0,4)===String(b.issue).slice(0,4)&&Number(a.issue)===Number(b.issue)+1;
 const set=s=>new Set(s);
 const groupSplit=s=>{
  const A=[...set(s)],B=[...set(A.map(d=>String((+d+5)%10)))].filter(d=>!A.includes(d)),C=digits.filter(d=>!A.includes(d)&&!B.includes(d));
  return {A,B,C};
 };
 const breakPass=(split,s)=>[split.A,split.B,split.C].some(g=>![...s].some(d=>g.includes(d)));
 const breakBaseline=split=>1-6*split.A.length*split.B.length*split.C.length/1000;
 function breakEvidence(history){
  let n=0,hits=0,expected=0;
  for(let i=0;i<history.length-1&&n<100;i++){
   const target=history[i],prev=history[i+1];if(!adjacent(prev,target))continue;
   const g=groupSplit(prev.num);n++;hits+=Number(breakPass(g,target.num));expected+=breakBaseline(g);
  }
  return {n,hits,expected,enabled:n>=30&&hits>expected+1e-10};
 }
 function classify(seed){
  const T=[...set(seed)],N=[...set(T.flatMap(d=>[String((+d+9)%10),String((+d+1)%10)]))].filter(d=>!T.includes(d)),L=digits.filter(d=>!T.includes(d)&&!N.includes(d));
  return {T,N,L};
 }
 const structure=(classes,s)=>[classes.T,classes.N,classes.L].map(g=>count([...s],d=>g.includes(d))).join("");
 const structureLabel=s=>s[0]+"传"+s[1]+"邻"+s[2]+"孤";
 const allPairs=(seed,diff)=>[...set([...seed].flatMap(d=>[+d-diff,+d+diff].filter(n=>n>=0&&n<=9).map(n=>pair(d,String(n)))))];
 function pairPool(seed,values,diff){return allPairs(seed,diff).map(p=>({p,omit:omit(values,x=>x.pairs.includes(p))})).sort((a,b)=>b.omit-a.omit||a.p.localeCompare(b.p))}
 const elementCycle=[["水","16"],["木","38"],["火","27"],["土","05"],["金","49"]];
 function fiveElement(anchor){
  const i=elementCycle.findIndex(x=>x[1].includes(anchor)),primary=elementCycle[(i+1)%5],backup=elementCycle[(i+4)%5];
  const pairs=[pair(...primary[1]),pair(...backup[1])];
  const codes=pool.filter(f=>f.s.includes(anchor)&&pairs.some(p=>f.pairs.includes(p))).map(f=>f.s);
  return {element:elementCycle[i][0],primary:primary[1],backup:backup[1],pairs,codes};
 }
 function build(history,rank){
  if(history.length<30||!rank||rank.length!==10)return null;
  const sample=history.slice(0,30),values=sample.map(x=>features(x.num)),recent=values.slice(0,10),last=values[0],anchor=rank[0].digit;
  const position=positions.map((label,p)=>{
   const rows=digits.map(d=>({d,n30:count(values,f=>f.s[p]===d),n10:count(recent,f=>f.s[p]===d),omit:omit(values,f=>f.s[p]===d)}));
   // "动量不弱": at least once in 10 draws; prefer these then longer omission.
   rows.sort((a,b)=>Number(b.n10>0)-Number(a.n10>0)||b.omit-a.omit||b.n10-a.n10||b.n30-a.n30||a.d.localeCompare(b.d));
   return {label,rows,picks:rows.slice(0,3).map(x=>x.d),cold:rows.slice().sort((a,b)=>b.omit-a.omit||a.d.localeCompare(b.d)).slice(0,3).map(x=>x.d)};
  });
  const sumRegion=freq(recent.map(x=>x.region))[0][0],sumRanks=freq(recent.filter(x=>x.region===sumRegion).map(x=>x.sum));
  const sums=sumRanks.slice(0,3).map(x=>x[0]),span=freq(recent.map(x=>x.span))[0][0];
  const coldSpan=Array.from({length:10},(_,v)=>({v,miss:omit(values,x=>x.span===v)})).sort((a,b)=>b.miss-a.miss||a.v-b.v)[0];
  const route=freq(values.map(x=>x.routes))[0][0],routePosition=[0,1,2].map(p=>freq(values.map(x=>x.routes[p]))[0][0]);
  const parityRanks=freq(values.map(x=>x.parity)),extreme=last.parity==="000"||last.parity==="111";
  const parityCandidates=extreme?parityRanks.filter(x=>x[0]!=="000"&&x[0]!=="111"):parityRanks;
  const parity=(parityCandidates[0]||["010"])[0],odd=freq(values.map(x=>x.odd))[0][0];
  const split=groupSplit(last.s),gate=breakEvidence(history);
  const classNow=classify(last.s),structures=[];
  for(let i=0;i<sample.length-1;i++)if(adjacent(sample[i+1],sample[i]))structures.push(structure(classify(sample[i+1].num),sample[i].num));
  const neighborRanks=freq(structures),neighbor=neighborRanks[0]?.[0]||null;
  const diff1=pairPool(last.s,values,1),diff3=pairPool(last.s,values,3),pairs=[...diff1.slice(0,3),...diff3.slice(0,3)].map(x=>x.p);
  const five=fiveElement(anchor),seven=rank.slice(0,7).map(x=>x.digit),fiveDigits=rank.slice(0,5).map(x=>x.digit);
  const rankMap=new Map(rank.map((r,i)=>[r.digit,1-i/9]));
  function components(f){
   const loc=10*[0,1,2].reduce((n,p)=>{const i=position[p].picks.indexOf(f.s[p]);return n+(i<0?0:(3-i)/3)},0)/3;
   const sumScore=5*Number(f.region===sumRegion)+5*Number(sums.includes(f.sum));
   const spanScore=f.span===span?10:f.span===coldSpan.v?2:0;
   const routeScore=7*Number(f.routes===route)+count([0,1,2],p=>f.routes[p]===routePosition[p]);
   const parityScore=8*Number(f.parity===parity)+2*Number(f.odd===odd);
   const danScore=20*[...f.s].reduce((n,d)=>n+rankMap.get(d),0)/3;
   // The failed/unproven group gate is neutral; cannot remove any candidates then.
   const groupScore=5*Number(!gate.enabled||breakPass(split,f.s));
   const neighborScore=neighbor?10*Number(structure(classNow,f.s)===neighbor):5;
   const pairScore=5*Number(f.pairs.some(p=>pairs.includes(p)));
   const fiveScore=10*Number(five.codes.includes(f.s));
   return {loc,sumScore,spanScore,routeScore,parityScore,danScore,groupScore,neighborScore,pairScore,fiveScore};
  }
  const eligible=pool.filter(f=>f.s.includes(anchor)&&(!gate.enabled||breakPass(split,f.s)));
  const scored=eligible.map(f=>{const parts=components(f);return {num:f.s,parts,score:Object.values(parts).reduce((a,b)=>a+b,0)}}).sort((a,b)=>b.score-a.score||a.num.localeCompare(b.num));
  // Five-element specific permutations, ranked by location, sum and span, not a hidden formula.
  five.shortlist=five.codes.map(n=>{const p=components(pool[+n]);return {n,score:p.loc+p.sumScore+p.spanScore}}).sort((a,b)=>b.score-a.score||a.n.localeCompare(b.n)).slice(0,3).map(x=>x.n);
  const routeCounts=[0,1,2].map(x=>count(values.flatMap(f=>f.ds),d=>d%3===x));
  const meta={rangeNames,position,sumRegion,sums,sumSequence:recent.map(x=>x.sum),tailFreq:freq(recent.map(x=>x.tail)),rangeFreq:freq(recent.map(x=>x.region)),span,coldSpan,spanSequence:recent.map(x=>x.span),spanFreq:freq(recent.map(x=>x.span)),route,routePosition,routeCounts,routeFreq:freq(values.map(x=>x.routes)).slice(0,3),routeSequence:recent.map(x=>[0,1,2].map(r=>count(x.ds,d=>d%3===r)).join("")).join(" "),parity,odd,extreme,parityFreq:parityRanks.slice(0,3),oddFreq:freq(values.map(x=>x.odd)),split,gate,classNow,neighbor,neighborRanks:neighborRanks.slice(0,3),neighborN:structures.length,diff1,diff3,pairs,five,seven,fiveDigits,frequency:rank.slice().sort((a,b)=>a.digit.localeCompare(b.digit)).map(x=>x.digit+":"+x.count+"/"+x.overall).join(" "),bigFreq:freq(values.map(x=>x.big)),typeFreq:freq(values.map(x=>x.type)),anchor,eligible:eligible.length};
  return {meta,top:scored[0],picks:scored.slice(0,10).map(x=>x.num)};
 }
 function assess(model,actual){
  const m=model.meta, f=features(actual),checks=[];
  const add=(key,label,match,baseline=null)=>{const p=baseline===null?count(pool,match)/1000:baseline;checks.push({key,label,hit:Number(match(f)),p})};
  for(let p=0;p<3;p++)add("pos"+p,positions[p]+"前三码",x=>m.position[p].picks.includes(x.s[p]),.3);
  add("posAll","定位三位全中",x=>[0,1,2].every(p=>m.position[p].picks.includes(x.s[p])),.027);
  add("sumRegion","重点和值区间",x=>x.region===m.sumRegion);
  add("sums","重点和值",x=>m.sums.includes(x.sum));
  add("span","重点跨度",x=>x.span===m.span);
  add("route","012路优选路型",x=>x.routes===m.route);
  add("parity","奇偶优选型",x=>x.parity===m.parity,.125);
  add("break","断组自然覆盖",x=>breakPass(m.split,x.s),breakBaseline(m.split));
  if(m.gate.enabled)add("breakActive","断组启用时覆盖",x=>breakPass(m.split,x.s),breakBaseline(m.split));
  if(m.neighbor)add("neighbor","邻孤传优选结构",x=>structure(m.classNow,x.s)===m.neighbor);
  add("diff","位差1/3双飞",x=>x.pairs.some(p=>m.pairs.includes(p)));
  add("fivePair","五行正备双飞",x=>x.pairs.some(p=>m.five.pairs.includes(p)));
  add("fiveDirect","五行筛选前三直选",x=>m.five.shortlist.includes(x.s),m.five.shortlist.length/1000);
  add("fiveCover","五码组选全覆盖",x=>[...x.s].every(d=>m.fiveDigits.includes(d)),.125);
  add("combined","综合评分首位",x=>x.s===model.top.num,.001);
  add("top10","综合前10组",x=>model.picks.includes(x.s),model.picks.length/1000);
  return checks;
 }
 function accumulate(into,checks){for(const c of checks){const x=into[c.key]||(into[c.key]={label:c.label,n:0,hits:0,expected:0});x.n++;x.hits+=c.hit;x.expected+=c.p}return into}
 const fmt=x=>(x*100).toFixed(1)+"%";
 const list=a=>a.map(([k,n])=>k+"("+n+")").join(" · ");
 const names={loc:"定位",sumScore:"和值",spanScore:"跨度",routeScore:"012路",parityScore:"奇偶",danScore:"胆码",groupScore:"断组",neighborScore:"邻孤传",pairScore:"位差",fiveScore:"五行"};
 function html(model,bt){
  const m=model.meta,g=m.gate,parts=Object.entries(model.top.parts).map(([k,v])=>names[k]+" "+v.toFixed(1)).join(" · ");
  const line=(a,b)=>"<p class='next-demo-meta'><b>"+a+"</b>："+b+"</p>";
  const positionsInfo=m.position.map(p=>p.label+" "+p.picks.join("")+"（长遗漏 "+p.cold.join("")+"）").join(" · ");
  const posTable="<div class='demo-dan-table-wrap'><table class='demo-dan-table'><thead><tr><th>位置</th><th>数字：30期频次 / 10期次数 / 遗漏</th></tr></thead><tbody>"+m.position.map(p=>"<tr><td>"+p.label+"</td><td>"+p.rows.slice().sort((a,b)=>a.d.localeCompare(b.d)).map(x=>x.d+":"+x.n30+"/"+x.n10+"/"+x.omit).join(" · ")+"</td></tr>").join("")+"</tbody></table></div>";
  const metrics="<div class='demo-dan-table-wrap'><table class='demo-dan-table'><thead><tr><th>模型</th><th>实际</th><th>随机基准</th><th>比较</th></tr></thead><tbody>"+Object.values(bt.metrics||{}).map(x=>"<tr><td>"+x.label+"</td><td>"+x.hits+"/"+x.n+" ("+fmt(x.hits/x.n)+")</td><td>"+fmt(x.expected/x.n)+"</td><td>"+(x.hits>x.expected+1e-10?"高于":x.hits<x.expected-1e-10?"低于":"持平")+"</td></tr>").join("")+"</tbody></table></div>";
  return "<h3>完整综合推演 · 唯一评分首位</h3><div class='trend-recommend-card'><strong style='font-size:30px'>"+model.top.num+"</strong></div>"+line("综合评分",model.top.score.toFixed(1)+" / 100（规则排序，非中奖概率）")+line("定位参考",positionsInfo)+line("五码组选池",m.fiveDigits.join(""))+line("断组",g.enabled?"近期覆盖高于基准，启用过滤":"未超过基准或样本不足，仅观察，不排除号码")+
  "<details class='demo-dan-details'><summary>展开五条走势与衍生模型</summary>"+
  line("五条走势 · 定位",positionsInfo+"；动量不弱定义为近10期至少出现1次")+posTable+
  line("和值","近10期 "+m.sumSequence.join(" ")+"；区间 "+rangeNames[m.sumRegion]+"；重点 "+m.sums.join("、")+"；和尾 "+list(m.tailFreq)+"；区间分布 "+m.rangeFreq.map(([r,n])=>rangeNames[r]+":"+n).join(" / "))+
  line("跨度","近10期 "+m.spanSequence.join(" ")+"；重点 "+m.span+"；遗漏参考 "+m.coldSpan.v+"（"+m.coldSpan.miss+"期）；频次 "+list(m.spanFreq))+
  line("012路","累计 "+m.routeCounts.join(":")+"；优选 "+m.route+"；百十个位强势路 "+m.routePosition.join("")+"；近10期各路个数 "+m.routeSequence+"；路型 "+list(m.routeFreq))+
  line("奇偶","0偶1奇；优选 "+m.parity+"；奇数个数 "+list(m.oddFreq)+"；类型 "+list(m.parityFreq)+(m.extreme?"；上期全奇/全偶，优先混合型":""))+
  line("附带统计","数字：总频次/整体遗漏 "+m.frequency+"；大数个数分布 "+list(m.bigFreq)+"；形态 "+m.typeFreq.map(([k,n])=>(k===1?"豹子":k===2?"组三":"组六")+":"+n).join(" / "))+
  line("断组（A优先去重）","A "+m.split.A.join("")+"｜B "+(m.split.B.join("")||"空")+"｜C "+m.split.C.join("")+"；近期 "+g.hits+"/"+g.n+"（"+(g.n?fmt(g.hits/g.n):"—")+"），随机 "+(g.n?fmt(g.expected/g.n):"—")+"。当前分组随机覆盖 "+fmt(breakBaseline(m.split)))+
  line("邻孤传","传 "+m.classNow.T.join("")+"｜邻 "+m.classNow.N.join("")+"｜孤 "+m.classNow.L.join("")+"；优选 "+(m.neighbor?structureLabel(m.neighbor):"样本不足")+"；近30期连续转移 "+m.neighborN+" 次，结构 "+m.neighborRanks.map(([k,n])=>structureLabel(k)+":"+n).join(" / "))+
  line("位差1两码",m.diff1.map(x=>x.p+"("+x.omit+"期)").join(" "))+
  line("位差3两码",m.diff3.map(x=>x.p+"("+x.omit+"期)").join(" "))+
  line("位差双飞取前3+3",m.pairs.join(" "))+
  line("五行双飞","独胆 "+m.anchor+" 属"+m.five.element+"；正选 "+m.five.primary+"｜备选 "+m.five.backup+"；12种排列按定位、和值、跨度再选前三："+m.five.shortlist.join(" "))+
  line("评分构成",parts+"。五条走势各10分、胆码20分、断组5分（未启用时为中性常数）、邻孤传10分、位差5分、五行10分。")+"</details>"+
  "<details class='demo-dan-details'><summary>展开各模型滚动回测 · "+bt.total+"期</summary><p class='next-demo-meta'>每期只用之前开奖记录，随机基准按000–999等概率精确计算；断组只有之前的回测覆盖超过基线且至少30期才启用。分项“高于”只表示这段样本，不证明未来更准确。七码分层见上方。</p>"+metrics+"</details>";
 }
 return {features,groupSplit,breakPass,breakBaseline,breakEvidence,classify,structure,allPairs,fiveElement,build,assess,accumulate,html};
})();
if(typeof module!=="undefined"&&module.exports)module.exports=comprehensiveDemo;

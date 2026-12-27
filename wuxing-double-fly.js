/* 河图×洛书五行双飞 V3：独立分类、交集与历史检验；不预测开奖。 */
function createWuxingModel(){
  const groups={水:["1","6"],木:["3","8"],火:["2","7"],土:["0","5"],金:["4","9"]};
  const order=["水","木","火","土","金"];
  const controls={水:"火",木:"土",火:"金",土:"水",金:"木"};
  const types=["同五行","我生","生我","我克","克我"];
  function valid(n){return typeof n==="string"&&/^[0-9]$/.test(n)}
  function element(n){if(!valid(n))throw Error("请输入0–9的一位数字");return order.find(e=>groups[e].includes(n))}
  function generates(e){return order[(order.indexOf(e)+1)%5]}
  function relation(a,b){const x=element(a),y=element(b);return x===y?"同五行":generates(x)===y?"我生":generates(y)===x?"生我":controls[x]===y?"我克":"克我"}
  function explanation(a,b){const x=element(a),y=element(b),r=relation(a,b);return r==="同五行"?`${a}与${b}同属${x}`:r==="我生"?`${x}生${y}`:r==="生我"?`${y}生${x}`:r==="我克"?`${x}克${y}`:`${y}克${x}`}
  function digit(n){const e=element(n),buckets=Object.fromEntries(types.map(t=>[t,[]]));for(let i=0;i<10;i++)buckets[relation(n,String(i))].push(String(i));return {n,e,partner:groups[e].find(x=>x!==n),buckets}}
  function sameElementVariants(s){if(typeof s!=="string"||!/^[0-9]{1,3}$/.test(s))throw Error("请输入1–3位数字");return [...s].reduce((parts,n)=>parts.flatMap(p=>groups[element(n)].map(x=>p+x)),[""]).sort()}
  function number(s){if(typeof s!=="string"||!/^[0-9]{2,3}$/.test(s))throw Error("请输入2或3位数字");const ds=[...s].map(digit),pos=s.length===3?["百位","十位","个位"]:["第一位","第二位"];let pairs=[];for(let i=0;i<ds.length;i++)for(let j=i+1;j<ds.length;j++){let a=s[i],b=s[j];pairs.push({positions:pos[i]+" / "+pos[j],pair:a+b,relation:relation(a,b),reason:explanation(a,b),variants:sameElementVariants(a+b)})}return {s,ds,pos,pairs,variants:sameElementVariants(s),allPairs:[...new Set(pairs.flatMap(p=>p.variants))].sort()}}
  function withAnchor(n,kind){const d=digit(n);if(!types.includes(kind))throw Error("未知关系");const pool=d.buckets[kind];let out=new Set();for(let a of pool)for(let b of pool){out.add(n+a+b);out.add(a+n+b);out.add(a+b+n)}return [...out].sort()}
  return {groups,order,types,element,relation,explanation,digit,number,sameElementVariants,withAnchor};
}
function createWuxingEnsemble(hetu){
  const order=["水","木","火","土","金"],types=["同五行","我生","生我","我克","克我","无宫"],controls={水:"火",木:"土",火:"金",土:"水",金:"木"};
  const digits="0123456789".split("");
  const luo={水:["1"],木:["3","4"],火:["9"],土:["2","5","8"],金:["6","7"],无宫:["0"]};
  const groups={hetu:{...hetu.groups},luoshu:luo};
  function check(n){if(typeof n!=="string"||!/^\d$/.test(n))throw Error("无效数字")}
  function element(model,n){check(n);let e=Object.keys(groups[model]||{}).find(k=>groups[model][k].includes(n));if(!e)throw Error("无效模型");return e}
  const next=e=>order[(order.indexOf(e)+1)%5];
  function relation(model,a,b){
    const x=element(model,a),y=element(model,b);
    if(x==="无宫"||y==="无宫")return "无宫";
    return x===y?"同五行":next(x)===y?"我生":next(y)===x?"生我":controls[x]===y?"我克":"克我";
  }
  function reason(model,a,b){const x=element(model,a),y=element(model,b),r=relation(model,a,b);return r==="无宫"?"洛书中0没有九宫方位":r==="同五行"?x+"与"+y+"同类":r==="我生"?x+"生"+y:r==="生我"?y+"生"+x:r==="我克"?x+"克"+y:y+"克"+x}
  function digit(model,n){const buckets=Object.fromEntries(types.map(t=>[t,[]]));digits.forEach(b=>buckets[relation(model,n,b)].push(b));return {element:element(model,n),buckets}}
  function pairComparison(a,b){const h=relation("hetu",a,b),l=relation("luoshu",a,b);return {pair:a+b,hetu:h,luoshu:l,agreement:l==="无宫"?"不可比较":h===l?"一致":"不同",hetuReason:reason("hetu",a,b),luoshuReason:reason("luoshu",a,b)}}
  function relations(s){let out=[];for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++)out.push([i,j]);return out}
  function validate(s){if(typeof s!=="string"||!/^\d{1,3}$/.test(s))throw Error("请输入1–3位号码")}
  function signature(model,s){return (model==="luoshu"?[...s].map(n=>n==="0"?"1":"0").join(""):"")+"|"+relations(s).map(([i,j])=>relation(model,s[i],s[j])).join("|")}
  const indexes={};
  function candidates(model,s,kind){
    validate(s);if(!groups[model])throw Error("无效模型");
    if(kind!=="structure"||s.length===1)return [...s].reduce((arr,n)=>arr.flatMap(x=>groups[model][element(model,n)].map(d=>x+d)),[""]).sort();
    const key=model+":"+s.length;
    if(!indexes[key]){let map=new Map();for(let i=0;i<10**s.length;i++){const v=String(i).padStart(s.length,"0"),sig=signature(model,v);if(!map.has(sig))map.set(sig,[]);map.get(sig).push(v)}indexes[key]=map}
    return indexes[key].get(signature(model,s)).slice();
  }
  function combine(h,l){const ls=new Set(l),hs=new Set(h);return {hetu:h,luoshu:l,both:h.filter(x=>ls.has(x)),union:[...new Set([...h,...l])].sort(),onlyHetu:h.filter(x=>!ls.has(x)),onlyLuoshu:l.filter(x=>!hs.has(x))}}
  function fusion(s){
    validate(s);
    const A=candidates("hetu",s,"same"),B=candidates("luoshu",s,"same");
    const C=s.length===1?digits.filter(x=>{const p=pairComparison(s,x);return p.agreement==="一致"}):([...s].filter(n=>n!=="0").length>=2?combine(candidates("hetu",s,"structure"),candidates("luoshu",s,"structure")).both:[]);
    const a=new Set(A),b=new Set(B),c=new Set(C),union=[...new Set([...A,...B,...C])].sort();
    const rows=union.map(n=>({n,score:Number(a.has(n))+Number(b.has(n))+Number(c.has(n))}));
    return {hetu:A,luoshu:B,structure:C,three:rows.filter(x=>x.score===3).map(x=>x.n),two:rows.filter(x=>x.score===2).map(x=>x.n),one:rows.filter(x=>x.score===1).map(x=>x.n),atLeastTwo:rows.filter(x=>x.score>=2).map(x=>x.n),union,rows};
  }
  function analyze(s,kind="same"){
    validate(s);
    const comparisons=relations(s).map(([i,j])=>({...pairComparison(s[i],s[j]),i,j,sets:kind==="fusion"?fusion(s[i]+s[j]):combine(candidates("hetu",s[i]+s[j],kind),candidates("luoshu",s[i]+s[j],kind))}));
    let pairSets;if(kind==="fusion"){
      const keys=["hetu","luoshu","structure","three","two","one","atLeastTwo","union"];
      pairSets=Object.fromEntries(keys.map(k=>[k,[...new Set(comparisons.flatMap(x=>x.sets[k]))].sort()]));
      const highest=new Set(pairSets.three);pairSets.two=pairSets.two.filter(x=>!highest.has(x));pairSets.two.forEach(x=>highest.add(x));pairSets.one=pairSets.one.filter(x=>!highest.has(x));pairSets.atLeastTwo=[...highest].sort();
    }else pairSets=combine(...["hetu","luoshu"].map(k=>[...new Set(comparisons.flatMap(x=>x.sets[k]))].sort()));
    return {s,kind,positions:[...s].map(n=>({n,hetu:digit("hetu",n),luoshu:digit("luoshu",n)})),comparisons,pairSets,sets:kind==="fusion"?fusion(s):combine(candidates("hetu",s,kind),candidates("luoshu",s,kind))}
  }
  function adjacent(old,now){const a=String(old.issue),b=String(now.issue);return a.slice(0,4)===b.slice(0,4)&&Number(b)===Number(a)+1}
  function history(rows,limit=100,kind="same"){
    const by=new Map();for(const r of Array.isArray(rows)?rows:[]){const issue=String(r.issue??""),num=String(r.num??"");if(/^\d{7,8}$/.test(issue)&&/^\d{3}$/.test(num)&&!by.has(issue))by.set(issue,{issue,num})}
    const data=[...by.values()].sort((a,b)=>b.issue.localeCompare(a.issue)).slice(0,limit);
    const frequencies={hetu:Object.fromEntries(types.map(k=>[k,0])),luoshu:Object.fromEntries(types.map(k=>[k,0]))};let compared=0,agree=0;
    for(const row of data)for(const [i,j] of relations(row.num)){const p=pairComparison(row.num[i],row.num[j]);frequencies.hetu[p.hetu]++;frequencies.luoshu[p.luoshu]++;if(p.agreement!=="不可比较"){compared++;if(p.agreement==="一致")agree++}}
    const metrics=Object.fromEntries((kind==="fusion"?["hetu","luoshu","structure","three","atLeastTwo","union"]:["hetu","luoshu","both","union"]).map(k=>[k,{hits:0,expected:0,totalCodes:0}]));let trials=0;
    for(let i=data.length-1;i>0;i--){const old=data[i],now=data[i-1];if(!adjacent(old,now))continue;const sets=kind==="fusion"?fusion(old.num):combine(candidates("hetu",old.num,kind),candidates("luoshu",old.num,kind));trials++;for(const key of Object.keys(metrics)){const bag=sets[key],m=metrics[key];m.hits+=Number(bag.includes(now.num));m.expected+=bag.length/1000;m.totalCodes+=bag.length}}
    return {size:data.length,first:data.at(-1)?.issue,last:data[0]?.issue,trials,skipped:Math.max(0,data.length-1-trials),frequencies,compared,agree,metrics};
  }
  return {groups,types,digit,element,relation,reason,pairComparison,candidates,analyze,history,fusion};
}
function createNextWuxingModel(m){
 const digits="0123456789".split("");
 function prepare(rows){
  const by=new Map();for(const r of Array.isArray(rows)?rows:[]){const issue=String(r.issue??""),num=String(r.num??"");if(/^\d{7,8}$/.test(issue)&&/^\d{3}$/.test(num)&&!by.has(issue))by.set(issue,{issue,num})}return [...by.values()].sort((a,b)=>b.issue.localeCompare(a.issue))
 }
 function consecutive(old,now){return old.issue.slice(0,4)===now.issue.slice(0,4)&&Number(now.issue)===Number(old.issue)+1}
 const signature=(a,b)=>m.relation("hetu",a,b)+"|"+m.relation("luoshu",a,b);
 // Group distributions shrink to the uniform 0-9 baseline. Fixed smoothing,
 // equal weights; parameters are not optimized against the evaluation data.
 const groupSizes=Object.fromEntries(["hetu","luoshu"].map(k=>[k,Object.fromEntries(Object.entries(m.groups[k]).map(([e,x])=>[e,x.length]))]));
 const count=(map,key,n=1)=>map.set(key,(map.get(key)||0)+n);
 function fit(prepared,window){
  const rows=prepared.slice(0,window+1),pos=Array.from({length:3},()=>({hetu:new Map(),luoshu:new Map(),observed:new Map(),exposure:new Map()}));let transitions=0;
  for(let i=0;i<rows.length-1;i++){
    const old=rows[i+1],now=rows[i];if(!consecutive(old,now))continue;transitions++;
    for(let p=0;p<3;p++){const a=old.num[p],b=now.num[p],x=pos[p];
      for(const k of ["hetu","luoshu"]){const g=m.element(k,a),h=m.element(k,b);count(x[k],g+"|"+h);count(x[k],g+"|total")}
      count(x.observed,signature(a,b));for(const d of digits)count(x.exposure,signature(a,d),0.1)
    }
  }return {pos,transitions,rows};
 }
 function estimate(x,a){
   const by={hetu:[],luoshu:[],relation:[]};
   for(const k of ["hetu","luoshu"]){
     const g=m.element(k,a),total=x[k].get(g+"|total")||0;
     for(const d of digits){const h=m.element(k,d),size=groupSizes[k][h];const obs=x[k].get(g+"|"+h)||0;
       by[k].push((obs+20*size/10)/(total+20)/size)
     }
   }
   // C: observed vs expected cross-model direction categories, smoothed.
   const ratio=digits.map(d=>{const s=signature(a,d);return ((x.observed.get(s)||0)+8)/((x.exposure.get(s)||0)+8)});
   const denominator=ratio.reduce((a,b)=>a+b,0);by.relation=ratio.map(v=>v/denominator);
   return {by,score:digits.map((d,i)=>(by.hetu[i]+by.luoshu[i]+by.relation[i])/3)}
 }
 function predictPrepared(rows,window=300,options={}){
  if(!rows.length)return {error:"尚未取得历史开奖数据"};
  const f=fit(rows,window),last=rows[0];if(f.transitions<30)return {error:"至少需要30组连续开奖变化，当前仅有 "+f.transitions+" 组。",transitions:f.transitions,last};
  const seed=options.seed??last.num,anchor=options.anchor??null;if(typeof seed!=="string"||!/^\d{3}$/.test(seed))return {error:"请输入三位起点号码"};if(anchor!==null&&(typeof anchor!=="string"||!/^\d$/.test(anchor)))return {error:"独胆必须是0–9的一个数字"};
  const per=f.pos.map((x,p)=>estimate(x,seed[p]));
  const ranked=[];for(let i=0;i<1000;i++){const code=String(i).padStart(3,"0");if(code===seed||(anchor!==null&&!code.includes(anchor)))continue;const [a,b,c]=[...code].map(Number),score=per[0].score[a]*per[1].score[b]*per[2].score[c];ranked.push({code,score})}
  ranked.sort((a,b)=>b.score-a.score||a.code.localeCompare(b.code));
  const pairs=[[0,1,"百十位"],[0,2,"百个位"],[1,2,"十个位"]].map(([i,j,label])=>{const pool=[];for(let a=0;a<10;a++)for(let b=0;b<10;b++)pool.push({code:String(a)+String(b),score:per[i].score[a]*per[j].score[b]});pool.sort((a,b)=>b.score-a.score||a.code.localeCompare(b.code));return {label,codes:pool.slice(0,2).map(x=>x.code)}});
  return {last,seed,anchor,pairs,transitions:f.transitions,first:f.rows.at(-1).issue,periods:f.rows.length,top:ranked.slice(0,10).map(x=>x.code),per};
 }
 function predict(rows,window=300,options={}){return predictPrepared(prepare(rows),window,options)}
 function backtest(rows,window=300,max=100){
  const all=prepare(rows);let trials=0,hits=0,skipped=0;
  for(let i=0;i<all.length-1&&trials<max;i++){const target=all[i],old=all[i+1];if(!consecutive(old,target)){skipped++;continue}const p=predictPrepared(all.slice(i+1),window);if(p.error)break;trials++;if(p.top.includes(target.num))hits++}
  return {trials,hits,expected:trials*10/1000,skipped}
 }
 return {prepare,predict,backtest};
}
function ensembleUI(m){
 const $=id=>document.getElementById(id);
 const status=x=>{$("wuxing-status").textContent=x};
 const names={hetu:"河图",luoshu:"洛书",both:"共同交集",union:"合并并集",onlyHetu:"仅河图",onlyLuoshu:"仅洛书",structure:"C · 生克结构",three:"3项全部符合",two:"恰好符合2项",one:"恰好符合1项",atLeastTwo:"至少符合2项"};
 const kinds={fusion:"三规则融合计算",same:"同元素逐位换码",structure:"五行生克结构匹配"};
 const labels={"同五行":"同五行","我生":"我生 →","生我":"生我 ←","我克":"我克 →","克我":"克我 ←","无宫":"无宫（不可判断）"};
 const mode=()=>$("wuxing-model-mode").value;
 const kind=()=>$("wuxing-calc-mode").value;
 const chips=a=>'<div class="wuxing-chips">'+a.map(x=>'<span>'+x+'</span>').join("")+'</div>';
 const list=a=>a.length?a.join("、"):"—";
 const scope=()=>mode()==="cross"?["hetu","luoshu"]: [mode()];
 const box=(a,id,title,open=false)=>'<details class="wuxing-model-box" '+(open?"open":"")+'><summary>'+title+' · <span class="wuxing-result-count">'+a.length+'组</span></summary>'+(a.length?chips(a.slice(0,24))+(a.length>24?'<p class="hint">上方预览前24组，下面可复制全部 '+a.length+' 组。</p>':'')+'<div class="wuxing-copy"><textarea readonly id="'+id+'" aria-label="'+title+'完整号码">'+a.join(" ")+'</textarea><button class="ghost" data-wuxing-copy="'+id+'" type="button">复制全部</button></div>':'<p class="hint">无符合该关系的组合。</p>')+'</details>';
 function allSets(sets,prefix,showMain=true){let current=mode();if(current!=="cross")return box(sets[current],prefix+current,names[current],showMain);if(sets.three)return ["three","two","one","union","hetu","luoshu","structure"].map(k=>box(sets[k],prefix+k,names[k],showMain&&k==="three")).join("");return ["both","hetu","luoshu","union","onlyHetu","onlyLuoshu"].map(k=>box(sets[k],prefix+k,names[k],showMain&&k==="both")).join("")}
 function compareSet(h,l){const ls=new Set(l),hs=new Set(h);return {hetu:h,luoshu:l,both:h.filter(x=>ls.has(x)),union:[...new Set([...h,...l])].sort(),onlyHetu:h.filter(x=>!ls.has(x)),onlyLuoshu:l.filter(x=>!hs.has(x))}}
 function anchorNumbers(n,key,rel){let result=new Set(),pool=m.digit(key,n).buckets[rel];for(const a of pool)for(const b of pool){result.add(n+a+b);result.add(a+n+b);result.add(a+b+n)}return [...result].sort()}
 $("wuxing-combined-map").innerHTML=Array.from({length:10},(_,i)=>{let n=String(i);return '<div class="wuxing-rel-card"><h3>数字 '+n+'</h3><p>河图：'+m.element("hetu",n)+'</p><p>洛书：'+m.element("luoshu",n)+'</p></div>'}).join("");
 function renderDigit(n){
   const h=m.digit("hetu",n),l=m.digit("luoshu",n),models=scope();
   let columns=models.map(k=>{const d=k==="hetu"?h:l;return '<div class="wuxing-rel-card"><h3>'+names[k]+' · '+d.element+'</h3>'+m.types.filter(t=>d.buckets[t].length).map(t=>'<p>'+labels[t]+'：'+list(d.buckets[t])+'</p><p class="hint">双飞 '+list(d.buckets[t].map(y=>n+y))+'</p>').join("")+'</div>'}).join("");
   let compare=mode()==="cross"?'<h3>与0–9的逐码关系</h3><table class="wuxing-grid-table"><thead><tr><th>双飞</th><th>河图</th><th>洛书</th><th>对照</th></tr></thead><tbody>'+Array.from({length:10},(_,i)=>{let p=m.pairComparison(n,String(i));return '<tr><td>'+p.pair+'</td><td>'+p.hetu+'</td><td>'+p.luoshu+'</td><td>'+p.agreement+'</td></tr>'}).join("")+'</tbody></table>':'';
   return '<h3>数字 '+n+' 的对应关系</h3><div class="wuxing-matrix">'+columns+'</div>'+compare+(kind()==='fusion'&&mode()==='cross'?'<h3>三个规则融合分组</h3><p class="hint">单码C条件：输入码与对应码在河图、洛书的关系类别一致且可比较。</p>'+allSets(m.fusion(n),'wuxing-single-',true):'')+'<h3>单码延伸三位组合</h3><p class="hint">以输入数字为固定码之一，另外两位从所选关系中取值，位置穷举。洛书无宫的关系不用于派生生克组合。</p><div class="wuxing-input-row"><label>选择生克关系<select id="wuxing-anchor-relation">'+m.types.filter(t=>t!=="无宫").map(t=>'<option>'+t+'</option>').join("")+'</select></label><button id="wuxing-run-anchor">列出三位组合</button></div><div id="wuxing-anchor-result"><p class="hint">选择关系后计算。</p></div>';
 }
 function renderNumber(s){
   const out=m.analyze(s,kind()),models=scope(),pos=s.length===3?["百位","十位","个位"]:["第一位","第二位"];
   let cards=out.positions.map((d,i)=>'<div class="wuxing-rel-card"><h3>'+pos[i]+' · '+d.n+'</h3>'+models.map(k=>'<p>'+names[k]+'：'+d[k].element+'</p>'+m.types.filter(t=>d[k].buckets[t].length).map(t=>'<p class="hint">'+labels[t]+'：'+list(d[k].buckets[t])+'</p>').join("")).join("")+'</div>').join("");
   let pair=out.comparisons.map((p,i)=>'<details class="wuxing-model-box" open><summary>'+pos[p.i]+'／'+pos[p.j]+' · '+p.pair+(mode()==="cross"?' · '+p.agreement:'')+'</summary>'+models.map(k=>'<p>'+names[k]+'：'+labels[p[k]]+'（'+(k==="hetu"?p.hetuReason:p.luoshuReason)+'）</p>').join("")+'<p class="hint">按当前方式对应的双飞组合：</p>'+allSets(p.sets,"wuxing-pair-"+i+"-",false)+'</details>').join("");
   return '<div class="wuxing-model-tag">'+s+' · '+kinds[kind()]+'</div><h3>逐位数字对应</h3><div class="wuxing-rel-grid">'+cards+'</div><h3>双飞拆分与五行生克</h3>'+pair+'<h3>全部双飞汇总（去重）</h3>'+(kind()==='fusion'?'<p class="hint">同一双飞出现在多个拆分时，按达到的最高规则符合项数分层。</p>':'')+allSets(out.pairSets,"wuxing-pairs-",true)+'<h3>'+s.length+'位完整组合</h3><p class="hint">'+(kind()==="fusion"?"A=河图逐位五行一致；B=洛书逐位五行一致；C=两套五行生克方向结构一致（至少两位非0才有可比较关系）；每满足一项计1分，0–3为规则符合数量，不是概率。":kind()==="same"?"逐位保持原号码所属五行。":"匹配原号码两两之间生克方向；洛书0保持原位。")+' 交集仅表示两套规则都满足；并集表示满足任一模型。</p>'+allSets(out.sets,"wuxing-number-",true)
 }
 function run(){
   const s=$("wuxing-last").value.trim();if(!/^\d{1,3}$/.test(s)){$("wuxing-triple-result").innerHTML='<p class="hint">请输入1–3位数字，前导0保留。</p>';status("输入格式不正确。");return}
   $("wuxing-triple-result").innerHTML=s.length===1?renderDigit(s):renderNumber(s);status("已完成 "+s+" 的"+(mode()==="cross"?"两模型交叉":"独立")+"计算。");
 }
 
 const nextModel=createNextWuxingModel(m);
 let nextKey="",autoSeed=true,danActive=false;
 function nextRows(game){const current=getRows(game),archive=game==="pl3"&&typeof demoPl3Archive!=="undefined"&&Array.isArray(demoPl3Archive)?demoPl3Archive:[];return [...current,...archive]}
 function context(){
   const game=$("wuxing-next-game").value,windowSize=Number($("wuxing-next-window").value),rows=nextRows(game),latest=getRows(game)[0];
   if(autoSeed&&latest&&/^\d{3}$/.test(String(latest.num)))$("wuxing-seed").value=String(latest.num);
   const seed=$("wuxing-seed").value.trim();
   return {game,windowSize,rows,latest,seed};
 }
 const grid=a=>'<div class="wuxing-number-grid">'+a.map(x=>'<span>'+x+'</span>').join("")+'</div>';
 function compactCopy(a,id,label){return '<div class="wuxing-copy-mini"><button class="ghost" type="button" data-wuxing-copy="'+id+'">'+label+'</button><details><summary>手动复制文本</summary><textarea id="'+id+'" readonly aria-label="'+label+'文本">'+a.join(" ")+'</textarea></details></div>'}
 function renderDan(ctx){
   const val=$("wuxing-next-dan").value.trim(),out=$("wuxing-dan-next-result");
   if(!/^\d$/.test(val)||!/^\d{3}$/.test(ctx.seed)){out.innerHTML='<p class="hint">请先输入三位上期号码和一位独胆。</p>';return false}
   const p=nextModel.predict(ctx.rows,ctx.windowSize,{seed:ctx.seed,anchor:val});
   if(p.error){out.innerHTML='<p class="hint">'+p.error+'</p>';return false}
   out.innerHTML='<div class="wuxing-model-tag">指定独胆 '+val+' · 统计条件演示</div><h3>10组含胆直选</h3>'+grid(p.top)+compactCopy(p.top,"wuxing-copy-dan-next","复制10组")+'<p class="hint">每组均包含输入胆码，非独立命中保证。</p>';
   return true;
 }
 function runNext(force=false){
   const ctx=context(),{game,windowSize,rows,latest,seed}=ctx,key=game+":"+windowSize+":"+String(latest?.issue)+":"+String(latest?.num)+":"+rows.length+":"+seed;
   if(!force&&nextKey===key)return false;
   nextKey=key;const out=$("wuxing-next-result"),validation=$("wuxing-next-validation");
   if(!/^\d{3}$/.test(seed)){out.innerHTML='<p class="hint">请输入三位上期号码，保留前导0。</p>';validation.innerHTML='<p class="hint">等待有效起点号码。</p>';return false}
   const p=nextModel.predict(rows,windowSize,{seed});
   if(p.error){out.innerHTML='<p class="hint">'+p.error+'</p>';validation.innerHTML='<p class="hint">历史数据不足。</p>';return false}
   const label=game==="fc3d"?"福彩3D":"排列三",live=String(latest?.num)===seed;
   const bt=nextModel.backtest(rows,windowSize,100),baseline=bt.trials?bt.expected.toFixed(2):"—",actual=bt.trials?(bt.hits/bt.trials*100).toFixed(2)+"%":"—";
   const src=game==="fc3d"?"APP已同步福彩正式开奖号":"体彩正式开奖号＋既有补充历史档案（较早期单一来源）";
   out.innerHTML='<div class="wuxing-model-tag">'+label+' · '+(live?latest.issue+'期 '+seed:'自定义起点 '+seed)+'</div><h3>下期双飞演示（各位置2组）</h3>'+p.pairs.map(x=>'<div class="wuxing-pair-line"><b>'+x.label+'</b>'+chips(x.codes)+'</div>').join("")+'<h3>下期10组直选演示</h3>'+grid(p.top)+compactCopy(p.top,"wuxing-copy-next","复制10组");
   validation.innerHTML='<p>训练 '+p.periods+' 期 / '+p.transitions+' 次连续变化，'+p.first+'—'+p.last.issue+'。'+src+'。</p><h3>固定算法的滚动历史验证</h3><p>实际覆盖 '+bt.hits+' / '+bt.trials+'（'+actual+'）</p><p>随机基准 '+baseline+' 次（1%）</p><p class="hint">每次只使用当时此前的开奖记录，未证明预测优势。手动起点的输出不是针对该起点的历史回测。</p>';
   if(danActive)renderDan(ctx);return true;
 }
 $("wuxing-use-live").addEventListener("click",()=>{autoSeed=true;if(runNext(true))status("已用最新正式开奖号计算下一期。")});
 $("wuxing-run-next").addEventListener("click",()=>{if(runNext(true))status("已完成下一期统计演示。")});
 $("wuxing-next-game").addEventListener("change",()=>{autoSeed=true;$("wuxing-seed").value="";runNext(true)});
 $("wuxing-next-window").addEventListener("change",()=>runNext(true));
 $("wuxing-seed").addEventListener("input",()=>{autoSeed=false;nextKey="";$("wuxing-next-result").innerHTML='<p class="hint">输入已修改，请点击计算双飞。</p>';$("wuxing-dan-next-result").innerHTML='<p class="hint">起点已修改，请重新计算。</p>'});
 $("wuxing-next-dan").addEventListener("input",()=>{danActive=false;$("wuxing-dan-next-result").innerHTML='<p class="hint">输入已修改，请点击计算独胆直选。</p>'});
 $("wuxing-run-dan-next").addEventListener("click",()=>{danActive=true;if(renderDan(context()))status("已生成包含指定独胆的10组统计演示。")});
 function refreshNext(){if(location.hash==="#wuxing"&&autoSeed&&getRows($("wuxing-next-game").value).length)runNext(false)}
 window.addEventListener("hashchange",refreshNext);setInterval(refreshNext,60000);Promise.resolve().then(refreshNext);

 function getRows(game){return game==="fc3d"?(typeof draws!=="undefined"&&Array.isArray(draws)?draws:[]):(typeof publishedPl3!=="undefined"?publishedPl3?.draws||[]:[])}
 function latest(game){const row=getRows(game)[0];if(!row||!/^\d{3}$/.test(String(row.num))){status("该彩种开奖数据暂未读取，请手动输入。");return}$("wuxing-last").value=String(row.num);run();$("wuxing-next-game").value=game;autoSeed=true;runNext(true);status("已导入 "+(game==="fc3d"?"福彩3D":"排列三")+" "+row.issue+"期正式开奖号 "+row.num+"。")}
 function history(){
   const game=$("wuxing-history-game").value,limit=Number($("wuxing-history-limit").value);
   const primary=getRows(game),archive=game==="pl3"&&typeof demoPl3Archive!=="undefined"&&Array.isArray(demoPl3Archive)?demoPl3Archive:[];
   const r=m.history([...primary,...archive],limit,kind()),out=$("wuxing-history-result");
   if(r.size<2){out.innerHTML='<p class="hint">当前历史数据不足，请联网同步后再试。</p>';return}
   const fmt=n=>n.toFixed(2),pct=n=>fmt(n*100)+"%";
   let hist='<div class="wuxing-model-tag">'+(game==="fc3d"?"福彩3D":"排列三")+' · '+kinds[kind()]+'</div><p>实际 '+r.size+' 期（'+r.first+'—'+r.last+'） · 可验证连续期 '+r.trials+' 次；跳过缺期/跨年 '+r.skipped+' 次。</p>';
   hist+='<p class="hint">资料来源：'+(game==="fc3d"?"APP已同步福彩正式开奖号":"体彩实时正式开奖号"+(archive.length?"＋一定牛既有补充档案（较早期单一公开来源）":""))+'</p>';hist+='<h3>历史生克关系分布</h3><table class="wuxing-grid-table"><thead><tr><th>关系</th><th>河图次数</th><th>洛书次数</th></tr></thead><tbody>'+m.types.map(t=>'<tr><td>'+t+'</td><td>'+r.frequencies.hetu[t]+'</td><td>'+r.frequencies.luoshu[t]+'</td></tr>').join("")+'</tbody></table><p class="hint">可比较关系 '+r.compared+' 对，其中两个模型结论一致 '+r.agree+' 对（'+(r.compared?pct(r.agree/r.compared):"—")+'）；这一比例不是预测命中率。</p>';
   hist+='<h3>逐期三位组合覆盖检验</h3>';
   if(r.trials){hist+='<div class="wuxing-history-row">'+Object.entries(r.metrics).map(([k,v])=>'<div class="wuxing-rel-card"><h3>'+names[k]+'</h3><p>实际覆盖 '+v.hits+' / '+r.trials+'（'+pct(v.hits/r.trials)+'）</p><p>均匀随机基准 '+fmt(v.expected)+' 次（'+pct(v.expected/r.trials)+'）</p><p>每期平均组合 '+fmt(v.totalCodes/r.trials)+' 组</p></div>').join("")+'</div><p class="hint">基准=每期规则组合数÷1000后求和。覆盖只是回看历史，不调整规则、不宣称未来有优势；组合越多，随机覆盖率也越高。</p>'}else hist+='<p class="hint">没有连续两期，无法做逐期覆盖比较。</p>';
   out.innerHTML=hist;status("已完成 "+r.size+" 期历史关系及 "+r.trials+" 次逐期检验。");
 }
 function invalidate(){ $("wuxing-triple-result").innerHTML='<p class="hint">输入已改变，请重新计算。</p>';status("等待计算。")}
 $("wuxing-last").addEventListener("input",invalidate);
 $("wuxing-model-mode").addEventListener("change",()=>{if(mode()!=="cross"&&kind()==="fusion")$("wuxing-calc-mode").value="same";$("wuxing-history-result").innerHTML='<p class="hint">规则可能已改变，请重新运行历史检验。</p>';if(/^\d{1,3}$/.test($("wuxing-last").value.trim()))run()});
 $("wuxing-calc-mode").addEventListener("change",()=>{if(kind()==="fusion")$("wuxing-model-mode").value="cross";$("wuxing-history-result").innerHTML='<p class="hint">规则已改变，请重新运行历史检验。</p>';if(/^\d{1,3}$/.test($("wuxing-last").value.trim()))run()});
 $("wuxing-use-latest").addEventListener("click",()=>latest("fc3d"));
 $("wuxing-use-pl3").addEventListener("click",()=>latest("pl3"));
 $("wuxing-run-triple").addEventListener("click",run);
 $("wuxing-run-history").addEventListener("click",history);
 for(const id of ["wuxing-history-game","wuxing-history-limit"])$(id).addEventListener("change",()=>{$("wuxing-history-result").innerHTML='<p class="hint">条件已改变，请重新运行历史检验。</p>'});
 $("wuxing-double-fly").addEventListener("click",async e=>{
   if(e.target.closest("#wuxing-run-anchor")){const n=$("wuxing-last").value.trim(),t=$("wuxing-anchor-relation")?.value;if(/^\d$/.test(n)&&m.types.includes(t)){$("wuxing-anchor-result").innerHTML=allSets(compareSet(anchorNumbers(n,"hetu",t),anchorNumbers(n,"luoshu",t)),"wuxing-anchor-",true);status("已穷举单码 "+n+" 的"+t+"三位组合。")}return}
   const b=e.target.closest("button[data-wuxing-copy]");if(!b)return;const field=$(b.dataset.wuxingCopy);if(!field)return;try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(field.value);status("已复制全部号码。")}catch{const detail=field.closest("details");if(detail)detail.open=true;field.focus();field.select();status("已选中，请长按复制。")}
 });
}
const wuxingModelV2=createWuxingModel();
const wuxingEnsembleV3=createWuxingEnsemble(wuxingModelV2);
if(typeof module!=='undefined'&&module.exports) module.exports={...wuxingModelV2,ensemble:wuxingEnsembleV3,next:createNextWuxingModel(wuxingEnsembleV3)};
if(typeof document!=='undefined'&&document.getElementById('wuxing-double-fly')) ensembleUI(wuxingEnsembleV3);

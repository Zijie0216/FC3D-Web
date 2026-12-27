/* 独立河图五行关系模型 V2；0代表河图10的个位，关系与组合仅为数学分类，不预测开奖。 */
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
function wuxingUI(m){
  const $=id=>document.getElementById(id);
  const status=msg=>{$("wuxing-status").textContent=msg};
  const chips=values=>'<div class="wuxing-chips">'+values.map(x=>'<span>'+x+'</span>').join("")+'</div>';
  const labels={"同五行":"同五行","我生":"我生 →","生我":"生我 ←","我克":"我克 →","克我":"克我 ←"};
  const list=values=>values.join("、");
  function copyBox(values,id){return '<div class="wuxing-copy"><textarea id="'+id+'" readonly aria-label="可复制号码">'+values.join(" ")+'</textarea><button class="ghost" type="button" data-wuxing-copy="'+id+'">复制全部</button></div>'}
  function brief(d){return d.n+" · "+d.e+"（对码 "+d.partner+"）"}
  function digitCard(d,heading){
    return '<div class="wuxing-rel-card"><h3>'+heading+'</h3><p>'+brief(d)+'</p>'+m.types.map(t=>'<p>'+labels[t]+'：'+list(d.buckets[t])+'</p>').join("")+'</div>';
  }
  $("wuxing-all-digits").innerHTML='<div class="wuxing-rel-grid">'+Array.from({length:10},(_,i)=>digitCard(m.digit(String(i)),String(i)+" 的对应码")).join("")+'</div>';
  function runTriple(){
    const value=$("wuxing-last").value.trim(),out=$("wuxing-triple-result");
    if(!/^\d{2,3}$/.test(value)){out.innerHTML='<p class="hint">请输入2或3位数字（保留前导0）。</p>';status("请输入2或3位数字。");return}
    const x=m.number(value);
    out.innerHTML='<div class="wuxing-model-tag">河图规则 · '+value+'</div><h3>逐位对应关系</h3><div class="wuxing-rel-grid">'+x.ds.map((d,i)=>digitCard(d,x.pos[i])).join("")+'</div><h3>双飞拆分与生克</h3><div class="wuxing-rel-grid">'+x.pairs.map(p=>'<div class="wuxing-rel-card"><h3>'+p.pair+' · '+p.positions+'</h3><p>'+labels[p.relation]+'（'+p.reason+'）</p><p>同元素换码（保留位置）</p>'+chips(p.variants)+'</div>').join("")+'</div><h3>全部双飞换码（去重 '+x.allPairs.length+' 组）</h3>'+chips(x.allPairs)+copyBox(x.allPairs,"wuxing-copy-pairs")+'<h3>'+value.length+'位同五行换码（'+x.variants.length+'组）</h3><p class="hint">每个位置独立从原数字所属五行的两个码中取值，不调换位置。</p>'+chips(x.variants)+copyBox(x.variants,"wuxing-copy-variants");
    status("已完成 "+value+" 的全部关系计算；没有按概率排名。");
  }
  function runDan(){
    const n=$("wuxing-dan").value.trim(),out=$("wuxing-dan-result");
    if(!/^\d$/.test(n)){out.innerHTML='<p class="hint">请输入一个0–9的数字。</p>';$("wuxing-anchor-result").innerHTML='<p class="hint">请先输入有效数字。</p>';status("请输入一个0–9的数字。");return}
    const d=m.digit(n);
    out.innerHTML='<div class="wuxing-model-tag">'+brief(d)+'</div><p class="hint">以输入码为第一位，列出其与0–9的全部双飞关系；同五行包含原码。箭头表示五行关系方向。</p><div class="wuxing-rel-grid">'+m.types.map(t=>'<div class="wuxing-rel-card"><h3>'+labels[t]+'</h3><p>对应数字 '+list(d.buckets[t])+'</p>'+chips(d.buckets[t].map(x=>n+x))+'<p>'+m.explanation(n,d.buckets[t][0])+'</p></div>').join("")+'</div>';
    $("wuxing-anchor-result").innerHTML='<p class="hint">选择上方关系，再点击“列出三位组合”。</p>';
    status("已完成数字 "+n+" 的五类对应关系。");
  }
  function runAnchor(){
    const n=$("wuxing-dan").value.trim(),t=$("wuxing-anchor-relation").value,out=$("wuxing-anchor-result");if(!/^\d$/.test(n)){out.innerHTML='<p class="hint">请先输入0–9的一个数字。</p>';status("请先输入0–9的一个数字。");return}
    const d=m.digit(n),codes=m.withAnchor(n,t);out.innerHTML='<h3>'+n+' · '+labels[t]+' · '+codes.length+'组</h3><p class="hint">固定数字 '+n+'，另两位取 '+list(d.buckets[t])+'，允许重复、穷举位置、去重排序。</p>'+chips(codes)+copyBox(codes,"wuxing-copy-anchor");status("已穷举三位组合；这些仅是规则结果。");
  }
  function latest(game){
    const row=game==="fc3d"?(typeof draws!=="undefined"&&Array.isArray(draws)?draws[0]:null):(typeof publishedPl3!=="undefined"?publishedPl3?.draws?.[0]:null);
    if(!row||!/^\d{3}$/.test(String(row.num))){status("尚未读取到该彩种最新开奖；可直接手动输入。");return}
    $("wuxing-last").value=String(row.num);runTriple();status("已计算 "+(game==="fc3d"?"福彩3D":"排列三")+" "+String(row.issue)+"期正式开奖号 "+String(row.num)+" 的五行关系。");
  }
  $("wuxing-use-latest").addEventListener("click",()=>latest("fc3d"));
  $("wuxing-use-pl3").addEventListener("click",()=>latest("pl3"));
  $("wuxing-run-triple").addEventListener("click",runTriple);
  $("wuxing-run-dan").addEventListener("click",runDan);
  $("wuxing-run-anchor").addEventListener("click",runAnchor);
  $("wuxing-last").addEventListener("input",()=>{$("wuxing-triple-result").innerHTML='<p class="hint">输入已改变，请重新计算。</p>';status("等待计算。")});
  $("wuxing-dan").addEventListener("input",()=>{$("wuxing-dan-result").innerHTML='<p class="hint">输入已改变，请重新计算。</p>';$("wuxing-anchor-result").innerHTML='<p class="hint">等待计算三位组合。</p>';status("等待计算。")});
  $("wuxing-anchor-relation").addEventListener("change",()=>{$("wuxing-anchor-result").innerHTML='<p class="hint">关系已改变，请重新计算。</p>'});
  $("wuxing-double-fly").addEventListener("click",async event=>{
    const button=event.target.closest("button[data-wuxing-copy]");if(!button)return;const field=$(button.dataset.wuxingCopy);if(!field)return;
    try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(field.value);status("已复制全部号码。")}catch(e){field.focus();field.select();status("已选中全部号码，请长按复制。")}
  });
}
const wuxingModelV2=createWuxingModel();
if(typeof module!=='undefined'&&module.exports) module.exports=wuxingModelV2;
if(typeof document!=='undefined'&&document.getElementById('wuxing-double-fly')) wuxingUI(wuxingModelV2);

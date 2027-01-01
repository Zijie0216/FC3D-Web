/* Classic compact five-element tool, original 0–9 Hetu mapping and parity categories. Independent sequential historical statistical demonstration; no proven lottery advantage. */
function createClassicFiveElement(){
 const elements=["土","水","火","木","金","土","水","火","木","金"],cycle=["水","木","火","土","金"],control={水:"火",木:"土",火:"金",土:"水",金:"木"};
 const ds="0123456789".split("");
 const pair=(a,b)=>a<=b?a+b:b+a;
 const relation=(a,b)=>{const x=elements[+a],y=elements[+b];return x===y?"同":cycle[(cycle.indexOf(x)+1)%5]===y?"生":cycle[(cycle.indexOf(y)+1)%5]===x?"被生":control[x]===y?"克":"被克"};
 const transition=(a,b)=>relation(a,b)+(Number(a)%2===Number(b)%2?"同阴阳":"阴阳互变");
 function pairs(s){return [...new Set([pair(s[0],s[1]),pair(s[0],s[2]),pair(s[1],s[2])])]}
 const shape=s=>[...s].reduce((n,d)=>n+Number(d)%2,0)+"|"+relation(s[0],s[1])+"|"+relation(s[1],s[2]);
 const pool=Array.from({length:1000},(_,i)=>{let s=String(i).padStart(3,"0");return {s,pairs:pairs(s),shape:shape(s)}});
 const shapeBase=new Map();for(const c of pool)shapeBase.set(c.shape,(shapeBase.get(c.shape)||0)+1);
 function normalize(rows){const map=new Map();for(const r of Array.isArray(rows)?rows:[]){let issue=String(r.issue??""),num=String(r.num??"");if(/^\d{7,8}$/.test(issue)&&/^\d{3}$/.test(num)&&!map.has(issue))map.set(issue,{issue,num})}return [...map.values()].sort((a,b)=>Number(b.issue)-Number(a.issue))}
 const adjacent=(a,b)=>a.issue.slice(0,4)===b.issue.slice(0,4)&&Number(b.issue)===Number(a.issue)+1;
 const make=()=>Array.from({length:3},()=>({general:new Map(),byElement:new Map(),count:0,elementCount:new Map(),digits:Array(10).fill(0)}));
 const inc=(m,k)=>m.set(k,(m.get(k)||0)+1);
 function train(rows,count=300){
   const sample=rows.slice(0,count+1),pos=make(),shapes=new Map();let n=0;
   for(let i=0;i<sample.length-1;i++){
     const a=sample[i+1],b=sample[i];if(!adjacent(a,b))continue;n++;inc(shapes,shape(b.num));
     for(let p=0;p<3;p++){const x=a.num[p],y=b.num[p],r=transition(x,y),g=elements[+x],m=pos[p];m.count++;inc(m.general,r);inc(m.byElement,g+"|"+r);inc(m.elementCount,g);m.digits[+y]++}
   }
   return {sample,pos,shapes,n}
 }
 // Each prior digit bijectively maps targets to five relations × two parity outcomes.
 // Fixed smoothing and weights; no parameter adjustment based on the test outcomes.
 function runPrepared(rows,seed,anchor=null){
   if(!rows.length)return {error:"暂无已同步的正式开奖历史。"};
   if(typeof seed!=="string"||!/^\d{3}$/.test(seed))return {error:"请输入三位上期开奖号码。"};
   if(anchor!==null&&(typeof anchor!=="string"||!/^\d$/.test(anchor)))return {error:"独胆请输入0–9的一位数字。"};
   const f=train(rows);if(f.n<30)return {error:"连续历史不足30次变化，暂不生成号码。"};
   const scores=f.pos.map((m,p)=>ds.map(y=>{const a=seed[p],g=elements[+a],r=transition(a,y),gcount=m.elementCount.get(g)||0;
     return 0.5*((m.byElement.get(g+"|"+r)||0)+3)/(gcount+30)+0.3*((m.general.get(r)||0)+3)/(m.count+30)+0.2*(m.digits[+y]+3)/(m.count+30)
   }));
   const weights=pool.map(c=>{
     const [a,b,d]=[...c.s].map(Number),base=(shapeBase.get(c.shape)||1)/1000;
     const ratio=((f.shapes.get(c.shape)||0)+50*base)/((f.n+50)*base);
     return {s:c.s,pairs:c.pairs,w:scores[0][a]*scores[1][b]*scores[2][d]*Math.pow(ratio,0.25)}
   });
   const pairWeights=new Map();for(const c of weights)for(const p of c.pairs)pairWeights.set(p,(pairWeights.get(p)||0)+c.w);
   const rankedPairs=[...pairWeights].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(x=>x[0]);
   const codes=weights.filter(c=>c.s!==seed&&(anchor===null||c.s.includes(anchor))).sort((a,b)=>b.w-a.w||a.s.localeCompare(b.s)).slice(0,12).map(c=>c.s);
   return {seed,anchor,last:rows[0],n:f.n,samples:f.sample.length,pairPrimary:rankedPairs.slice(0,6),pairBackup:rankedPairs.slice(6,10),primary:codes.slice(0,8),backup:codes.slice(8,12)}
 }
 function predict(rows,seed,anchor=null){const prepared=normalize(rows);return runPrepared(prepared,seed??prepared[0]?.num,anchor)}
 function pairBaseline(list){const allowed=new Set(list);return pool.reduce((n,c)=>n+Number(c.pairs.some(p=>allowed.has(p))),0)/1000}
 function backtest(rows,anchor=null,limit=100){
   const data=normalize(rows);let n=0,pairHits=0,pairAnyHits=0,primaryHits=0,anyHits=0,pairExpected=0,pairAnyExpected=0;
   for(let i=0;i<data.length-1&&n<limit;i++){const target=data[i],prev=data[i+1];if(!adjacent(prev,target))continue;
     const result=runPrepared(data.slice(i+1),prev.num,anchor);if(result.error)break;n++;
     const actual=pairs(target.num),pAll=[...result.pairPrimary,...result.pairBackup],cAll=[...result.primary,...result.backup];
     if(actual.some(p=>result.pairPrimary.includes(p)))pairHits++;
     if(actual.some(p=>pAll.includes(p)))pairAnyHits++;
     if(result.primary.includes(target.num))primaryHits++;
     if(cAll.includes(target.num))anyHits++;
     pairExpected+=pairBaseline(result.pairPrimary);pairAnyExpected+=pairBaseline(pAll)
   }
   return {n,pairHits,pairAnyHits,pairExpected,pairAnyExpected,primaryHits,anyHits,primaryExpected:n*8/1000,anyExpected:n*12/1000}
 }
 return {elements,relation,transition,pairs,predict,pairBaseline,backtest};
}
function classicUI(m){
 const $=id=>document.getElementById(id);
 const status=s=>{$("wuxing-status").textContent=s};
 const chips=(a,kind="wuxing-chips")=>'<div class="'+kind+'">'+a.map(x=>'<span>'+x+'</span>').join("")+'</div>';
 const classicRate=(v,n)=>n?(100*v/n).toFixed(1)+"%":"—";
 function copyPanel(a,id,label){return '<div class="wuxing-copy-mini"><button class="ghost" data-classic-copy="'+id+'" type="button">'+label+'</button><textarea id="'+id+'" hidden readonly aria-label="'+label+'">'+(id==="wuxing-copy-direct"?directFormat.lines(a):a.join(" "))+'</textarea></div>'}
 let useLive=true,lastKey="",danActive=false;
 const rowsFor=game=>{
   const current=game==="fc3d"?(typeof draws!=="undefined"&&Array.isArray(draws)?draws:[]):(typeof publishedPl3!=="undefined"?publishedPl3?.draws||[]:[]);
   const archive=game==="pl3"&&typeof demoPl3Archive!=="undefined"&&Array.isArray(demoPl3Archive)?demoPl3Archive:[];
   return {rows:[...current,...archive],latest:current[0]}
 };
 function context(){
   const game=$("wuxing-game").value,{rows,latest}=rowsFor(game);
   if(useLive&&latest&&/^\d{3}$/.test(String(latest.num)))$("wuxing-last").value=String(latest.num);
   return {game,rows,latest,seed:$("wuxing-last").value.trim(),label:game==="fc3d"?"福彩3D":"排列三"};
 }
 const setLine=(hits,n,expected)=>n?hits+"/"+n+"（"+classicRate(hits,n)+"）｜随机 "+classicRate(expected,n):"历史样本不足";
 function calcDan(ctx,manual=true){
   const n=$("wuxing-dan").value.trim(),out=$("wuxing-dan-result");
   if(!/^\d$/.test(n)){out.innerHTML='<p class="hint">请输入0–9的一个独胆。</p>';if(manual)status("独胆格式错误。");return false}
   const p=m.predict(ctx.rows,ctx.seed,n);
   if(p.error){out.innerHTML='<p class="hint">'+p.error+'</p>';if(manual)status(p.error);return false}
   const bt=m.backtest(ctx.rows,n,100);
   out.innerHTML='<div class="wuxing-model-tag">'+ctx.label+' · 指定独胆 '+n+'</div><h3>直选 · 正选8组 / 防守4组</h3><div class="wuxing-number-grid direct-five-grid">'+[...p.primary,...p.backup].map((v,i)=>'<span><small>'+(i<8?"正选":"防守")+'</small>'+v+'</span>').join("")+'</div>'+copyPanel([...p.primary,...p.backup],"wuxing-copy-direct","复制12组")+'<p class="hint">直选回测（固定输入胆，最多100期）<br>正选 '+setLine(bt.primaryHits,bt.n,bt.primaryExpected)+'<br>合计 '+setLine(bt.anyHits,bt.n,bt.anyExpected)+'</p>';
   if(manual)status("已按输入独胆计算下期演示；每组均含该胆。");return true
 }
 function calcTriple(force=false){
   const ctx=context(),out=$("wuxing-triple-result"),key=ctx.game+":"+ctx.seed+":"+String(ctx.latest?.issue)+":"+String(ctx.latest?.num)+":"+syncFreshness.historyKey(ctx.rows);
   if(!force&&lastKey===key)return;lastKey=key;
   const p=m.predict(ctx.rows,ctx.seed);
   if(p.error){out.innerHTML='<p class="hint">'+p.error+'</p>';if(force)status(p.error);return}
   const bt=m.backtest(ctx.rows,null,100),title=ctx.latest?.num===ctx.seed?ctx.latest.issue+"期 "+ctx.seed:"自定义起点 "+ctx.seed;
   out.innerHTML='<div class="wuxing-model-tag">'+ctx.label+' · '+title+' · 下期演示</div><h3>正选双飞 · 6组</h3>'+chips(p.pairPrimary)+'<h3>备选双飞 · 4组</h3>'+chips(p.pairBackup)+copyPanel([...p.pairPrimary,...p.pairBackup],"wuxing-copy-pairs","复制10组")+'<p class="hint">双飞回测（不定位，重复数字按次数，最多100期）<br>正选 '+setLine(bt.pairHits,bt.n,bt.pairExpected)+'<br>合计 '+setLine(bt.pairAnyHits,bt.n,bt.pairAnyExpected)+'</p>';
   if(danActive)calcDan(ctx,false);
   status((force?"已计算":"已自动重算")+"下期双飞 · "+(ctx.latest?"历史截至 "+ctx.latest.issue+"期 · ":"")+"训练 "+p.n+" 次连续开奖变化。");
 }
 $("wuxing-run-triple").addEventListener("click",()=>calcTriple(true));
 $("wuxing-use-latest").addEventListener("click",()=>{useLive=true;$("wuxing-last").value="";calcTriple(true)});
 $("wuxing-game").addEventListener("change",()=>{useLive=true;$("wuxing-last").value="";calcTriple(true)});
 $("wuxing-last").addEventListener("input",()=>{useLive=false;lastKey="";$("wuxing-triple-result").innerHTML='<p class="hint">起点已修改，请重新计算。</p>';$("wuxing-dan-result").innerHTML='<p class="hint">起点已修改，请重新计算。</p>';status("等待计算。")});
 $("wuxing-dan").addEventListener("input",()=>{danActive=false;$("wuxing-dan-result").innerHTML='<p class="hint">独胆已修改，点击计算。</p>'});
 $("wuxing-run-dan").addEventListener("click",()=>{danActive=true;calcDan(context())});
 $("wuxing-double-fly").addEventListener("click",async e=>{
   const button=e.target.closest("button[data-classic-copy]");if(!button)return;
   const field=$(button.dataset.classicCopy);if(!field)return;
   try{if(!navigator.clipboard)throw Error();await navigator.clipboard.writeText(field.value);status("已复制全部号码。")}catch{field.hidden=false;field.focus();field.select();status("请长按复制。")}
 });
 function refresh(){if(location.hash==="#wuxing"&&(useLive||lastKey)&&rowsFor($("wuxing-game").value).latest)calcTriple(false)}
 window.addEventListener("hashchange",refresh);window.addEventListener("fc3d:data-updated",refresh);window.addEventListener("fc3d:extras-updated",refresh);setInterval(refresh,60000);Promise.resolve().then(refresh);
}
const classicFiveElement=createClassicFiveElement();
if(typeof module!=='undefined'&&module.exports)module.exports=classicFiveElement;
if(typeof document!=='undefined'&&document.getElementById('wuxing-double-fly'))classicUI(classicFiveElement);

/* Classic compact five-element tool, original 0–9 Hetu mapping and parity categories. Independent sequential historical statistical demonstration; no proven lottery advantage. */
function createCoverageExperiment(){
 const elements=["土","水","火","木","金","土","水","火","木","金"],cycle=["水","木","火","土","金"],control={水:"火",木:"土",火:"金",土:"水",金:"木"};
 const ds="0123456789".split("");
 const pair=(a,b)=>a<=b?a+b:b+a;
 const relation=(a,b)=>{const x=elements[+a],y=elements[+b];return x===y?"同":cycle[(cycle.indexOf(x)+1)%5]===y?"生":cycle[(cycle.indexOf(y)+1)%5]===x?"被生":control[x]===y?"克":"被克"};
 const transition=(a,b)=>relation(a,b)+(Number(a)%2===Number(b)%2?"同阴阳":"阴阳互变");
 function pairs(s){return [...new Set([pair(s[0],s[1]),pair(s[0],s[2]),pair(s[1],s[2])])]}
 const shape=s=>[...s].reduce((n,d)=>n+Number(d)%2,0)+"|"+relation(s[0],s[1])+"|"+relation(s[1],s[2]);
 const pool=Array.from({length:1000},(_,i)=>{let s=String(i).padStart(3,"0");return {s,pairs:pairs(s),shape:shape(s)}});
 const shapeBase=new Map();for(const c of pool)shapeBase.set(c.shape,(shapeBase.get(c.shape)||0)+1);
const allDigits=Array.from({length:10},(_,i)=>i);
const pairId=(a,b)=>Math.min(a,b)*10+Math.max(a,b);
const choose3=(arr)=>{const out=[];for(let i=0;i<arr.length-2;i++)for(let j=i+1;j<arr.length-1;j++)for(let k=j+1;k<arr.length;k++)out.push([arr[i],arr[j],arr[k]]);return out};
const tri=(t)=>[pairId(t[0],t[1]),pairId(t[0],t[2]),pairId(t[1],t[2])];
const opts=[];for(const isolated of allDigits){const rest=allDigits.filter(x=>x!==isolated);for(const t1 of choose3(rest)){if(!t1.includes(rest[0]))continue;const remain=rest.filter(x=>!t1.includes(x));for(const t2 of choose3(remain)){if(!t2.includes(remain[0]))continue;const t3=remain.filter(x=>!t2.includes(x));opts.push({isolated,triangles:[t1,t2,t3],edges:[tri(t1),tri(t2),tri(t3)]})}}}
 function normalize(rows){const map=new Map();for(const r of Array.isArray(rows)?rows:[]){let issue=String(r.issue??""),num=String(r.num??"");if(/^\d{7,8}$/.test(issue)&&/^\d{3}$/.test(num)&&!map.has(issue))map.set(issue,{issue,num,date:String(r.date??"")})}return [...map.values()].sort((a,b)=>Number(b.issue)-Number(a.issue))}
 const adjacent=(a,b)=>a.issue.slice(0,4)===b.issue.slice(0,4)&&Number(b.issue)===Number(a.issue)+1 || (/^\d{4}-12-31$/.test(a.date) && /^\d{4}-01-01$/.test(b.date) && Number(b.issue.slice(0,4))===Number(a.issue.slice(0,4))+1 && b.issue.endsWith("001"));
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
 function runPrepared(rows,seed,anchor=null,includeDirect=false){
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
   const w=new Float64Array(100);for(const [p,score] of pairWeights)w[Number(p)]=score;
let best=null,bestScore=-Infinity; for(const o of opts){let wAll=0;for(const edges of o.edges)for(const x of edges)wAll+=w[x];const picks=o.edges.map(t=>[...t].sort((a,b)=>w[b]-w[a]||a-b).slice(0,2));for(let j=0;j<3;j++)for(const endpoint of o.triangles[j]){const rest=o.triangles[j].filter(x=>x!==endpoint);const bridge=pairId(endpoint,o.isolated),opposite=pairId(rest[0],rest[1]);const pri=[bridge,opposite,...picks[(j+1)%3],...picks[(j+2)%3]];const score=pri.reduce((s,x)=>s+w[x],0)+.5*(wAll+w[bridge]);if(score>bestScore+1e-14){bestScore=score;best={o,pri,bridge}}}}
let rankedPairs=[...best.pri].sort((a,b)=>w[b]-w[a]||a-b).map(x=>String(x).padStart(2,"0"));const other=[...best.o.edges.flat(),best.bridge].filter(x=>!best.pri.includes(x));rankedPairs.push(...other.sort((a,b)=>w[b]-w[a]||a-b).map(x=>String(x).padStart(2,"0")));
   const rankedCodes=weights.filter(c=>c.s!==seed&&(anchor===null||c.s.includes(anchor))).sort((a,b)=>b.w-a.w||a.s.localeCompare(b.s));
   const codes=rankedCodes.slice(0,12).map(c=>c.s);
   return {seed,anchor,last:rows[0],n:f.n,samples:f.sample.length,pairPrimary:rankedPairs.slice(0,6),pairBackup:rankedPairs.slice(6,10),primary:codes.slice(0,8),backup:codes.slice(8,12),...(includeDirect?{directRank:rankedCodes.map(c=>c.s)}:{})}
 }
 function predict(rows,seed,anchor=null,includeDirect=false){const prepared=normalize(rows);return runPrepared(prepared,seed??prepared[0]?.num,anchor,includeDirect)}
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

const engine=createCoverageExperiment();
const MODEL_VERSION="triangle-bridge-v1";
const DIRECT_VERSION="pair-anchor-v3";
const STATIC_CONTROL=["01","02","12","34","35","45","67","68","78","09"];
function mergeRows(...sources){
 const map=new Map();
 for(const rows of sources)for(const r of Array.isArray(rows)?rows:[]){
  const issue=String(r?.issue??""),num=String(r?.num??""),date=String(r?.date??"");
  if (!/^\d{7}$/.test(issue)||!/^\d{3}$/.test(num)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.slice(0,4)!==issue.slice(0,4))continue;
  map.set(issue,{issue,date,num});
 }
 return [...map.values()].sort((a,b)=>b.issue.localeCompare(a.issue));
}
function fingerprint(rows){
 let h=2166136261;
 for(const r of rows){const s=r.issue+"|"+r.date+"|"+r.num+";";for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)}
 return rows.length+":"+(h>>>0).toString(16)
}
function directMap(rank,pairs){
 const pairSet=new Set(pairs),result={};
 const keys=[];
 for(let a=0;a<10;a++){keys.push(String(a));for(let b=a+1;b<10;b++)keys.push(String(a)+String(b))}
 for(const key of keys){
  let list;
  if(key.length===1){
   // Each selected double pair contributes its best exact positional permutation,
   // after adding the required anchor digit. Ten different pairs yield ten different multisets.
   list=pairs.map(p=>{const target=[...p,key].sort().join("");return rank.find(n=>[...n].sort().join("")===target)});
  }else{
   // Both supplied anchors must be present. A triple must be built by adding
   // one of those anchors to an actual selected pair; score with the same deterministic weights.
   list=rank.filter(num=>[...key].every(d=>num.includes(d))&&[...num].some((digit,i)=>key.includes(digit)&&pairSet.has([...num].filter((_,j)=>i!==j).sort().join("")))).slice(0,10);
  }
  if(list.length!==10||list.some(n=>!/^\d{3}$/.test(n))||new Set(list).size!==10)throw Error("direct candidate invariant "+key);
  result[key]=list;
 }
 return result;
}
function withDirect(rows,report){
 const data=mergeRows(rows),p=engine.predict(data,data[0]?.num,null,true);
 if(p.error)throw Error(p.error);
 return {...report,directVersion:DIRECT_VERSION,directByAnchor:directMap(p.directRank,report.pairs)};
}
function makeReport(rows){
 const data=mergeRows(rows);if(!data.length)throw Error("empty history");
 const p=engine.predict(data,data[0].num,null,true);
 if(p.error)throw Error(p.error);
 const bt=engine.backtest(data,null,500);
 const pairs=[...p.pairPrimary,...p.pairBackup];
 if(pairs.length!==10||new Set(pairs).size!==10||engine.pairBaseline(pairs)!==0.492)throw Error("coverage invariant");
 const fixed=data.slice(0,500).filter(r=>engine.pairs(r.num).some(a=>STATIC_CONTROL.includes(a))).length;
 return {version:MODEL_VERSION,key:fingerprint(data),latest:data[0],count:data.length,training:p.n,pairs,coverage:engine.pairBaseline(pairs),backtest:{n:bt.n,hits:bt.pairAnyHits,baseline:bt.pairAnyExpected},staticControl:{n:Math.min(data.length,500),hits:fixed,coverage:0.492},directVersion:DIRECT_VERSION,directByAnchor:directMap(p.directRank,pairs)}
}
module.exports={engine,mergeRows,fingerprint,makeReport,withDirect,DIRECT_VERSION,MODEL_VERSION};

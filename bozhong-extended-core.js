/* Independent implementation of public numerical definitions. */
(function(root){
"use strict";
const tail=n=>((n%10)+10)%10, sum=a=>a.reduce((s,x)=>s+x,0), digits=n=>[...n].map(Number), valid=n=>typeof n==="string"&&/^\d{3}$/.test(n);
const pairs=[[0,1],[0,2],[1,2]], names=["百十","百个","十个"], primes=[1,2,3,5,7];
const metrics=(a)=>[a,[...a].sort((x,y)=>x-y),pairs.map(([i,j])=>tail(a[i]+a[j])),pairs.map(([i,j])=>Math.abs(a[i]-a[j])),pairs.map(([i,j])=>tail(a[i]-a[j]))];
function calculate(num,n=3){
 if(!valid(num)||!Number.isInteger(n)||n<2||n>9)return null;
 const a=digits(num),[A,B,C]=a,H=sum(a),[X,Z,D]=[...a].sort((x,y)=>x-y),K=D-X,HW=tail(H);
 const [_,__,he,span,diff]=metrics(a),product=pairs.map(([i,j])=>a[i]*a[j]),code=a.map(x=>x%5);
 const set=new Set(a),adj=(x,y)=>Math.min(Math.abs(x-y),10-Math.abs(x-y))===1;
 let shape=set.size===1?"豹子":set.size===2?"组三":(pairs.filter(([i,j])=>adj(a[i],a[j])).length===2?"顺子":pairs.some(([i,j])=>adj(a[i],a[j]))?"半顺":"杂六");
 const groups=[
  {title:"基础数字与形态",items:[
   ["和值","A+B+C",H],["和尾","H mod 10",HW],["跨度","D−X",K],["平均值","round(H/3)",Math.round(H/3)],["整号除3余数","I mod 3",Number(num)%3],
   ["AC值","三个两位跨去重后计数",new Set(span).size],["最大号","max(A,B,C)",D],["中间号","排序第二位",Z],["最小号","min(A,B,C)",X],["最小间距","min(三个两位跨)",Math.min(...span)],["乘积尾","(A×B×C) mod 10",tail(A*B*C)],["形态","按重复数字及循环相邻分类",shape]]},
  {title:"1D与位积和",items:[
   ["常规1D","||A−B|−|B−C||",Math.abs(Math.abs(A-B)-Math.abs(B-C))],["双差1D","(A−2B+C) mod 10",tail(A-2*B+C)],["双和1D","(A+2B+C) mod 10",tail(A+2*B+C)],["积尾和","AB尾+AC尾+BC尾",sum(product.map(tail))],["位积和","A+2B+3C",A+2*B+3*C],["反位积和","3A+2B+C",3*A+2*B+C],["平均位积和","(位积和+反位积和)/2",2*H]]},
  {title:"两位关系（同一期）",items:pairs.flatMap(([i,j],k)=>[[names[k]+"和","两位相加",a[i]+a[j]],[names[k]+"合","两位和取尾",he[k]],[names[k]+"跨","两位相减取绝对值",span[k]],[names[k]+"差","前位−后位，借位取尾",diff[k]],[names[k]+"积尾","两位相乘取尾",tail(product[k])]])},
  {title:"数字分组与余数",items:[
   ["奇码和","奇数之和",sum(a.filter(x=>x%2))],["偶码和","偶数之和",sum(a.filter(x=>x%2===0))],["大码和","5–9之和",sum(a.filter(x=>x>=5))],["小码和","0–4之和",sum(a.filter(x=>x<5))],["质码和（博众约定）","1、2、3、5、7之和",sum(a.filter(x=>primes.includes(x)))],["合码和（博众约定）","0、4、6、8、9之和",sum(a.filter(x=>!primes.includes(x)))],
   ["除"+n+"余数和","A%N+B%N+C%N",sum(a.map(x=>x%n))],["012路","各位除3余数",a.map(x=>x%3).join("")],["奇偶比","奇数个数:偶数个数",a.filter(x=>x%2).length+":"+a.filter(x=>x%2===0).length],["大小比","5–9个数:0–4个数",a.filter(x=>x>=5).length+":"+a.filter(x=>x<5).length]]},
  {title:"对子码与公式示例",items:[["对子码","各位 mod 5（05/16/27/38/49）",code.join("")],["对子码和值","对子码三位相加",sum(code)],["对子码和尾","对子码和值 mod 10",tail(sum(code))],["对子码跨度","最大对子码−最小对子码",Math.max(...code)-Math.min(...code)],["百位大小分区","A>4 为1，否则0",Number(A>4)],["和尾+跨度取尾","(HW+K)%10",tail(HW+K)],["和值分段（按示例表达式）","H>20 为3；H<10 为1；否则2",H>20?3:H<10?1:2]]}
 ];
 return {num,groups};
}
function normalize(raw){const m=new Map();for(const r of raw||[]){if(/^\d{7}$/.test(String(r.issue))&&valid(String(r.num)))m.set(String(r.issue),{issue:String(r.issue),num:String(r.num)});}return [...m.values()].sort((a,b)=>a.issue.localeCompare(b.issue));}
function history(num,raw,before=null){
 if(!valid(num))return null;
 const rows=normalize(raw).filter(r=>!before||r.issue<before);
 if(!rows.length)return null;
 const a=digits(num),groups=metrics(a);
 // Separate positional histories and any-position histories; count all elapsed known draws, not post-cutoff draws.
 const latest=Array.from({length:5},()=>Array.from({length:3},()=>Array(10).fill(-1)));
 const any=Array.from({length:4},()=>Array(10).fill(-1)); // digit, pair-tail, pair-span, pair-difference
 rows.forEach((r,i)=>{const g=metrics(digits(r.num));g.forEach((vals,k)=>vals.forEach((v,j)=>latest[k][j][v]=i));[g[0],g[2],g[3],g[4]].forEach((vals,k)=>vals.forEach(v=>any[k][v]=i));});
 function miss(last){return {n:last<0?rows.length:rows.length-1-last,known:last>=0};}
 const aggregate=(vals)=>({n:sum(vals.map(v=>v.n)),known:vals.every(v=>v.known)});
 const fmt=v=>(v.known?"":"≥")+v.n;
 const titles=["定位","组选（排序三位）","两位合","两位跨","两位差"];
 const labelPairs=[["百十","百个","十个"],["小中","小大","中大"],["合12","合13","合23"],["跨12","跨13","跨23"],["差12","差13","差23"]];
 const items=[];
 groups.forEach((values,k)=>{
  const parts=values.map((v,j)=>miss(latest[k][j][v]));
  items.push([titles[k]+"遗漏和","三项遗漏相加",fmt(aggregate(parts))]);
  // 12/13/23 refer to first/second/third component, pairs in the displayed order.
  pairs.forEach(([i,j],q)=>items.push([titles[k]+" · "+labelPairs[k][q],"第"+(i+1)+"项+第"+(j+1)+"项",fmt(aggregate([parts[i],parts[j]]))]));
 });
 [groups[0],groups[2],groups[3],groups[4]].forEach((values,k)=>items.push([["胆码综合","任意合综合","任意跨综合","任意差综合"][k],"不分位置的三项遗漏相加（重复值按项计）",fmt(aggregate(values.map(v=>miss(any[k][v]))))]));
 const prev=digits(rows.at(-1).num),prev2=rows.length>1?digits(rows.at(-2).num):null;
 const old=new Set(prev),old2=new Set(prev2||[]),adj=(x,y)=>Math.min(Math.abs(x-y),10-Math.abs(x-y))===1;
 const freq=Array(10).fill(0);rows.slice(-7).forEach(r=>digits(r.num).forEach(x=>freq[x]++));
 const contextual=[["合值跨度","|本期和尾−上期和尾|",Math.abs(tail(sum(a))-tail(sum(prev)))],["正向偏移","本期各位−上期各位，借位取尾",a.map((x,i)=>tail(x-prev[i])).join("")],["反向偏移","上期各位−本期各位，借位取尾",a.map((x,i)=>tail(prev[i]-x)).join("")],["邻孤传","先传、再循环邻、再孤",a.map(x=>old.has(x)?"传":prev.some(y=>adj(x,y))?"邻":"孤").join("")],["复隔中","先复、再隔、再中",prev2?a.map(x=>old.has(x)?"复":old2.has(x)?"隔":"中").join(""):"历史不足"],["冷温热","前7期逐位次数：<2冷、=2温、>2热",rows.length>=7?a.map(x=>freq[x]<2?"冷":freq[x]===2?"温":"热").join(""):"历史不足"]];
 return{cutoff:rows.at(-1).issue,periods:rows.length,items,contextual};
}
const api={calculate,history,normalize};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.BozhongPublicExtended=api;
})(typeof globalThis!=="undefined"?globalThis:this);
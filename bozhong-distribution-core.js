/* 博众图表：独立公开统计实现，不依赖预测模块。 */
(function(root){
"use strict";
const digits=Array.from({length:10},(_,i)=>i);
const modes={
 position:{label:"定位",groups:["百位","十位","个位"],desc:"百、十、个位分别统计原始数字。"},
 group:{label:"组选",groups:["组选（不分位置）"],desc:"同一期同一数字只计一次，组三、豹子不重复计数。"},
 sum:{label:"位合",groups:["百位合","十位合","个位合"],desc:"本期与上期同位置数字相加取个位：(本期+上期)%10。"},
 span:{label:"位跨",groups:["百位跨","十位跨","个位跨"],desc:"本期与上期同位置数字之差的绝对值。"},
 diff:{label:"位差",groups:["百位差","十位差","个位差"],desc:"本期减上期同位置，负数加10，取0–9有向差。"}
};
function normalize(input){
 const unique=new Map();
 for(const row of input||[]){
  const issue=String(row.issue??""); const num=String(row.num??"");
  if(/^\d{7}$/.test(issue)&&/^\d{3}$/.test(num)) unique.set(issue,{issue,num,date:String(row.date??"")});
 }
 return [...unique.values()].sort((a,b)=>a.issue.localeCompare(b.issue));
}
function values(row,prev,mode){
 if(!row)return null;
 const a=[...row.num].map(Number);
 if(mode==="position")return a.map(x=>[x]);
 if(mode==="group")return [[...new Set(a)]];
 if(!prev)return null;
 const b=[...prev.num].map(Number);
 return a.map((x,i)=>[mode==="sum"?(x+b[i])%10:mode==="span"?Math.abs(x-b[i]):(x-b[i]+10)%10]);
}
function calculate(rows,start,end,mode="position",repeat=false){
 const m=modes[mode]; if(!m)throw Error("未知模式");
 const n=m.groups.length*10;
 const stats=Array.from({length:n},()=>({count:0,streak:0,maxStreak:0,miss:0,maxMiss:0}));
 const total=Array(n).fill(0), seen=Array(n).fill(false);
 const output=[]; const allHits=[]; let prior=null;
 for(let i=0;i<=end&&i<rows.length;i++){
  const v=values(rows[i],rows[i-1],mode);
  const valid=!!v&&(!repeat||!!prior);
  const hits=valid?Array.from({length:n},(_,j)=>{
   const g=Math.floor(j/10),d=j%10;
   return v[g].includes(d)&&(!repeat||prior[g].includes(d));
  }):null;
  prior=v;
  if(hits){
   for(let j=0;j<n;j++){
    if(hits[j]){total[j]=0;seen[j]=true;}else total[j]++;
    if(i>=start){const s=stats[j];if(hits[j]){s.count++;s.streak++;s.maxStreak=Math.max(s.maxStreak,s.streak);s.miss=0;}else{s.streak=0;s.miss++;s.maxMiss=Math.max(s.maxMiss,s.miss);}}
   }
   allHits.push(hits); if(allHits.length>100)allHits.shift();
  }
  if(i>=start)output.push({...rows[i],cells:hits?hits.map((hit,j)=>({hit,miss:total[j],known:seen[j]})):null});
 }
 const heat=m.groups.map((_,g)=>digits.map(d=>({digit:d,count:allHits.reduce((sum,h)=>sum+Number(h[g*10+d]),0)})).sort((a,b)=>b.count-a.count||a.digit-b.digit));
 return {rows:output,stats,heat,heatPeriods:allHits.length,groups:m.groups};
}
function shift(start,end,offset,length){
 const size=end-start+1;
 const nextStart=Math.max(0,Math.min(length-size,start+offset));
 return [nextStart,nextStart+size-1];
}
const api={modes,normalize,values,calculate,shift};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
else root.BozhongDistribution=api;
})(typeof globalThis!=="undefined"?globalThis:this);

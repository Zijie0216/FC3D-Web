const assert=require('node:assert/strict');
global.crypto=require('node:crypto').webcrypto;
const lab=require('./probability-lab');
(async()=>{
const {cfg,space,stats,samples,choose}=lab;
assert.equal(space(cfg.fc3d),1000);assert.equal(space(cfg.pl5),100000);
assert.equal(space(cfg.dlt),21425712);assert.equal(space(cfg.ssq),17721088);
const rows=Array.from({length:30},(_,i)=>({issue:String(2026301+i),date:'2026-11-01',num:String(i).padStart(3,'0')}));
const st=stats(cfg.fc3d,rows);assert.equal(st.n,30);assert.equal(st.h,30);assert.equal(st.q,1);assert(st.tail<1e-20);assert(Number.isFinite(st.mp.eig[0]));
for(const [key,g] of Object.entries(cfg)){
 const s=await samples(key,'2026347',5),s2=await samples(key,'2026347',5),s3=await samples(key,'2026348',5);
 assert.equal(new Set(s).size,5);assert.deepEqual(s,s2);assert.notDeepEqual(s,s3);
 for(const x of s){
 if(g.digits)assert(new RegExp('^\\d{'+g.digits+'}$').test(x));
 else {const [a,b]=x.split(' + ').map(s=>s.split(' ').map(Number));assert.equal(new Set(a).size,g.k);assert.equal(new Set(b).size,g.m);assert(a.every(x=>x>=1&&x<=g.front));assert(b.every(x=>x>=1&&x<=g.back))}
 }
}
const data=require('./math-draws.json');for(const k of ['pl5','dlt','ssq']){const s=stats(cfg[k],data.games[k].draws);assert(s.n>=20);assert(Number.isFinite(s.mean));assert(s.kl.every(Number.isFinite));}
console.log('all five game formats, exact sample spaces, stable five examples, metrics and real histories passed');
})().catch(e=>{console.error(e);process.exit(1)})

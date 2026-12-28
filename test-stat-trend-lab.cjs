const assert=require('node:assert/strict'),st=require('./stat-trend-lab.js'),ind=require('./stat-draws.json');
for(const [key,g] of Object.entries(st.cfg)){
 const rows=st.clean(g,ind.games[key].draws);assert(rows.length>=15);
 const codes=st.rankedExamples(g,rows,100);assert.equal(new Set(codes).size,5);
 for(const z of st.zones(g,true)){const model=st.modelZone(z,rows,100);assert.equal(model.length,z.n);assert(Math.abs(model.reduce((s,r)=>s+r.rate,0)-(z.overall?1:z.k))<1e-7);assert(model.every(r=>r.rate>0&&r.rate<1&&r.gap>=0))}
 for(const code of codes){if(g.digits)assert(new RegExp('^\\d{'+g.digits+'}$').test(code));else{const [a,b]=code.split(' + ').map(s=>s.split(' ').map(Number));assert.equal(new Set(a).size,g.k);assert.equal(new Set(b).size,g.m);assert(a.every(x=>x>=1&&x<=g.front)&&b.every(x=>x>=1&&x<=g.back));}}
 const evalr=st.evaluate(g,rows,100);assert(evalr.n>=1&&evalr.n<=50&&Number.isFinite(evalr.model));assert.equal(evalr.expected,evalr.n*5/st.space(g));
 const audit=st.overlapAudit(g,rows,100);assert.deepEqual(audit.current,codes);assert.equal(audit.prior[0].issue,rows[1].issue);
 console.log(key,rows.length,"Brier",evalr.model.toFixed(6),"uniform",evalr.uniform.toFixed(6),"five valid",codes.length,"prior overlap",audit.prior.map(x=>x.overlap));
}
const fixture=Array.from({length:20},(_,i)=>({issue:String(2026350-i),date:'2026-12-01',num:'123'}));assert.equal(st.rankedExamples(st.cfg.fc3d,fixture,20)[0],'123');assert.equal(st.evaluate(st.cfg.fc3d,fixture,20).hit,5);
console.log("Independent source, five game formats, Bayesian/decay/conditional model, normalized marginals and chronological validation passed");

const assert=require('node:assert/strict');
const lab=require('./probability-lab.js'),st=require('./stat-trend-lab.js');
const src=require('./math-draws.json');
const data={fc3d:require('./draws.json').draws,pl3:require('./pl3-draws.json').draws,pl5:src.games.pl5.draws,dlt:src.games.dlt.draws,ssq:src.games.ssq.draws};
for(const [key,g] of Object.entries(lab.cfg)){
 const rows=lab.clean(g,data[key]),z=st.zones(g);
 assert(rows.length>=15,key);const results=st.rankedExamples(g,rows,100);
 assert.equal(new Set(results).size,5,key);
 const audit=st.overlapAudit(g,rows,100);assert.deepEqual(audit.current,results);assert.equal(audit.prior[0].issue,rows[1].issue);assert.equal(audit.prior[1].issue,rows[2].issue);assert(audit.prior.every(x=>x.overlap>=0&&x.overlap<=5));
 for(const zone of z){
  const model=st.modelZone(zone,rows,100);
  assert.equal(model.length,zone.n);
  assert(Math.abs(model.reduce((s,r)=>s+r.rate,0)-zone.k)<1e-7,key+' probabilities sum');
  assert(model.every(r=>r.rate>0&&r.rate<1&&r.gap>=0&&r.n10<=r.n30&&r.n30<=r.nall));
 }
 for(const result of results){
  if(g.digits)assert(new RegExp('^\\d{'+g.digits+'}$').test(result));
  else {let [f,b]=result.split(' + ').map(x=>x.split(' ').map(Number));assert.equal(new Set(f).size,g.k);assert.equal(new Set(b).size,g.m);assert(f.every(v=>v>=1&&v<=g.front));assert(b.every(v=>v>=1&&v<=g.back));}
 }
 const b=st.evaluate(g,rows,100);assert(b&&b.n<=50&&b.n>=1&&Number.isFinite(b.model)&&b.expected===b.n*5/lab.space(g));
 assert(b.model>=0&&b.uniform>=0&&b.hit>=0&&b.hit<=b.n);
 console.log(key,rows.length,'held out',b.n,'model Brier',b.model.toFixed(6),'uniform',b.uniform.toFixed(6),'groups',results.length);
}
const fixture=Array.from({length:20},(_,i)=>({issue:String(2026320+i),date:"2026-12-01",num:"123"}));
assert.equal(st.rankedExamples(lab.cfg.fc3d,fixture,20)[0],"123");
assert(st.evaluate(lab.cfg.fc3d,fixture,20).hit===5);
const one=st.modelZone(st.zones(lab.cfg.fc3d,true)[0],fixture,20);assert.equal(one[1].n10,10);assert.equal(one[0].censored,true);
console.log('trend calculations, exact five formats, probability sums, chronological validation and leading zero fixtures passed');

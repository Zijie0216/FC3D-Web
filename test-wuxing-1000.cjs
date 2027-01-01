const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),M=require('./wuxing-1000.js'),h=require('./double-fly-history.json');
const pool=Array.from({length:1000},(_,i)=>String(i).padStart(3,'0'));
const exact=(num,p)=>[...new Set(p)].every(x=>[...num].filter(d=>d===x).length>=[...p].filter(d=>d===x).length);
assert.equal(Object.keys(M.base.pair).length,55);
for(const [p,n] of Object.entries(M.base.pair)){assert.equal(n,pool.filter(x=>exact(x,p)).length);assert.equal(n,p[0]===p[1]?28:54)}
(async()=>{
 for(const [game,rows] of Object.entries(h.games)){
  assert.ok(rows.length>=1301);
  for(const a of M.D){
   const p=M.predict(rows,a);assert.equal(p.seed,rows[0].num);assert.equal(p.anchorCoverage,271);assert.equal(p.comparisonTraining,1000);
   assert.equal(p.doubles.length,10);assert.equal(p.testedPossibilities,1000);assert.equal(new Set(p.doubles.map(x=>x.num)).size,10);
   assert.equal(p.selectedCoverage,pool.filter(x=>p.selected.some(pair=>exact(x,pair))).length);
   assert.equal(p.picks.length,10);assert.equal(new Set(p.picks.map(x=>x.num)).size,10);assert.equal(p.selected.length,1);assert.notEqual(p.companion,a);assert.equal(p.selectedCoverage,54);
   assert.ok(p.picks.every(x=>[...x.fly,a].sort().join('')===[...x.num].sort().join('')&&exact(x.num,x.pair)&&p.selected.includes(x.pair)));
   assert.deepEqual(p,M.predict([...rows].reverse(),a));
   const counts=M.historyPairs(rows,a);assert.equal(counts.n,1000);
   for(const [pair,v] of Object.entries(counts.counts))assert.equal(v,rows.slice(0,1000).filter(r=>exact(r.num,pair)).length);
   // Independent full 000–999 inclusion check for every candidate before ranking the selected double anchor.
   for(const c of p.doubles){assert.equal(c.tested,1000);assert.equal(c.verified,true);assert.equal(c.observedTotal,1000);assert.equal(c.observedHits,counts.counts[c.num]);assert.deepEqual(c.matches,pool.filter(x=>exact(x,c.num)));assert.equal(c.coverage,c.matches.length);}
   const best=p.doubles.filter(c=>c.companion!==a).sort((x,y)=>y.score-x.score||x.num.localeCompare(y.num))[0];
   assert.equal(p.selected[0],best.num);assert.ok(p.picks.every(x=>best.matches.includes(x.num)));
   console.log("1000 注双胆样本",game,a,"10 candidate pairs verified; selected",best.num,"matched",best.coverage,"history",best.observedHits);

   const r=await M.backtest(rows,a,1000);assert.equal(r.n,1000);
   assert.ok(r.directHits<=r.groupHits&&r.directHits<=r.doubleHits&&r.doubleHits<=r.danHits);
   console.log(game,a,r.danHits,r.doubleHits,r.directHits,r.groupHits,r.n,r.doubleExpected.toFixed(2));
  }
 }
 const rows=h.games.fc3d,bt=await M.backtest(rows,'0',30);
 let direct=0,double=0,group=0;
 for(let i=0;i<30;i++){const p=M.predict(rows.slice(i+1),'0');const n=rows[i].num;direct+=Number(p.picks.some(x=>x.num===n));double+=Number(p.selected.some(x=>exact(n,x)));group+=Number(p.picks.some(x=>[...x.num].sort().join('')===[...n].sort().join('')));}
 assert.deepEqual([bt.directHits,bt.doubleHits,bt.groupHits],[direct,double,group]);
 // Execute the real UI in a controlled DOM fixture using the published archive.
 const elems=new Map(),el=id=>{if(!elems.has(id))elems.set(id,{value:'',innerHTML:'',textContent:'',disabled:false,events:{},addEventListener(k,f){this.events[k]=f}});return elems.get(id)};
 el('wuxing-new-game').value='fc3d';el('wuxing-new-dan').value='0';
 const events={},ctx=vm.createContext({document:{getElementById:el,addEventListener(){}},window:{addEventListener(k,f){events[k]=f}},location:{hash:'#wuxing-new'},draws:rows.slice(0,50),fetch:async()=>({ok:true,json:async()=>h}),setInterval(){},setTimeout,console});
 vm.runInContext(fs.readFileSync('direct-format.js','utf8'),ctx);vm.runInContext(fs.readFileSync('wuxing-1000.js','utf8'),ctx);
 await new Promise(r=>setTimeout(r,100));
 assert.equal(el("wuxing-new-last").value,rows[0].issue+"期 "+rows[0].num);
 assert.match(el('wuxing-1000-result').innerHTML,/适配独胆/);
 assert.match(el('wuxing-1000-result').innerHTML,/适配双胆/);
 assert.match(el('wuxing-1000-result').innerHTML,/复制10组直选/);
 assert.doesNotMatch(el('wuxing-1000-result').innerHTML,/1000注|回测|旧版|理论覆盖/);
 el('wuxing-new-dan').value='9';el('wuxing-new-dan').events.input();assert.match(el('wuxing-1000-result').innerHTML,/适配双胆/);
 el('wuxing-new-dan').value='x';el('wuxing-new-dan').events.input();assert.match(el('wuxing-1000-result').textContent,/请输入/);
 el('wuxing-new-game').value='pl3';el('wuxing-new-dan').value='0';el('wuxing-new-game').events.change();
 await new Promise(r=>setTimeout(r,100));
 assert.equal(el('wuxing-new-last').value,h.games.pl3[0].issue+'期 '+h.games.pl3[0].num);
 assert.match(el('wuxing-1000-result').innerHTML,/适配双胆/);
 const html=fs.readFileSync('index.html','utf8').match(/<section class="panel" id="wuxing-new"[\s\S]*?<\/section>/)[0];
 assert.doesNotMatch(html,/1000期历史回测|旧版12组|wuxing-run-triple|wuxing-1000-backtest/);
 assert.equal(M.predict(rows,'x'),null);
 console.log('Exhaustive double-dan enumeration, 20 x 1000 chronological tests, actual UI rendering, invalid input and 10-code copy passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

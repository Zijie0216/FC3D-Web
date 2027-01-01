const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const M=require("./bozhong-next.js"),D=require("./bozhong-distribution-core.js"),C=require("./bozhong-extended-core.js"),P=require("./bozhong-formula.js");
const j=require("./double-fly-history.json"),fmt=require("./direct-format.js");
assert.equal(M.forecast([]),null);
assert.equal(M.nextIssue({issue:"2026351",date:"2026-12-31"}),"2027001");
assert.equal(M.nextIssue({issue:"2027001",date:"2027-01-01"}),"2027002");
for(const g of ["fc3d","pl3"]){
 const a=D.normalize(j.games[g]),x=M.forecast(a);
 assert.equal(x.latest.issue,a.at(-1).issue);
 assert.equal(x.pool,1000);
 assert.equal(x.picks.length,10);
 assert.equal(new Set(x.picks.map(p=>p.num)).size,10);
 assert.ok(x.picks.every(p=>/^\d{3}$/.test(p.num)&&Number.isFinite(p.score)));
 assert.ok(x.picks.every((p,i)=>i===0||x.picks[i-1].score>=p.score));
 assert.deepEqual(x.featureCounts,{static:53,history:30,distribution:5});
 assert.deepEqual(M.forecast(a.slice(-200).reverse()),x);
 const prev=M.forecast(a.slice(0,-1));assert.equal(prev.latest.issue,a.at(-2).issue);
 assert.equal(prev.target,a.at(-1).issue);assert.notDeepEqual(prev.picks,x.picks);
 assert.equal(fmt.lines(x.picks.map(p=>p.num)).split("\n").length,2);
 assert.ok(fmt.lines(x.picks.map(p=>p.num)).split("\n").every(s=>s.split(" ").length===5));
 assert.ok(x.dan.count>=1);
 assert.equal(M.forecast(a,1),null);
}
// Exercise the actual authorized script entry point with a DOM/fetch test harness.
const html=fs.readFileSync("index.html","utf8"),sw=fs.readFileSync("sw.js","utf8");
assert.match(html,/<section class="panel" id="bozhong-formula"[\s\S]+?id="bz-next"/);
assert.ok(html.includes('src="./bozhong-next.js?v=1" type="application/x-fc3d-licensed"'));
assert.ok(sw.includes('"./bozhong-next.js?v=1"'));
const el=()=>({value:"",textContent:"",innerHTML:"",hidden:false,dataset:{},listeners:{},addEventListener(n,f){this.listeners[n]=f;}});
const elements=Object.fromEntries(["bozhong-formula","bozhong-game","bzlib-mod","bz-next","bz-next-result","bz-next-status","bz-next-refresh"].map(x=>[x,el()]));
elements["bozhong-game"].value="fc3d";elements["bzlib-mod"].value="3";
const events={},fakeWindow={addEventListener(n,f){events[n]=f;}};
let archive=structuredClone(j);
const context={BozhongPublicExtended:C,BozhongDistribution:D,calculateBozhongPublic:P,directFormat:fmt,document:{getElementById:id=>elements[id],hidden:false},window:fakeWindow,MutationObserver:class{observe(){}},setInterval(){},fetch:async()=>({ok:true,json:async()=>archive}),draws:[],publishedPl3:{draws:[]}};
vm.createContext(context);vm.runInContext(fs.readFileSync("bozhong-next.js","utf8"),context);
(async()=>{
 await new Promise(r=>setImmediate(r));
 assert.match(elements["bz-next-status"].textContent,/福彩3D.*下期/);
 assert.match(elements["bz-next-result"].innerHTML,/复制10组直选/);
 elements["bozhong-game"].value="pl3";elements["bozhong-game"].listeners.change();
 await new Promise(r=>setImmediate(r));assert.match(elements["bz-next-status"].textContent,/排列三.*下期/);
 const current=D.normalize(j.games.pl3).at(-1);
 context.publishedPl3.draws=[{issue:M.nextIssue(current),date:"2027-01-02",num:"001"}];
 events["fc3d:extras-updated"]();await new Promise(r=>setImmediate(r));
 assert.ok(elements["bz-next-status"].textContent.includes(M.nextIssue(current)+"期 001"));
 console.log("Bozhong next ranking, 1000 exact outcomes, 83 formula/history and 5 distribution modes, both games, two-row copy, cutoff, live update verified.");
})().catch(e=>{console.error(e);process.exitCode=1;});

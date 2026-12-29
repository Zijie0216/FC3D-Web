const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {lines,panel}=require("./direct-format.js");
const sample=Array.from({length:12},(_,i)=>String(i).padStart(3,"0"));
assert.equal(lines(sample),"000 001 002 003 004\n005 006 007 008 009\n010 011");
assert.equal(lines(["00000","00001","12345","98765","00009"]),"00000 00001 12345 98765 00009");
assert.equal(lines([]),"");assert.equal(panel([]),"");
assert.ok(panel(sample).includes(lines(sample)));
const read=f=>fs.readFileSync(f,"utf8"),html=read("index.html"),sw=read("sw.js"),css=read("style.css");
for(const match of html.matchAll(/(?:src|href)="(\.\/[^"]+\?v=\d+)"/g))assert.ok(sw.includes('"'+match[1]+'"'),"cache missing "+match[1]);
assert.ok(css.includes("repeat(5,minmax(0,1fr))!important"));
for(const [f,needle] of [
 ["app.js","directFormat.panel(picks.map(x=>x.s))"],["app.js","directFormat.panel(top.map(x=>x.s))"],
 ["next-demo.js","directFormat.panel(m.picks)"],["advanced.js","directFormat.panel(result.slice(0,60))"],
 ["advanced.js","directFormat.panel(consensus.slice(0,10))"],["analytics-extra.js","directFormat.lines(window.lastShrinkMatches||[])"],
 ["sum-riddle.js","directFormat.lines(sumNumbers)"],["wuxing-double-fly.js",'id==="wuxing-copy-direct"?directFormat.lines(a):a.join(" ")'],
 ["double-fly-lab.js","directFormat.lines(nums)"],["probability-lab.js",'cfg[keyEl.value].digits?directFormat.lines(copyList):copyList.join("\\n")'],
 ["stat-trend-lab.js",'cfg[gameEl.value].digits?directFormat.lines(copyNumbers):copyNumbers.join("\\n")']])assert.ok(read(f).includes(needle),f+" missing "+needle);
assert.ok(read("double-fly-lab.js").includes('r.pairs.join(" ")'));
function elem(){return {value:"",disabled:false,children:[],events:{},textContent:"",addEventListener(k,fn){this.events[k]=fn},replaceChildren(...children){this.children=children},append(...children){this.children.push(...children)},focus(){this.focused=true},select(){this.selected=true}}}
(async()=>{
 const cache=new Map(),get=id=>{if(!cache.has(id))cache.set(id,elem());return cache.get(id)};
 let clipboard="",reject=false;
 const doc={getElementById:get,createElement:elem,addEventListener(k,fn){this[k]=fn}};
 const navigator={clipboard:{writeText:async text=>{if(reject)throw Error("permission denied");clipboard=text}}};
 const ctx=vm.createContext({document:doc,navigator});
 vm.runInContext(read("direct-format.js"),ctx);
 vm.runInContext(read("sum-riddle.js"),ctx);
 get("sum-value").value="14";get("sum-span").value="";get("sum-run").events.click();
 const numbers=get("sum-number-grid").children.map(e=>e.textContent);
 assert.equal(numbers.length,75);assert.equal(get("sum-copy").disabled,false);
 await get("sum-copy").events.click();assert.equal(clipboard,lines(numbers));
 assert.equal(clipboard.split("\n").length,15);assert.ok(clipboard.split("\n").every(r=>r.split(" ").length===5));
 reject=true;await get("sum-copy").events.click();assert.equal(get("sum-copy-status").children[0].value,lines(numbers));assert.equal(get("sum-copy-status").children[0].selected,true);
 const field=elem(),status=elem();field.value=lines(sample);field.hidden=true;
 const b={parentElement:{querySelector:s=>s==="textarea"?field:status}},e={target:{closest:()=>b}};
 reject=false;await doc.click(e);assert.equal(clipboard,lines(sample));
 reject=true;await doc.click(e);assert.equal(field.selected,true);assert.equal(field.hidden,false);
 console.log("Five-column direct-number formatting: order, leading zeros, 3-/5-digit groups, partial row, actual sum calculator and copy/fallback passed; non-direct pair and lotto formats preserved.");
})().catch(e=>{console.error(e);process.exitCode=1});

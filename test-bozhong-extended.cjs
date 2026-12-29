const assert=require("node:assert/strict");
const C=require("./bozhong-extended-core.js");
const D=require("./bozhong-distribution-core.js");
const flatten=r=>Object.fromEntries(r.groups.flatMap(g=>g.items.map(([k,_,v])=>[k,v])));
const example=flatten(C.calculate("274"));
for(const [key,value] of Object.entries({"和值":13,"跨度":5,"平均值":4,"AC值":3,"乘积尾":6,"积尾和":20,"位积和":28,"反位积和":24,"平均位积和":26,"百十合":9,"百个跨":2,"百十差":5,"百个差":8,"十个合":1}))assert.equal(example[key],value,key);
const ex=flatten(C.calculate("463"));assert.equal(ex["常规1D"],1);assert.equal(ex["双差1D"],5);assert.equal(ex["双和1D"],9);
assert.equal(flatten(C.calculate("019"))["形态"],"顺子");
assert.equal(flatten(C.calculate("000"))["形态"],"豹子");
assert.equal(flatten(C.calculate("001"))["形态"],"组三");
assert.equal(flatten(C.calculate("549",4))["除4余数和"],2);
for(const bad of ["",null,12,"12","1000","abc"])assert.equal(C.calculate(bad),null);
const count={ac:[0,0,0,0],doubleDiff:Array(10).fill(0),doubleSum:Array(10).fill(0)};
for(let i=0;i<1000;i++){const r=C.calculate(String(i).padStart(3,"0"));assert.equal(r.groups.reduce((s,g)=>s+g.items.length,0),51);const x=flatten(r);count.ac[x["AC值"]]++;count.doubleDiff[x["双差1D"]]++;count.doubleSum[x["双和1D"]]++;assert.equal(x["位积和"]+x["反位积和"],4*x["和值"]);assert.equal(x["奇码和"]+x["偶码和"],x["和值"]);}
assert.deepEqual(count.ac,[0,10,390,600]);assert.deepEqual(count.doubleDiff,Array(10).fill(100));assert.deepEqual(count.doubleSum,Array(10).fill(100));
const raw=[{issue:"2026001",num:"274"},{issue:"2026002",num:"090"},{issue:"2026003",num:"272"},{issue:"2026004",num:"274"}];
const h=C.history("274",[...raw].reverse(),"2026004");
assert.equal(h.cutoff,"2026003");assert.equal(h.items.length,24);assert.equal(h.contextual.length,6);
assert.equal(h.items[0][2],"2");assert.equal(h.items[1][2],"0");assert.equal(h.items[2][2],"2");assert.equal(h.items[3][2],"2");
assert.deepEqual(C.history("274",raw,"2026004"),C.history("274",raw.slice(0,3)));assert.equal(C.history("274",raw,"2026001"),null);
assert.ok(C.history("999",raw,"2026004").items[0][2].startsWith("≥"));
const json=require("./double-fly-history.json");
for(const g of ["fc3d","pl3"]){
 const rows=C.normalize(json.games[g]);const target=rows.at(-1);const prior=rows.slice(0,-1);const result=C.history(target.num,rows,target.issue);
 let m=0;for(let j=0;j<3;j++){let k=prior.length-1;while(k>=0&&prior[k].num[j]!==target.num[j])k--;m+=prior.length-1-k;}
 assert.equal(result.items[0][2],String(m));assert.equal(result.cutoff,prior.at(-1).issue);
 for(const mode of Object.keys(D.modes)){const d=D.calculate(rows,rows.length-100,rows.length-1,mode);assert.equal(d.rows.length,100);assert.equal(d.stats.length,d.groups.length*10);}
}
console.log("51 public formula entries, official examples, 1000 exact outcomes, 24 omission sums, no future-data leakage and five-mode charts verified.");
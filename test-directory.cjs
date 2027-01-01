const assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('directory.js','utf8'),sw=fs.readFileSync('sw.js','utf8');
const crypto=require('node:crypto'),sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const oldPanel=html.match(/<section class="panel" id="wuxing-double-fly"[\s\S]*?<\/section>/)[0];
assert.equal(sha(oldPanel),"7322a3c49ad6713d040d45c73ee21ea4fe062ea187973656d2ca45360a87a75b","old panel must remain restored");
assert.equal(sha(fs.readFileSync('wuxing-double-fly.js')),"5978ab354bd0af845a6bb0c372f3bd1971bd478b7117edfee27897e7205e6f67","old calculator must remain restored");
const sections=[...html.matchAll(/<section\b[^>]*\bdata-view="([^"]+)"[^>]*>/g)].map(m=>m[1]);
const parseCards=s=>[...s.matchAll(/<button\b[^>]*\bclass="directory-card"[^>]*>/g)].map(m=>{const attrs=Object.fromEntries([...m[0].matchAll(/([\w-]+)="([^"]*)"/g)].map(a=>[a[1],a[2]]));return {open:attrs["data-open"],title:attrs["data-title"],parentGroup:attrs["data-parent-group"]}});
const defs=parseCards(html),primaryDefs=parseCards(html.match(/<section id="function-directory"[\s\S]*?<\/section>/)[0]);
const legacy=["next-demo","probability-lab","stat-trend-lab","latest","daily","gold","structure","charts","simulation","wuxing","dan","shrink","kill","stats","backtest","model","review","settings","riddle","bozhong"];
assert.equal(primaryDefs.length,17);
assert.equal(defs.length,25);
assert.deepEqual(primaryDefs.slice(0,2).map(({open,title})=>({open,title})),[{open:'wuxing',title:'双飞定胆'},{open:'double-fly-lab',title:'12胆定直'}]);
assert.equal(primaryDefs[2].open,'wuxing-new');
assert.ok(legacy.every(v=>defs.some(d=>d.open===v)));
assert.ok(html.includes('data-view="internal-only" aria-hidden="true" hidden><h2>组合观察</h2>'));
assert.ok(html.includes('id="insights"'));
const script=html.match(/<script src="(.\/directory\.js\?v=\d+)"/)[1];
assert.ok(sw.includes('"'+script+'"'));
function elem(dataset={}){return {dataset,hidden:false,ids:{},listeners:{},textContent:"",disabled:false,addEventListener(n,f){this.listeners[n]=f},setAttribute(k,v){this.ids[k]=v},click(){if(!this.disabled)this.listeners.click?.()}};}
const make=initial=>{
 const cards=defs.map(e=>elem(e));const primary=primaryDefs.map(d=>cards.find(c=>c.dataset.open===d.open));const panels=sections.map(view=>elem({view}));const dom=Object.fromEntries(["view-nav","view-title","back-to-directory","directory-prev","directory-next","directory-page-label"].map(id=>[id,elem()]));
 const main=elem({currentView:"home"}),events={};
 const document={getElementById:id=>dom[id],querySelector:s=>main,querySelectorAll:s=>s==="#function-directory .directory-card[data-open]"?primary:s===".directory-card[data-open]"?cards:s==="main [data-view]"?panels:[],title:""};
 let hash=initial;const location={get hash(){return hash},set hash(v){hash=v;events.hashchange?.()}},history={replaceState(_a,_b,v){hash=v}},window={addEventListener(n,f){events[n]=f},scrollTo(){}};
 new Function("document","window","location","history",js)(document,window,location,history);
 return {cards,primary,panels,dom,main,location};
};
const verify=(env,id)=>{
 assert.equal(env.main.dataset.currentView,id);
 for(const p of env.panels)assert.equal(p.hidden,!p.dataset.view.split(/\s+/).includes(id),id+" "+p.dataset.view);
 assert.ok(env.panels.some(p=>!p.hidden),"no visible panels "+id);
};
let env=make("#home");verify(env,"home");
assert.equal(env.dom["directory-page-label"].textContent,"第 1 / 2 页");
assert.equal(env.primary.filter(x=>!x.hidden).length,9);
env.dom["directory-next"].click();
assert.equal(env.primary.filter(x=>!x.hidden).length,8);
assert.equal(env.dom["directory-page-label"].textContent,"第 2 / 2 页");
const groups={"calc-menu":["structure","dan","shrink"],"trend-menu":["charts","stats"],"review-menu":["backtest","model","review"]};
for(const [group,ids] of Object.entries(groups))for(const id of ids){
 env=make("#home");
 env.cards.find(c=>c.dataset.open===group).click();verify(env,group);
 env.cards.find(c=>c.dataset.open===id).click();verify(env,id);
 assert.equal(env.location.hash,"#"+id);
 env.dom["back-to-directory"].click();verify(env,group);
 env.dom["back-to-directory"].click();verify(env,"home");
}
for(const d of defs){env=make("#"+d.open);verify(env,d.open);if(d.parentGroup){env.dom["back-to-directory"].click();verify(env,d.parentGroup);}}
env=make("#unknown");verify(env,"home");
console.log("Grouped app navigation, 17 primary cards, all 20 legacy routes and back navigation passed.");

const CACHE_NAME = "fc3d-shell-v70";
const SHELL = ["./", "./index.html", "./license.css?v=2", "./license.js?v=6", "./style.css?v=56", "./direct-format.js?v=1", "./sync-freshness.js?v=1", "./app.js?v=54", "./advanced.js?v=15", "./smart-dan.js?v=7", "./wuxing-double-fly.js?v=14", "./wuxing-1000.js?v=4", "./double-fly-lab.js?v=6", "./comprehensive-demo.js?v=1", "./next-demo.js?v=7", "./analytics-extra.js?v=11", "./sum-riddle.js?v=2", "./bozhong-formula.js?v=2", "./bozhong-extended.css?v=1", "./bozhong-extended-core.js?v=1", "./bozhong-extended.js?v=1", "./bozhong-distribution.css?v=1", "./bozhong-distribution-core.js?v=1", "./bozhong-distribution.js?v=1", "./bozhong-next.js?v=1", "./directory.js?v=3", "./probability-lab.js?v=3", "./stat-trend-lab.js?v=4", "./manifest.webmanifest", "./icon.svg"];
self.addEventListener("install", event => {
 event.waitUntil(caches.open(CACHE_NAME).then(cache => Promise.allSettled(SHELL.map(url=>cache.add(url)))).then(()=>self.skipWaiting()));
});
self.addEventListener("activate", event => {
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("fc3d-shell-")&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener("fetch", event => {
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin)return;
 const data=/\/(draws|sync-status|recommendations|simulations|simulations-v2|pl3-draws|simulation-history|pl3-demo-history|math-draws|stat-draws|double-fly-lab|double-fly-history|double-fly-prospective-summary)\.json$/.test(url.pathname);
 const page=req.mode==="navigate"||url.pathname.endsWith(".html")||url.pathname.endsWith("/");
 if(data||page){
  const key=data?url.origin+url.pathname:req;
  event.respondWith(fetch(req,{cache:"no-store"}).then(response=>{
   if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put(key,response.clone()));
   return response;
  }).catch(async()=>{
   const previous=await caches.match(key);
   if(previous&&!data)return previous;
   if(!data)return (await caches.match("./index.html"))||Response.error();
   // API outage must be visible; application owns and labels its verified cache.
   return new Response(JSON.stringify({error:"当前无法联网获取数据"}),{status:503,headers:{"Content-Type":"application/json"}});
  }));
  return;
 }
 event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(response=>{
  if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put(req,response.clone()));return response;
 })));
});

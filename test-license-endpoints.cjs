const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('license.js','utf8');
const endpoints=src.match(/const APIS=[^;]+;/)[0];
const network=src.slice(src.indexOf('class LicenseConnectionError'),src.indexOf('function cachedEnabled'));
function make(handler){
 const requests=[];
 const testFetch=async (endpoint,opts)=>{
  const body=JSON.parse(opts.body);
  requests.push({endpoint,action:body.action,nonce:body.nonce});
  return handler(endpoint,body,requests);
 };
 const call=new Function('fetch','crypto',endpoints+'\nlet activeAPI=APIS[0]; let device={id:"probe",pub:{x:"x",y:"y"},privateKey:{}}; const b64=()=>"mock-signature",te=new TextEncoder();\n'+network+'\nreturn call;')(testFetch,{subtle:{sign:async()=>new Uint8Array()}});
 return {call,requests};
}
const ok=(data={})=>({status:200,json:async()=>({ok:true,...data})});
const fail=()=>{throw new TypeError('network unavailable')};
const primary='https://wuxingsuangfei-auth.pages.dev/api',backup='https://fc3d-device-license.3866638381.workers.dev/api';
(async()=>{
 let t=make((e,b)=>e===primary?fail():ok(b.action==='challenge'?{nonce:'b'}:{role:'owner',enabled:true}));
 assert.equal((await t.call('status')).role,'owner');assert.deepEqual(t.requests.map(x=>x.endpoint),[primary,backup,backup]);
 await t.call('status');assert.equal(t.requests[3].endpoint,backup);
 t=make((e,b)=>b.action==='challenge'?ok({nonce:e===primary?'p':'b'}):e===primary?fail():ok({role:'member'}));
 assert.equal((await t.call('status')).role,'member');assert.equal(t.requests[3].nonce,'b');
 t=make((e,b)=>b.action==='challenge'?ok({nonce:'p'}):fail());
 await assert.rejects(t.call('generate'),/结果未确认/);assert.equal(t.requests.length,2);
 t=make((e,b)=>b.action==='challenge'?ok({nonce:'p'}):({status:403,json:async()=>({ok:false,error:'未授权'})}));
 await assert.rejects(t.call('status'),/未授权/);assert.equal(t.requests.length,2);
 t=make(()=>fail());await assert.rejects(t.call('status'),/连接失败/);assert.equal(t.requests.length,2);
 assert.match(src,/const STRICT=true/);assert.match(src,/verified\.role==="owner"\|\|verified\.role==="member"/);
 assert.match(src,/open\.hidden=verified\?\.role!=="owner"/);
 console.log('Authorization endpoint failover, fresh nonce, explicit denial, no replay of writes, fail closed passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});

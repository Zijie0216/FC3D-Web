const SITE="https://zijie0216.github.io";
const te=new TextEncoder();
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
const randomHex=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const b64d=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
const codeNumber=()=>{const max=4290000000;let x;do{x=crypto.getRandomValues(new Uint32Array(1))[0]}while(x>=max);return String(x%10000000).padStart(7,"0")};
const memberCode=()=>{const alphabet="23456789ABCDEFGHJKLMNPQRSTUVWXYZ";let s;do{const b=crypto.getRandomValues(new Uint8Array(10));s=[...b].map(x=>alphabet[x&31]).join("");}while(!/[0-9]/.test(s)||!/[A-Z]/.test(s));return s};
const pubOK=p=>p&&p.kty==="EC"&&p.crv==="P-256"&&/^[A-Za-z0-9_-]{43}$/.test(p.x)&&/^[A-Za-z0-9_-]{43}$/.test(p.y);
const keyID=async p=>hex(await crypto.subtle.digest("SHA-256",te.encode(p.x+"."+p.y)));
const resp=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","access-control-allow-origin":SITE,"access-control-allow-methods":"GET, POST, OPTIONS","access-control-allow-headers":"content-type","vary":"Origin"}});
async function mac(secret,value){const k=await crypto.subtle.importKey("raw",te.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return hex(await crypto.subtle.sign("HMAC",k,te.encode(value)))}
const allowed=["status","claim","generate","list","revoke","rotate","enable","disable"];
export class LicenseStore{
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;this.sql.exec(`CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS codes (hash TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, state TEXT NOT NULL, label TEXT NOT NULL, created INTEGER NOT NULL, bound TEXT, bound_at INTEGER);
 CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, role TEXT NOT NULL, active INTEGER NOT NULL, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS nonces (nonce TEXT PRIMARY KEY, device TEXT NOT NULL, expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS throttles (key TEXT PRIMARY KEY, bucket INTEGER NOT NULL, count INTEGER NOT NULL);`);}
 get(k){return this.sql.exec("SELECT value FROM meta WHERE key=?",k).toArray()[0]?.value}
 set(k,v){this.sql.exec("INSERT OR REPLACE INTO meta VALUES(?,?)",k,v)}
 dev(id){return this.sql.exec("SELECT * FROM devices WHERE id=?",id).toArray()[0]}
 state(id){const d=this.dev(id);return {ok:true,enabled:this.get("enabled")==="1",ownerReady:this.get("owner_ready")==="1",role:d?.active===1?d.role:"none",device:id.slice(0,12)}}
 rate(key,limit,period){const bucket=Math.floor(Date.now()/period);const r=this.sql.exec("INSERT INTO throttles VALUES(?,?,1) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN bucket=excluded.bucket THEN count+1 ELSE 1 END,bucket=excluded.bucket RETURNING count",key,bucket).toArray()[0];return r.count<=limit}
 cleanup(){this.sql.exec("DELETE FROM nonces WHERE expires<?",Date.now());this.sql.exec("DELETE FROM throttles WHERE bucket<?",Math.floor(Date.now()/600000)-144)}
 async mint(kind,label,ownerID){
  for(let tries=0;tries<160;tries++){
   const code=kind==="member"?memberCode():codeNumber(),hash=await mac(this.env.CODE_PEPPER,"code:"+code);
   if(this.dev(ownerID)?.role!=="owner"||this.dev(ownerID)?.active!==1)return {ok:false,error:"主设备已变更"};
   const id=randomHex(12),now=Date.now();
   const row=this.sql.exec("INSERT OR IGNORE INTO codes(hash,id,kind,state,label,created) VALUES(?,?,?,'unused',?,?) RETURNING id",hash,id,kind,label,now).toArray()[0];
   if(row)return {ok:true,code,id,kind};
  }
  return {ok:false,error:"授权码容量不足或生成冲突，请稍后联系管理员。"};
 }
 async fetch(req){
  if(!this.env.CODE_PEPPER||!/^\d{7}$/.test(this.env.OWNER_BOOTSTRAP||""))return resp({ok:false,error:"授权服务尚未配置"},503);
  const u=new URL(req.url);if(u.pathname==="/health")return resp({ok:true,service:"fc3d-license",version:1});
  let b;try{b=await req.json()}catch{return resp({ok:false,error:"请求格式无效"},400)}
  const p=b.pub;if(!pubOK(p))return resp({ok:false,error:"设备密钥无效"},400);
  const ip=await mac(this.env.CODE_PEPPER,"ip:"+(req.headers.get("CF-Connecting-IP")||"unknown")),id=await keyID(p);
  // Store only pseudonymous IP hashes; strict per-IP and per-device activation limits.
  if(b.action==="challenge"){
   this.cleanup();
   if(!this.rate("challenge:"+ip,240,600000))return resp({ok:false,error:"请求过多，请稍后重试"},429);
   const nonce=randomHex(24);this.sql.exec("INSERT INTO nonces VALUES(?,?,?)",nonce,id,Date.now()+120000);
   return resp({ok:true,nonce});
  }
  if(!allowed.includes(b.action)||!(/^[0-9a-f]{48}$/.test(b.nonce||""))||typeof b.sig!=="string"||b.sig.length>120)return resp({ok:false,error:"请求格式无效"},400);
  const code=typeof b.code==="string"?b.code:"",label=typeof b.label==="string"?b.label.slice(0,60):"",target=typeof b.target==="string"?b.target:"";
  const message=JSON.stringify([b.action,id,b.nonce,code,label,target]);
  try{
   const pub=await crypto.subtle.importKey("jwk",{kty:"EC",crv:"P-256",x:p.x,y:p.y,ext:true},{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
   if(!await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},pub,b64d(b.sig),te.encode(message)))return resp({ok:false,error:"设备验证失败"},401);
  }catch{return resp({ok:false,error:"设备验证失败"},401)}
  const consumed=this.sql.exec("DELETE FROM nonces WHERE nonce=? AND device=? AND expires>? RETURNING nonce",b.nonce,id,Date.now()).toArray()[0];
  if(!consumed)return resp({ok:false,error:"验证已过期，请重试"},401);
  if(b.action==="status")return resp(this.state(id));
  if(b.action==="claim"){
   if(!/^\d{7}$/.test(code)&&!(/^[A-Za-z0-9]{10}$/.test(code)&&/[A-Za-z]/.test(code)&&/[0-9]/.test(code)))return resp({ok:false,error:"请输入10位数字字母成员授权码，或7位主设备码"},400);
   if(!this.rate("claim-ip:"+ip,8,600000)||!this.rate("claim-device:"+id,8,600000)||!this.rate("claim-global",100,600000))return resp({ok:false,error:"验证次数过多，请10分钟后重试"},429);
   const hash=await mac(this.env.CODE_PEPPER,"code:"+code.toUpperCase()),bootstrap=await mac(this.env.CODE_PEPPER,"code:"+this.env.OWNER_BOOTSTRAP);
   // Synchronous transaction across code ownership, device role and owner state; never issue a used code again.
   const result=this.ctx.storage.transactionSync(()=>{
    if(!this.get("owner_ready")&&hash===bootstrap){
     const row=this.sql.exec("INSERT OR IGNORE INTO codes(hash,id,kind,state,label,created,bound,bound_at) VALUES(?,?, 'owner','bound','初始主设备',?,?,?) RETURNING id",hash,randomHex(12),Date.now(),id,Date.now()).toArray()[0];
     if(!row)return {ok:false,error:"授权码不可用"};
     this.sql.exec("INSERT OR REPLACE INTO devices VALUES(?, 'owner',1,?)",id,Date.now());this.set("owner_ready","1");return this.state(id);
    }
    const rec=this.sql.exec("SELECT * FROM codes WHERE hash=?",hash).toArray()[0];
    if(!rec||rec.state!=="unused")return {ok:false,error:"授权码无效、已使用或已撤销"};
    if(rec.kind==="owner_recovery"){
     this.sql.exec("UPDATE devices SET active=0 WHERE role='owner'");
     this.sql.exec("UPDATE codes SET state='revoked' WHERE kind IN ('owner','owner_recovery') AND state='bound'");
     this.sql.exec("INSERT OR REPLACE INTO devices VALUES(?, 'owner',1,?)",id,Date.now());
    }else{
     const active=this.dev(id);
     if(active?.active===1)return {ok:false,error:"此安装已授权，不需要另一个码"};
     if(rec.kind!=="member")return {ok:false,error:"授权码不可用"};
     this.sql.exec("INSERT OR REPLACE INTO devices VALUES(?, 'member',1,?)",id,Date.now());
    }
    this.sql.exec("UPDATE codes SET state='bound',bound=?,bound_at=? WHERE hash=? AND state='unused'",id,Date.now(),hash);
    return this.state(id);
   });
   return resp(result,result.ok?200:403);
  }
  const d=this.dev(id);if(d?.active!==1||d.role!=="owner")return resp({ok:false,error:"仅主设备可以管理授权"},403);
  if(b.action==="generate"){
   if(!this.rate("generate:"+id,100,600000))return resp({ok:false,error:"生成频率过高"},429);
   return resp(await this.mint("member",label||"授权设备",id));
  }
  if(b.action==="list"){
   return resp({ok:true,enabled:this.get("enabled")==="1",items:this.sql.exec("SELECT id,kind,state,label,created,bound_at,substr(bound,1,12) AS device FROM codes WHERE kind='member' ORDER BY created DESC LIMIT 500").toArray()});
  }
  if(b.action==="revoke"){
   const result=this.ctx.storage.transactionSync(()=>{
    const r=this.sql.exec("SELECT * FROM codes WHERE id=? AND kind='member'",target).toArray()[0];if(!r)return {ok:false,error:"未找到授权"};
    this.sql.exec("UPDATE codes SET state='revoked' WHERE id=?",target);
    if(r.state==="bound"&&r.bound)this.sql.exec("UPDATE devices SET active=0 WHERE id=? AND role='member'",r.bound);
    return {ok:true};
   });return resp(result,result.ok?200:404);
  }
  if(b.action==="rotate"){
   const r=await this.mint("owner_recovery","主设备恢复码",id);
   if(r.ok)this.sql.exec("UPDATE codes SET state='revoked' WHERE kind='owner_recovery' AND state='unused' AND id<>?",r.id);
   return resp(r);
  }
  if(b.action==="enable")this.set("enabled","1");
  if(b.action==="disable")this.set("enabled","0");
  return resp(this.state(id));
 }
}
export default {async fetch(req,env){const u=new URL(req.url);if(req.method==="OPTIONS")return resp({ok:true});if(req.method==="GET"&&u.pathname==="/health")return resp({ok:true,service:"fc3d-license",version:1});if(req.method!=="POST"||u.pathname!=="/api")return resp({ok:false,error:"Not found"},404);if(req.headers.get("Origin")!==SITE)return resp({ok:false,error:"Origin not permitted"},403);if(Number(req.headers.get("Content-Length")||0)>8192)return resp({ok:false,error:"Request too large"},413);return env.LICENSES.getByName("fc3d-license-v1").fetch(req);}};

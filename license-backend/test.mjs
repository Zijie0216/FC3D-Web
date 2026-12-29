import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import worker,{LicenseStore} from "./worker.mjs";
const db=new DatabaseSync(":memory:"); const sql={exec(q,...args){if(!args.length && q.includes("CREATE TABLE")){db.exec(q);return {toArray:()=>[]}} const st=db.prepare(q);let rows=[];if(/^SELECT/i.test(q)||/RETURNING/i.test(q))rows=st.all(...args);else st.run(...args);return {toArray:()=>rows}}};const ctx={storage:{sql,transactionSync(fn){db.exec("BEGIN IMMEDIATE");try{const r=fn();db.exec("COMMIT");return r}catch(e){db.exec("ROLLBACK");throw e}}}};const bind={CODE_PEPPER:"test-only-pepper-1234567890",OWNER_BOOTSTRAP:"0123456"};const store=new LicenseStore(ctx,bind);const env={...bind,LICENSES:{getByName:()=>store}};const te=new TextEncoder();
const hx=b=>Buffer.from(b).toString("hex");
async function device(){const kp=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);const pub=await crypto.subtle.exportKey("jwk",kp.publicKey);return {kp,pub,id:hx(await crypto.subtle.digest("SHA-256",te.encode(pub.x+"."+pub.y)))}}
async function post(b){const r=await worker.fetch(new Request("https://license.example/api",{method:"POST",headers:{origin:"https://zijie0216.github.io","content-type":"application/json","CF-Connecting-IP":"192.0.2.1"},body:JSON.stringify(b)}),env);return await r.json()}
async function call(d,action,code="",label="",target=""){const ch=await post({action:"challenge",pub:d.pub});assert(ch.ok);const msg=JSON.stringify([action,d.id,ch.nonce,code,label,target]);const sig=Buffer.from(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},d.kp.privateKey,te.encode(msg))).toString("base64url");return await post({action,pub:d.pub,nonce:ch.nonce,sig,code,label,target})}
try{
 const owner=await device(),second=await device(),third=await device(),newOwner=await device();
 assert.equal((await call(owner,"status")).enabled,false);
 assert.equal((await call(second,"generate")).ok,false);
 assert.equal((await call(owner,"claim","0123456")).role,"owner");
 assert.equal((await call(second,"claim","0123456")).ok,false);
 assert.equal((await call(owner,"enable")).enabled,true);
 const codes=new Set();let first;
 for(let i=0;i<40;i++){const a=await call(owner,"generate","","测试设备"+i);assert(a.ok);assert(/^[2-9A-HJ-NP-Z]{10}$/.test(a.code));assert(/[A-Z]/.test(a.code)&&/[0-9]/.test(a.code));assert(!codes.has(a.code));codes.add(a.code);if(!first)first=a;}
 const results=await Promise.all([call(second,"claim",first.code),call(third,"claim",first.code.toLowerCase())]);
 assert.equal(results.filter(x=>x.ok).length,1);
 const winner=results[0].ok?second:third,loser=results[0].ok?third:second;
 assert.equal((await call(winner,"status")).role,"member");assert.equal((await call(loser,"status")).role,"none");assert.equal((await call(winner,"generate")).ok,false);
 assert.equal((await call(owner,"revoke","","",first.id)).ok,true);assert.equal((await call(winner,"status")).role,"none");
 const list=await call(owner,"list");assert(list.ok);assert.equal(list.items.find(i=>i.id===first.id).state,"revoked");
 const rotate1=await call(owner,"rotate"),rotate2=await call(owner,"rotate");assert(rotate1.ok&&rotate2.ok&&rotate1.code!==rotate2.code&&!codes.has(rotate2.code));assert.equal((await call(newOwner,"claim",rotate1.code)).ok,false);
 assert.equal((await call(newOwner,"claim",rotate2.code)).role,"owner");assert.equal((await call(owner,"status")).role,"none");assert.equal((await call(owner,"generate")).ok,false);assert.equal((await call(newOwner,"status")).enabled,true);
 console.log("PASS: unique 40 codes, concurrent single claim, owner/admin permission, revocation, recovery rotation and staged enable.");
}finally{db.close()}
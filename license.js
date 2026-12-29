(function(){
"use strict";
const APIS=["https://wuxingsuangfei-auth.pages.dev/api","https://fc3d-device-license.3866638381.workers.dev/api"];
let activeAPI=APIS[0];
const STRICT=true; // Owner binding has been verified. Normal entrances now require an authorized installation.
const $=id=>document.getElementById(id),screen=$("lic-screen"),open=$("lic-open"),admin=$("lic-admin"),activate=$("lic-activate"),msg=$("lic-message"),close=$("lic-close");
const te=new TextEncoder(),hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join(""),b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
let device=null,verified=null,busy=false,loaded=false,loadingScripts=null,opened=false,recoveryCreated=false,connectionError="",pendingConfirm=null;
function dbOpen(){return new Promise((res,rej)=>{const r=indexedDB.open("fc3d-license-key",1);r.onupgradeneeded=()=>r.result.createObjectStore("keys");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
function read(db){return new Promise((res,rej)=>{const r=db.transaction("keys").objectStore("keys").get("main");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
function add(db,k){return new Promise((res,rej)=>{const tx=db.transaction("keys","readwrite");tx.objectStore("keys").add(k,"main");tx.oncomplete=res;tx.onabort=()=>rej(tx.error);tx.onerror=()=>rej(tx.error);});}
async function getDevice(){
 const db=await dbOpen();
 try{
  let k=await read(db);
  if(!k){const pair=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);const pub=await crypto.subtle.exportKey("jwk",pair.publicKey);try{await add(db,{privateKey:pair.privateKey,pub});}catch{}k=await read(db);}
  if(!k?.privateKey||!k.pub)throw Error("此浏览器无法安全保存设备密钥。");
  return {...k,id:hex(await crypto.subtle.digest("SHA-256",te.encode(k.pub.x+"."+k.pub.y)))};
 }finally{db.close();}
}
class LicenseConnectionError extends Error {}
async function post(endpoint,body){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  let r,value;
  try{r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store",signal:controller.signal});value=await r.json();}
  catch{throw new LicenseConnectionError("授权服务连接失败");}
  if(r.status>=500)throw new LicenseConnectionError("授权服务暂时不可用");
  if(!value||typeof value.ok!=="boolean")throw new LicenseConnectionError("授权服务返回异常");
  if(!value.ok)throw Error(value.error||"授权校验失败");
  return value;
 }finally{clearTimeout(timer);}
}
async function call(action,code="",label="",target=""){
 if(!device)device=await getDevice();
 const endpoints=[activeAPI,...APIS.filter(x=>x!==activeAPI)];
 let lastError;
 for(const endpoint of endpoints){
  let c;
  try{c=await post(endpoint,{action:"challenge",pub:device.pub});}
  catch(e){if(!(e instanceof LicenseConnectionError))throw e;lastError=e;continue;}
  const body=JSON.stringify([action,device.id,c.nonce,code,label,target]);
  const sig=b64(await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},device.privateKey,te.encode(body)));
  try{const result=await post(endpoint,{action,pub:device.pub,nonce:c.nonce,sig,code,label,target});activeAPI=endpoint;return result;}
  catch(e){
   if(!(e instanceof LicenseConnectionError))throw e;
   // A signed write may already have succeeded. Never replay it automatically.
   if(action!=="status"&&action!=="list")throw Error("授权操作结果未确认，请先重试联网校验或查看授权列表，勿重复提交。");
   lastError=e;
  }
 }
 throw lastError||new LicenseConnectionError("授权服务连接失败");
}
function cachedEnabled(){try{return localStorage.getItem("fc3d-license-enabled")==="1"}catch{return false}}
function cacheState(s){try{localStorage.setItem("fc3d-license-enabled",s.enabled?"1":"0")}catch{}}
function allowed(){return !!verified&&!verified.unverified&&(verified.role==="owner"||verified.role==="member");}
function mayClose(){return !!verified&&!verified.unverified&&(verified.role==="owner"||verified.role==="member");}
function askConfirm(text,button="确认操作"){if(pendingConfirm)return Promise.resolve(false);$("lic-confirm-text").textContent=text;$("lic-confirm-yes").textContent=button;$("lic-confirm").hidden=false;return new Promise(resolve=>{pendingConfirm=resolve;});}
function resolveConfirm(value){const fn=pendingConfirm;pendingConfirm=null;$("lic-confirm").hidden=true;if(fn)fn(value);}
function lock(text){document.body.classList.add("license-locked");screen.hidden=false;open.hidden=true;close.hidden=true;activate.hidden=false;admin.hidden=true;msg.textContent=text;}
async function loadApp(){
 if(loaded)return;
 if(!loadingScripts){
  const tags=Array.from(document.querySelectorAll('script[type="application/x-fc3d-licensed"]'));
  loadingScripts=Promise.all(tags.map(old=>new Promise((res,rej)=>{const script=document.createElement("script");script.async=false;script.src=old.getAttribute("src");script.onload=res;script.onerror=()=>rej(Error("应用资源加载失败，请重新打开APP"));document.body.appendChild(script);}))).then(()=>{loaded=true;if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});});
 }
 return loadingScripts;
}
async function unlock(forceClose=false){
 if(!loaded){document.body.classList.add("license-locked");msg.textContent="正在加载原有APP功能…";}
 try{await loadApp();document.body.classList.remove("license-locked");if(opened&&!forceClose){screen.hidden=false;open.hidden=true;close.hidden=!mayClose();document.body.classList.add("license-panel-open");return;}document.body.classList.remove("license-panel-open");screen.hidden=true;opened=false;open.hidden=verified?.role!=="owner";open.textContent="授权";}
 catch(e){lock(e.message);}
}
function display(s){verified=s;if(!s.unverified)cacheState(s);$("lic-device").textContent="本安装设备标识："+s.device;
 if(s.role==="owner"){admin.hidden=false;activate.hidden=true;close.hidden=!mayClose();msg.textContent="主设备已绑定 · 正常入口强制授权"+(s.enabled?"":"（后台开关待确认）");$("lic-enable").hidden=s.enabled;$("lic-disable").hidden=true;open.textContent="授权";}
 else{admin.hidden=true;activate.hidden=false;close.hidden=!mayClose();msg.textContent=s.role==="member"?"当前设备已授权。":"请输入主设备发放的10位数字字母授权码。";}
}
function keepPanel(){opened=true;screen.hidden=false;open.hidden=true;close.hidden=!mayClose();document.body.classList.add("license-panel-open");}
async function refresh(force=false){
 if(busy)return;
 busy=true;
 try{let s=await call("status");connectionError="";if(s.role==="owner"&&!s.enabled){try{const enabled=await call("enable");if(enabled.role==="owner"&&enabled.enabled)s=enabled;}catch{/* Preserve verified owner access; owner can manually retry the flag. */}}display(s);
  if(!allowed()){lock("当前设备未授权。请向主设备获取独立10位数字字母授权码。");}
  else if(opened){keepPanel();}
  else await unlock();
 }catch(e){
  connectionError=(e?.message==="此浏览器无法安全保存设备密钥。")?e.message:"授权后台暂时无法连接，请检查网络，再点重试联网校验。";
  if(!STRICT&&!cachedEnabled()){
   verified={enabled:false,role:"none",device:"未连接",unverified:true};
   if(opened){
    keepPanel();admin.hidden=true;activate.hidden=false;
    $("lic-device").textContent="设备授权尚未联网校验";
    msg.textContent=connectionError;
   }else await unlock();
  }else {verified=null;lock(connectionError);if(opened)keepPanel();}
 }finally{busy=false;}
}
function panel(){
 if(verified?.role!=="owner")return;
 keepPanel();
 if(!verified||verified.unverified){msg.textContent=connectionError||"正在校验授权服务，请稍候…";refresh(true);return;}
 display(verified);if(verified.role==="owner")list();
}
function hidePanel(){if(!mayClose())return;opened=false;document.body.classList.remove("license-panel-open");unlock(true);}
function showCode(code,kind){const out=$("lic-code-output");out.hidden=false;out.value=code;$("lic-code-label").textContent=kind+"（仅本次显示，复制后妥善保存）";$("lic-copy").hidden=false;}
async function list(){
 try{const r=await call("list");const box=$("lic-list");box.replaceChildren();
 if(!r.items.length){box.textContent="暂无成员授权";return;}
 for(const item of r.items){const row=document.createElement("div");row.className="lic-row";const t=document.createElement("span");
 t.textContent=item.label+" · "+({unused:"未使用",bound:"已绑定",revoked:"已撤销"}[item.state]||item.state)+" · "+new Date(item.created).toLocaleString("zh-CN")+(item.device?" · "+item.device:"");row.append(t);
 if(item.state!=="revoked"){const b=document.createElement("button");b.type="button";b.textContent="撤销";b.className="ghost";b.onclick=async()=>{if(!await askConfirm("确定撤销此授权？已绑定设备将在下次校验时被拒绝。","确认撤销"))return;try{await call("revoke","","",item.id);await list();}catch(e){msg.textContent=e.message;}};row.append(b);}box.append(row);}
 }catch(e){msg.textContent=e.message;}
}
async function action(type){
 if(busy){msg.textContent="正在联网校验，请稍候再点击。";return;}
 busy=true;try{
  if(type==="claim"){const code=$("lic-code").value.trim().toUpperCase();if(!/^\d{7}$/.test(code)&&!(/^[A-Z0-9]{10}$/.test(code)&&/[A-Z]/.test(code)&&/[0-9]/.test(code)))throw Error("请输入10位数字字母混合授权码，或7位主设备码");const s=await call("claim",code);$("lic-code").value="";display(s);if(s.role==="owner"){opened=true;screen.hidden=false;document.body.classList.add("license-panel-open");await list();}else{opened=false;document.body.classList.remove("license-panel-open");await unlock();}}
  if(type==="generate"){const r=await call("generate","",$("lic-label").value.trim().slice(0,60));showCode(r.code,"新成员授权码");$("lic-label").value="";await list();}
  if(type==="rotate"){if(!await askConfirm("生成新的主设备恢复码后，之前未使用的恢复码将失效。","确认更换"))return;const r=await call("rotate");recoveryCreated=true;showCode(r.code,"新主设备恢复码");}
  if(type==="enable"){if(!await askConfirm((!recoveryCreated?"建议先生成并妥善保存主设备恢复码。\n":"")+"启用后未授权的设备将不能通过原APP和网页的正常入口进入。","确认启用"))return;const state=await call("enable");if(state.role!=="owner"||!state.enabled)throw Error("服务端未确认启用，请重试");display(state);msg.textContent="访问授权已启用。";opened=false;await unlock(true);}
  if(type==="disable"){if(!await askConfirm("关闭后其他设备将无需授权即可进入。","确认关闭"))return;display(await call("disable"));}
 }catch(e){msg.textContent=e.message||"授权操作失败，请重试";}finally{busy=false;}
}
$("lic-confirm-yes").addEventListener("click",()=>resolveConfirm(true));$("lic-confirm-no").addEventListener("click",()=>resolveConfirm(false));
open.addEventListener("click",panel);close.addEventListener("click",hidePanel);
$("lic-code").addEventListener("focus",()=>{keepPanel();});
$("lic-code").addEventListener("input",()=>{keepPanel();});
$("lic-retry").addEventListener("click",()=>refresh(true));for(const type of ["claim","generate","rotate","enable","disable"])$("lic-"+type).addEventListener("click",()=>action(type));
$("lic-copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText($("lic-code-output").value);msg.textContent="授权码已复制。"}catch{$("lic-code-output").focus();$("lic-code-output").select();msg.textContent="请选择并复制授权码。"}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
setInterval(()=>{if(!document.hidden)refresh()},60000);
refresh();
})();
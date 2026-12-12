'use strict';
// This runs in an isolated world on an already-open VCRP service. The token stays
// in the origin; only scoped opaque event IDs leave it. No refresh or login here.
async function siteProbe(kind){
 const hosts={cad:'cad.playvcrp.com',bank:'bank.playvcrp.com'};
 if(location.protocol!=='https:'||location.hostname!==hosts[kind]||location.port||location.pathname!=='/')return {state:'inactive'};
 // Bank's unified login keeps its session in the existing CAD bridge, not Bank localStorage.
 const bridgeSession=()=>{const origin='https://cad.playvcrp.com',channel='vcrp-network-auth-v1';const frame=document.querySelector('iframe[title="VCRP authentication"][src="https://cad.playvcrp.com/network-auth/bridge"]');if(!frame?.contentWindow)return Promise.reject(Error('Bridge not open'));const id=crypto.randomUUID(),source=frame.contentWindow;return new Promise((resolve,reject)=>{let timer;const done=()=>{clearTimeout(timer);window.removeEventListener('message',receive)};const receive=e=>{if(e.origin!==origin||e.source!==source||e.data?.channel!==channel||e.data?.id!==id)return;done();if(e.data.ok===true)resolve(e.data.session??null);else reject(Error('Bridge unavailable'))};window.addEventListener('message',receive);timer=setTimeout(()=>{done();reject(Error('Bridge timeout'))},12000);try{source.postMessage({channel,id,op:'get'},origin)}catch(e){done();reject(e)}})};
 const sessionNow=async()=>{if(kind==='bank'&&localStorage.getItem('vcrp-network-auth-pilot-v1')==='1')return bridgeSession();return JSON.parse(localStorage.getItem('sb-xuaiohtktvznkyavpkcv-auth-token')||'null')};
 if(kind==='bank'&&!document.querySelector('main.signed-in:not([data-preview="true"]) .character-choice.chosen'))return {state:'inactive'};
 let s;try{s=await sessionNow()}catch{return {state:'unavailable'}}
 if(!s||typeof s.access_token!=='string'||!s.user?.id||!Number.isFinite(s.expires_at)||s.expires_at*1000<=Date.now())return {state:'signin'};
 const request=async(path,body,auth)=>{const r=await fetch(path,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+s.access_token}:{})},body:JSON.stringify(body)});return {status:r.status,data:r.ok?await r.json():null};};
 try{
 let result;
 if(kind==='cad'){
  const {status,data}=await request('/api/notifications',{action:'list',accessToken:s.access_token},false);
  if(status===401||status===403)return {state:'signin'};
  if(status!==200||!Array.isArray(data?.rows))return {state:'unavailable'};
  result={scope:s.user.id,ids:data.rows.filter(x=>!x.read_at).map(x=>String(x.event_key))};
 }else{
  // Do not open or create accounts in the background: require an active selected character and a read-only existing-account lookup.
  if(!document.querySelector('main.signed-in:not([data-preview="true"]) .character-choice.chosen'))return {state:'inactive'};
  let selected;try{selected=JSON.parse(localStorage.getItem('vcnb-workspace:'+s.user.id)||'{}').character}catch{}
  if(typeof selected!=='string'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(selected))return {state:'inactive'};
  const {status,data}=await request('/api/connect/activity',{characterId:selected},true);
  if(status===401||status===403)return {state:'signin'};
  if(status===404)return {state:'inactive'};
  if(status!==200||data?.account?.character_id!==selected||!Array.isArray(data?.ledger))return {state:'unavailable'};
  const current=JSON.parse(localStorage.getItem('vcnb-workspace:'+s.user.id)||'{}').character;
  if(current!==selected||!document.querySelector('main.signed-in:not([data-preview="true"]) .character-choice.chosen'))return {state:'inactive'};
  result={scope:s.user.id+':'+selected,ids:data.ledger.map(x=>String(x.id))};
 }
 const now=await sessionNow();
 if(now?.user?.id!==s.user.id||!now?.access_token||!Number.isFinite(now.expires_at)||now.expires_at*1000<=Date.now())return {state:'signin'};
 if(kind==='bank'&&(!document.querySelector('main.signed-in:not([data-preview="true"]) .character-choice.chosen')||JSON.parse(localStorage.getItem('vcnb-workspace:'+s.user.id)||'{}').character!==result.scope.slice(s.user.id.length+1)))return {state:'inactive'};
 return {state:'ready',feed:result};
 }catch{return {state:'unavailable'}}
}
function probeCode(kind){if(!['cad','bank'].includes(kind))throw Error('invalid service');return '('+siteProbe.toString()+')('+JSON.stringify(kind)+')';}
module.exports={siteProbe,probeCode};

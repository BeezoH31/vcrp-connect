'use strict';
const KEYS=['hq','cad','bank'];
const LABELS={hq:'Headquarters',cad:'CAD / MDT',bank:'VCNB Economy'};
const DEFAULTS=Object.freeze({desktop:false,hq:true,cad:true,bank:true,updates:true,launchAtLogin:false,menuBar:false,background:true,focusMode:false,appearance:'system'});
function preferences(raw){return Object.fromEntries(Object.keys(DEFAULTS).map(k=>[k,k==='appearance'?(['system','dark','light'].includes(raw?.[k])?raw[k]:'system'):typeof raw?.[k]==='boolean'?raw[k]:DEFAULTS[k]]));}
function cleanFeed(raw){
 if(!raw||typeof raw.scope!=='string'||!raw.scope||raw.scope.length>160||!Array.isArray(raw.ids)||raw.ids.length>200)return null;
 const ids=raw.ids.filter(x=>typeof x==='string'&&x.length>0&&x.length<=180);
 if(ids.length!==raw.ids.length)return null;
 return {scope:raw.scope,ids:[...new Set(ids)]};
}
// A first successful read establishes a baseline. No historical alert flood.
function transition(previous,raw,bank=false){
 const f=cleanFeed(raw);if(!f)return null;
 if(!previous||previous.scope!==f.scope)return {scope:f.scope,seen:f.ids,count:bank?0:f.ids.length,fresh:0};
 const old=new Set(previous.seen);const fresh=f.ids.filter(id=>!old.has(id)).length;
 // Keep recent IDs even if a notification is marked read then unread again.
 const seen=[...new Set([...f.ids,...previous.seen])].slice(0,1200);
 return {scope:f.scope,seen,count:bank?Math.min(999,previous.count+fresh):f.ids.length,fresh};
}
function healthStatus(code){return code>=200&&code<400?'reachable':code===401||code===403?'restricted':code===429?'limited':'unavailable';}
function versionParts(s){return typeof s==='string'&&/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(s)?s.split('.').map(Number):null;}
function newer(a,b){const x=versionParts(a),y=versionParts(b);if(!x||!y)return false;for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false;}
function releaseInfo(raw){if(!versionParts(raw?.currentRelease)||!Array.isArray(raw.releases)||raw.releases.length>100)return null;const r=raw.releases.find(r=>r?.version===raw.currentRelease);const d=r?.updateTo;try{const u=new URL(d.url);if(u.protocol!=='https:'||u.username||u.password||u.port||!['www.playvcrp.com','playvcrp.com','github.com'].includes(u.hostname))return null;if(u.hostname==='github.com'&&!/^\/BeezoH31\/vcrp-connect\/releases\/download\//i.test(u.pathname))return null;if(u.hostname!=='github.com'&&!u.pathname.startsWith('/connect-updates/'))return null;if(!/^[a-f0-9]{64}$/i.test(d.sha256)||!Number.isSafeInteger(d.size)||d.size<1||d.size>1e9||d.version!==raw.currentRelease)return null;return {version:r.version,notes:typeof d.notes==='string'?d.notes.slice(0,500):''};}catch{return null;}}
module.exports={KEYS,LABELS,DEFAULTS,preferences,cleanFeed,transition,healthStatus,newer,releaseInfo};

'use strict';
const SERVICES=Object.freeze({hq:'https://www.playvcrp.com/dashboard',cad:'https://cad.playvcrp.com/',bank:'https://bank.playvcrp.com/',marketplace:'https://marketplace.playvcrp.com/marketplace',business:'https://business.playvcrp.com/',government:'https://government.playvcrp.com/'});
const VCRP=new Set(['www.playvcrp.com','playvcrp.com','cad.playvcrp.com','bank.playvcrp.com','marketplace.playvcrp.com','business.playvcrp.com','government.playvcrp.com']);
const AUTH=new Set(['discord.com','www.discord.com','xuaiohtktvznkyavpkcv.supabase.co','kxzcbmqufreetyckpgsr.supabase.co']);
function parse(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.port&&!u.username&&!u.password?u:null}catch{return null}}
function allowed(raw){const u=parse(raw);return !!u&&(VCRP.has(u.hostname)||AUTH.has(u.hostname));}
function service(raw){const u=parse(raw);if(!u)return null;return u.hostname==='government.playvcrp.com'?'government':u.hostname==='business.playvcrp.com'?'business':u.hostname==='marketplace.playvcrp.com'?'marketplace':u.hostname==='cad.playvcrp.com'?'cad':u.hostname==='bank.playvcrp.com'?'bank':['www.playvcrp.com','playvcrp.com'].includes(u.hostname)?'hq':null;}
function target(key){return Object.hasOwn(SERVICES,key)?SERVICES[key]:null;}
// All Connect entry points use the existing CAD-owned Discord session.
const NETWORK=Object.freeze({hq:'https://www.playvcrp.com/network-login',cad:SERVICES.cad,bank:'https://bank.playvcrp.com/?network-auth=1',marketplace:'https://marketplace.playvcrp.com/marketplace?network-auth=1',business:'https://business.playvcrp.com/?network-auth=1',government:'https://government.playvcrp.com/portal?network-auth=1'});
function networkTarget(key){return Object.hasOwn(NETWORK,key)?NETWORK[key]:null;}
function networkRedirect(raw,previous){const u=parse(raw);if(!u)return null;
 const kind=service(raw);
 // Never intercept OAuth callbacks, network logout, or deep links.
 if(kind==='hq'&&u.pathname==='/api/auth/login')return NETWORK.hq;
 if(kind==='bank'&&u.pathname==='/'&&!u.hash&&u.searchParams.get('network-auth')==='0')return NETWORK.bank;
 return null;
}
module.exports={SERVICES,allowed,service,target,networkTarget,networkRedirect};

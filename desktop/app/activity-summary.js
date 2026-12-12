'use strict';
function summarize(feeds){
 const keys=['hq','cad','bank'];
 const sources=keys.map(key=>{const f=feeds?.[key];const state=['ready','last-checked','signin','inactive','unavailable','not-checked','hidden'].includes(f?.state)?f.state:'not-checked';const count=(state==='ready'||state==='last-checked')&&Number.isSafeInteger(f?.count)&&f.count>=0?f.count:null;return {key,state:count===null&&state==='ready'?'unavailable':state,count};});
 return {sources,total:sources.reduce((n,f)=>n+(f.state==='ready'?(f.count??0):0),0),partial:sources.some(f=>f.state!=='ready'&&f.state!=='hidden'),available:sources.some(f=>f.state==='ready')};
}
function labelCount(n){return n===null?'—':n>99?'99+':String(n)}
if(typeof module==='object'&&module.exports)module.exports={summarize,labelCount};

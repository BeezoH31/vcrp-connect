'use strict';
const {service}=require('./policy.cjs');
const {URL}=require('node:url');
function retainable(key,url){try{const u=new URL(url);return ['cad','bank'].includes(key)&&service(url)===key&&u.pathname==='/'&&!u.search&&!u.hash}catch{return false}}
function backgroundNavigation(key,url){try{const u=new URL(url);return retainable(key,url)&&u.protocol==='https:'}catch{return false}}
function closeBehavior({quitting,resetting,menuBar,trayReady}){return !quitting&&!resetting&&menuBar&&trayReady?'hide':'close'}
function appearance(value){return ['system','dark','light'].includes(value)?value:'system'}
module.exports={retainable,backgroundNavigation,closeBehavior,appearance};

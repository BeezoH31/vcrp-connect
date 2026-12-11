'use strict';
const {newer}=require('./features.cjs');
const BASE='https://github.com/BeezoH31/vcrp-connect/releases';
function previewFeedURL(arch,platform='darwin'){if(!['darwin','win32'].includes(platform)||!['arm64','x64'].includes(arch))throw Error('Unsupported architecture');return `https://www.playvcrp.com/connect-updates/preview-${platform==='win32'?'windows':'macos'}-${arch}.json`}
function previewInfo(raw,arch,platform='darwin'){
 if(!['darwin','win32'].includes(platform)||!['arm64','x64'].includes(arch)||raw?.channel!=='manual-preview'||raw.arch!==arch||typeof raw.version!=='string'||! /^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/.test(raw.version)||!newer(raw.version,'0.0.0'))return null;
 const win=platform==='win32';const tag=win?`v${raw.version}-windows-${arch}`:`v${raw.version}-${arch}`,name=win?`VCRP-Connect-${raw.version}-windows-${arch}.zip`:`VCRP-Connect-${raw.version}-macos-${arch}.dmg`;
 if(raw.releasePage!==`${BASE}/tag/${tag}`||raw.url!==`${BASE}/download/${tag}/${name}`||typeof raw.sha256!=='string'||!/^[a-f0-9]{64}$/.test(raw.sha256)||!Number.isSafeInteger(raw.size)||raw.size<1||raw.size>1e9)return null;
 return {version:raw.version,releasePage:raw.releasePage,notes:typeof raw.notes==='string'?raw.notes.slice(0,500):''};
}
module.exports={previewInfo,previewFeedURL};

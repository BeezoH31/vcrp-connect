'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {previewInfo,previewFeedURL}=require('./preview-update.cjs');
const base='https://github.com/BeezoH31/vcrp-connect/releases';
const raw={channel:'manual-preview',version:'0.5.1',arch:'x64',releasePage:base+'/tag/v0.5.1-windows-x64',url:base+'/download/v0.5.1-windows-x64/VCRP-Connect-0.5.1-windows-x64.zip',sha256:'a'.repeat(64),size:123};
test('Windows has its own release feed',()=>assert.equal(previewFeedURL('x64','win32'),'https://www.playvcrp.com/connect-updates/preview-windows-x64.json'));
test('Windows accepts exact official release only',()=>{assert.equal(previewInfo(raw,'x64','win32').version,'0.5.1');assert.equal(previewInfo(raw,'x64','darwin'),null);assert.equal(previewInfo(raw,'arm64','win32'),null);assert.equal(previewInfo({...raw,url:raw.url+'.exe'},'x64','win32'),null)});
test('Windows rejects arbitrary external targets',()=>assert.equal(previewInfo({...raw,releasePage:'https://evil.example'},'x64','win32'),null));

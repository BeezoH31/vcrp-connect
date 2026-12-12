'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');const {readFileSync}=require('node:fs');const {runInNewContext}=require('node:vm');const {pathToFileURL}=require('node:url');const path=require('node:path');
const {networkTarget}=require('./policy.cjs');
const source=readFileSync(path.join(__dirname,'main.cjs'),'utf8');
async function harness(holdSplash=false){
 let win,wc;let focusMode=false;const views=[];const states=[],loads=[],scheduled=[],timers=[],external=[];const ipcMain=new EventEmitter();const app=new EventEmitter();
 Object.assign(app,{setName(){},setAppUserModelId(){},requestSingleInstanceLock:()=>true,whenReady:()=>Promise.resolve(),quit(){}});
 class Contents extends EventEmitter{constructor(){super();this.url='';this.mainFrame={url:pathToFileURL(path.join(__dirname,'shell.html')).href};this.navigationHistory={canGoBack:()=>false,canGoForward:()=>false};this.stops=0;}
  isDestroyed(){return !!this.closed}getURL(){return this.url}stop(){this.stops++}send(_channel,s){states.push(s)}setWindowOpenHandler(fn){this.popup=fn}loadURL(url){loads.push(url);this.url=url;return Promise.resolve()}close(){this.closed=true} }
 class Window extends EventEmitter{constructor(){super();win=this;this.webContents=new Contents();this.contentView={addChildView(){}}}isDestroyed(){return false}getContentSize(){return [1320,860]}loadFile(){}show(){} }
 class View{constructor(){this.webContents=wc=new Contents();views.push(this)}setBackgroundColor(){}setBounds(b){this.bounds=b}setVisible(value){this.visible=value;if(value)wc=this.webContents}}
 const session=new EventEmitter();session.setPermissionRequestHandler=()=>{};session.setPermissionCheckHandler=()=>{};
 const electron={app,BrowserWindow:Window,WebContentsView:View,ipcMain,session:{fromPartition:()=>session,defaultSession:session},shell:{openExternal:url=>{external.push(url);return Promise.resolve()}},Menu:{setApplicationMenu(){},buildFromTemplate(){}}};
 runInNewContext(source,{require:name=>name==='electron'?electron:name==='./desktop.cjs'?{desktop:({onPreferences,send})=>({snapshot:()=>({prefs:{background:true,menuBar:false,appearance:'system',focusMode}}),setPref(k,v){assert.equal(k,'focusMode');focusMode=v;onPreferences({background:true,menuBar:false,focusMode});send()},switched(){},start(){},stop(){},poll(){}})}:require(name),__dirname,process,URL,setImmediate:fn=>scheduled.push(fn),setTimeout:(fn,ms)=>timers.push({fn,ms})});
 await Promise.resolve();
 win.emit('ready-to-show');
 if(!holdSplash){while(timers.length)timers.shift().fn()}
 const event=()=>({sender:win.webContents,senderFrame:win.webContents.mainFrame});
 const select=key=>ipcMain.emit('connect:select',event(),key);const action=name=>ipcMain.emit('connect:action',event(),name);
 const nav=url=>{wc.url=url;wc.emit('did-navigate',{},url)};
 const redirect=url=>{const e={prevented:false,preventDefault(){this.prevented=true}};wc.emit('will-redirect',e,url);return e.prevented};
 const dashboard=()=>ipcMain.emit('connect:dashboard',event());
 return {focus:()=>ipcMain.emit('connect:focus',event()),dashboard,select,action,nav,redirect,states,loads,scheduled,timers,external,views,get wc(){return wc},ipcMain,active:()=>states.at(-1).active,flush:()=>{while(scheduled.length)scheduled.shift()()}};
}
test('sidebar switches immediately between all three systems',async()=>{const h=await harness();for(const key of ['cad','bank','hq','bank','cad']){h.select(key);assert.equal(h.active(),key);assert.equal(h.wc.getURL(),networkTarget(key));}assert.ok(h.loads.length>=5)});
test('HQ login transit via CAD and Discord leaves HQ selected',async()=>{const h=await harness();h.select('hq');for(const url of ['https://cad.playvcrp.com/network-login?target=hq','https://discord.com/oauth2/authorize','https://cad.playvcrp.com/','https://www.playvcrp.com/network-login?continue=1','https://www.playvcrp.com/dashboard']){h.nav(url);assert.equal(h.active(),'hq')}});
test('Bank login transit via CAD and Discord leaves Bank selected',async()=>{const h=await harness();h.select('bank');for(const url of ['https://cad.playvcrp.com/network-login?target=bank','https://discord.com/oauth2/authorize','https://cad.playvcrp.com/','https://bank.playvcrp.com/?network-auth=1']){h.nav(url);assert.equal(h.active(),'bank')}h.wc.emit('did-navigate-in-page',{},'https://bank.playvcrp.com/',true);assert.equal(h.active(),'bank')});
test('rapid sidebar switch cancels a queued redirect',async()=>{const h=await harness();h.select('hq');assert.equal(h.redirect('https://www.playvcrp.com/api/auth/login'),true);h.select('bank');h.flush();assert.equal(h.active(),'bank');assert.equal(h.loads.at(-1),networkTarget('bank'))});
test('current service home and browser controls use explicit selection',async()=>{const h=await harness();h.select('bank');h.nav('https://cad.playvcrp.com/network-login?target=bank');h.action('browser');assert.equal(h.external.at(-1),'https://bank.playvcrp.com/');h.action('home');assert.equal(h.loads.at(-1),networkTarget('bank'))});
test('external navigation and untrusted IPC remain denied',async()=>{const h=await harness();h.select('hq');assert.equal(h.redirect('https://evil.example/'),true);h.ipcMain.emit('connect:select',{},'bank');assert.equal(h.active(),'hq');h.select('__proto__');assert.equal(h.active(),'hq')});

test('visited CAD retained and background OAuth navigation denied',async()=>{const h=await harness();h.select('cad');h.wc.emit('did-stop-loading');h.nav('https://cad.playvcrp.com/');const cad=h.wc;h.select('hq');assert.equal(cad.isDestroyed(),false);let blocked=false;cad.emit('will-redirect',{preventDefault(){blocked=true}},'https://discord.com/oauth2/authorize');assert.equal(blocked,true);assert.equal(h.active(),'hq');h.select('cad');assert.equal(h.wc,cad);assert.equal(h.active(),'cad')});
test('abandoned login transit is discarded, not retained',async()=>{const h=await harness();h.select('bank');h.nav('https://cad.playvcrp.com/network-login?target=bank');const old=h.wc;h.select('hq');assert.equal(old.isDestroyed(),true);assert.equal(h.active(),'hq')});

test('fast startup cannot hide splash before visible two-second hold',async()=>{const h=await harness(true);h.wc.emit('did-stop-loading');assert.equal(h.states.at(-1).splash,true);assert.equal(h.views.at(-1).visible,false);assert.equal(h.timers[0].ms,2000);h.timers.shift().fn();assert.equal(h.states.at(-1).splashFading,true);assert.equal(h.states.at(-1).splash,true);assert.equal(h.timers[0].ms,200);h.timers.shift().fn();assert.equal(h.states.at(-1).splash,false);assert.equal(h.views.at(-1).visible,true)});
test('slow startup releases splash to loading indicator, never replays on switch',async()=>{const h=await harness(true);h.timers.shift().fn();h.timers.shift().fn();assert.equal(h.states.at(-1).splash,false);assert.equal(h.states.at(-1).loading,true);for(const key of ['cad','bank','hq']){h.select(key);h.wc.emit('did-stop-loading');assert.equal(h.states.at(-1).splash,false);assert.equal(h.active(),key)}assert.equal(h.timers.length,0)});
test('failed startup also honors splash hold and then reveals failure',async()=>{const h=await harness(true);h.wc.emit('did-fail-load',{},-105,'failed','https://www.playvcrp.com/',true);assert.equal(h.states.at(-1).splash,true);assert.equal(h.states.at(-1).failed,true);h.timers.shift().fn();h.timers.shift().fn();assert.equal(h.states.at(-1).splash,false);assert.equal(h.states.at(-1).failed,true)});

test('network dashboard uses fixed HQ route; untrusted IPC cannot navigate',async()=>{const h=await harness();h.select('bank');h.ipcMain.emit('connect:dashboard',{},'https://evil.example');assert.equal(h.active(),'bank');h.dashboard();assert.equal(h.active(),'hq');assert.equal(h.loads.at(-1),'https://www.playvcrp.com/connect-dashboard');h.select('bank');assert.equal(h.loads.at(-1),networkTarget('bank'))});

test('Marketplace sidebar uses shared network login',async()=>{
 const h=await harness();
 h.select('marketplace');
 assert.equal(h.active(),'marketplace');
 assert.equal(h.wc.getURL(),networkTarget('marketplace'));
 h.select('cad');
 assert.equal(h.active(),'cad');
 h.select('marketplace');
 assert.equal(h.active(),'marketplace');
});

test('Marketplace OAuth transit preserves selection',async()=>{
 const h=await harness();
 h.select('marketplace');
 for(const url of [
  'https://cad.playvcrp.com/network-login?target=marketplace',
  'https://discord.com/oauth2/authorize',
  'https://cad.playvcrp.com/',
  'https://marketplace.playvcrp.com/marketplace?network-auth=1'
 ]){
  h.nav(url);
  assert.equal(h.active(),'marketplace');
 }
 assert.equal(h.redirect('https://evil.example/'),true);
});

test('Business Centre login transit preserves service; untrusted focus rejected; trusted focus resizes without navigation',async()=>{const h=await harness();h.select('business');assert.equal(h.active(),'business');for(const u of ['https://cad.playvcrp.com/network-login?target=business','https://discord.com/oauth2/authorize','https://business.playvcrp.com/?network-auth=1']){h.nav(u);assert.equal(h.active(),'business')}const v=h.views.at(-1),n=h.loads.length;h.ipcMain.emit('connect:focus',{});assert.equal(h.states.at(-1).focusMode,false);h.focus();assert.equal(h.states.at(-1).focusMode,true);assert.equal(v.bounds.x,0);assert.equal(v.bounds.width,1320);h.focus();assert.equal(v.bounds.x,236);assert.equal(v.bounds.width,1084);assert.equal(h.loads.length,n);assert.equal(h.views.at(-1),v);});

test('Government login transit and focus preserve active view',async()=>{const h=await harness();h.select('government');assert.equal(h.active(),'government');assert.equal(h.wc.getURL(),networkTarget('government'));for(const u of ['https://cad.playvcrp.com/network-login?target=government','https://discord.com/oauth2/authorize','https://government.playvcrp.com/portal?network-auth=1']){h.nav(u);assert.equal(h.active(),'government')}const v=h.views.at(-1),n=h.loads.length;h.focus();assert.equal(v.bounds.x,0);h.focus();assert.equal(v.bounds.x,236);assert.equal(h.loads.length,n);assert.equal(h.views.at(-1),v);});

'use strict';
const {app,BrowserWindow,WebContentsView,ipcMain,session,shell,Menu,Notification,autoUpdater,net,dialog,Tray,nativeImage,nativeTheme}=require('electron');
const path=require('node:path');const fs=require('node:fs');const {pathToFileURL}=require('node:url');
const {allowed,target,service,networkTarget,networkRedirect}=require('./policy.cjs');
const {desktop}=require('./desktop.cjs');const {retainable,backgroundNavigation,closeBehavior,appearance}=require('./lifecycle.cjs');
const SHELL=pathToFileURL(path.join(__dirname,'shell.html')).href;
const PARTITION='persist:vcrp-connect';
const prefs={nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,webviewTag:false};
let win,view,active='hq',status='Ready',failed=false,navigationEpoch=0,tools,settingsOpen=false,resetting=false,quitting=false,tray,loading=false,splash=true,splashFading=false;
const retained=new Map();
app.setName('VCRP Connect');
if(process.platform==='win32')app.setAppUserModelId('com.playvcrp.connect');
function showWindow(){if(resetting||quitting)return;if(!win||win.isDestroyed())create();else{if(win.isMinimized())win.restore();win.show();win.focus()}}
function applyPreferences(p={}){layout();if(nativeTheme)nativeTheme.themeSource=appearance(p.appearance);if(!p.background){for(const [k,v] of retained)if(v!==view)discard(k,v)}if(['darwin','win32'].includes(process.platform)&&p.menuBar&&!tray&&Tray){try{const image=nativeImage.createFromPath(path.join(__dirname,process.platform==='win32'?'windows-tray.png':'trayTemplate.png'));if(process.platform==='darwin')image.setTemplateImage(true);tray=new Tray(image);tray.setToolTip('VCRP Connect');tray.setContextMenu(Menu.buildFromTemplate([{label:'Open Connect',click:showWindow},{type:'separator'},...['hq','cad','bank','marketplace','business','government'].map((k,i)=>({label:['Headquarters','CAD / MDT','VCNB Economy','Marketplace','Business Centre','Government & Treasury'][i],click:()=>{showWindow();select(k)}})),{type:'separator'},{label:'Quit Connect',click:()=>app.quit()}]));}catch{tray?.destroy();tray=null;}}else if(!p.menuBar&&tray){tray.destroy();tray=null;}}
if(!app.requestSingleInstanceLock()){app.quit()}else{app.on('second-instance',showWindow);app.whenReady().then(()=>{
 if(process.platform==='darwin'&&app.dock){try{const image=nativeImage.createFromBuffer(fs.readFileSync(path.join(__dirname,'dock-icon.png')));if(!image.isEmpty())app.dock.setIcon(image);}catch{}}
 const s=session.fromPartition(PARTITION);s.setPermissionRequestHandler((_wc,_permission,cb)=>cb(false));s.setPermissionCheckHandler(()=>false);s.on('will-download',e=>{e.preventDefault();notify('Downloads are disabled in this preview. Use your browser.');});
 session.defaultSession.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));session.defaultSession.setPermissionCheckHandler(()=>false);
 tools=desktop({app,Notification,autoUpdater,net,session:s,dialog,openExternal:url=>shell.openExternal(url),getWindow:()=>win,getView:()=>view,getActive:()=>active,getServiceView:k=>active===k?view:retained.get(k),select,send,onPreferences:applyPreferences,resetSession:async()=>{resetting=true;tools.stop();if(win&&!win.isDestroyed())win.destroy();try{await s.clearStorageData();await s.clearCache();app.relaunch();app.quit();}catch{resetting=false;create();tools.start();dialog.showErrorBox('Session reset incomplete','Some local session data could not be cleared. Try again from Settings.');}}});
 applyPreferences(tools.snapshot().prefs);create();tools.start();app.on('activate',showWindow);nativeTheme?.on('updated',send);
})}
function notify(message){status=message;send()}
function send(){if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('connect:state',{active,status,failed,loading,splash,splashFading,settingsOpen,focusMode:focusMode(),desktop:tools?.snapshot(),host:currentHost(),back:!!view&&!view.webContents.isDestroyed()&&view.webContents.navigationHistory.canGoBack(),forward:!!view&&!view.webContents.isDestroyed()&&view.webContents.navigationHistory.canGoForward()});}
function currentHost(){try{const u=new URL(view.webContents.getURL());return allowed(u.href)?u.hostname:''}catch{return ''}}
function focusMode(){return tools?.snapshot().prefs?.focusMode===true;}
function toggleFocus(){if(!win||win.isDestroyed())return;tools?.setPref('focusMode',!focusMode());}
function layout(){if(!win||!view||win.isDestroyed())return;const [w,h]=win.getContentSize();const x=focusMode()?0:236;view.setBounds({x,y:76,width:Math.max(0,w-x),height:Math.max(0,h-76)});}
function visibility(){if(view)view.setVisible(!settingsOpen&&!splash)}
function discard(k,v){if(retained.get(k)===v)retained.delete(k);if(win&&!win.isDestroyed())win.contentView.removeChildView?.(v);if(!v.webContents.isDestroyed())v.webContents.close();}
function select(key,force=false,dashboard=false){const url=dashboard&&key==='hq'?'https://www.playvcrp.com/connect-dashboard':networkTarget(key);if(!url||!win||win.isDestroyed())return;navigationEpoch++;const old=view,oldKey=active;settingsOpen=false;
 if(old&&key!==oldKey){old.webContents.stop();old.setVisible(false);if(tools?.snapshot().prefs?.background!==false&&retainable(oldKey,old.webContents.getURL()))retained.set(oldKey,old);else discard(oldKey,old);view=null;}
 active=key;let cached=retained.get(key);if(cached&&(!retainable(key,cached.webContents.getURL())||cached.webContents.isDestroyed())){discard(key,cached);cached=null;}
 if(!view){view=cached||createView(key);retained.delete(key);}
 failed=false;tools?.switched(key);layout();visibility();const wc=view.webContents;
 if(cached&&!force){loading=false;visibility();notify('Ready');void tools?.poll();return;}
 wc.stop();loading=true;notify('Connecting…');const epoch=navigationEpoch;wc.loadURL(url).catch(e=>{if(view?.webContents===wc&&epoch===navigationEpoch&&e?.code!=='ERR_ABORTED'){failed=true;loading=false;visibility();notify('Page unavailable. Try Reload or Open in browser.')}});
}
function action(name){if(!view||settingsOpen)return;const wc=view.webContents;navigationEpoch++;switch(name){case 'back':if(wc.navigationHistory.canGoBack())wc.navigationHistory.goBack();break;case 'forward':if(wc.navigationHistory.canGoForward())wc.navigationHistory.goForward();break;case 'reload':failed=false;wc.getURL()?wc.reload():select(active,true);break;case 'home':select(active,true);break;case 'browser':shell.openExternal(target(active)).catch(()=>notify('Could not open browser.'));break;}}
function scheduleNavigation(wc,url){const epoch=navigationEpoch;setImmediate(()=>{if(epoch===navigationEpoch&&view?.webContents===wc&&!wc.isDestroyed())wc.loadURL(url).catch(()=>{});});}
function createView(key){const v=new WebContentsView({webPreferences:{...prefs,partition:PARTITION}});win.contentView.addChildView(v);v.setBackgroundColor('#15121d');v.setVisible(false);const wc=v.webContents;
 const guard=(event,url)=>{const destination=typeof url==='string'?url:event.url;if(event.isMainFrame===false)return;if(view!==v){if(!backgroundNavigation(key,destination))event.preventDefault();return;}if(!allowed(destination)){event.preventDefault();notify('External navigation blocked. Open the service in your browser if needed.');return;}const mapped=networkRedirect(destination,wc.getURL());if(mapped){event.preventDefault();scheduleNavigation(wc,mapped);}};
 wc.on('will-navigate',guard);wc.on('will-redirect',guard);
 wc.setWindowOpenHandler(({url})=>{if(view===v){if(allowed(url)){scheduleNavigation(wc,networkRedirect(url,wc.getURL())||url)}else notify('External link blocked. Use Open in browser.');}return {action:'deny'};});
 wc.on('did-start-loading',()=>{if(view!==v)return;failed=false;loading=true;notify('Loading…')});
 wc.on('did-stop-loading',()=>{if(view!==v)return;loading=false;visibility();if(!failed)notify('Ready');else send();void tools?.poll()});
 wc.on('did-navigate',()=>{if(view===v)send()});wc.on('did-navigate-in-page',(_event,_url,isMainFrame)=>{if(view===v&&isMainFrame!==false)send()});
 wc.on('did-fail-load',(_e,code,_desc,_url,main)=>{if(view===v&&main&&code!==-3){failed=true;loading=false;visibility();notify('Page unavailable. Try Reload or Open in browser.')}});
 wc.on('render-process-gone',()=>{if(view===v){failed=true;loading=false;visibility();notify('Page stopped. Try Reload.')}else discard(key,v)});
 wc.on('page-title-updated',e=>e.preventDefault());return v;
}
function toggleSettings(){if(!view)return;settingsOpen=!settingsOpen;visibility();send()}
function create(){settingsOpen=false;splash=true;splashFading=false;loading=true;active='hq';view=null;win=new BrowserWindow({title:'VCRP Connect',icon:path.join(__dirname,'dock-icon.png'),width:1320,height:860,minWidth:900,minHeight:560,backgroundColor:'#11101a',show:false,webPreferences:{...prefs,preload:path.join(__dirname,'preload.cjs')}});
 const local=win.webContents;local.on('will-navigate',e=>e.preventDefault());local.on('will-redirect',e=>e.preventDefault());local.setWindowOpenHandler(()=>({action:'deny'}));
 win.on('resize',layout);win.on('close',e=>{if(closeBehavior({quitting,resetting,menuBar:tools?.snapshot().prefs?.menuBar,trayReady:!!tray})==='hide'){e.preventDefault();win.hide()}});win.on('minimize',e=>{if(tools?.snapshot().prefs?.menuBar&&tray){e.preventDefault();win.hide()}});
 win.on('closed',()=>{navigationEpoch++;for(const v of new Set([view,...retained.values()]))if(v&&!v.webContents.isDestroyed())v.webContents.close();retained.clear();view=null;win=null});
 local.on('did-finish-load',send);const startupWindow=win;win.once('ready-to-show',()=>{startupWindow.show();layout();send();setTimeout(()=>{if(win!==startupWindow||startupWindow.isDestroyed()||quitting)return;splashFading=true;send();setTimeout(()=>{if(win!==startupWindow||startupWindow.isDestroyed()||quitting)return;splash=false;splashFading=false;visibility();send()},200)},2000)});win.loadFile(path.join(__dirname,'shell.html'));select('hq');
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'VCRP Connect',submenu:[{role:'about'},{label:'Settings',accelerator:'CmdOrCtrl+,',click:()=>{showWindow();if(!settingsOpen)toggleSettings()}},{type:'separator'},...(process.platform==='darwin'?[{role:'hide'},{role:'hideOthers'},{role:'unhide'}]:[]),{type:'separator'},{role:'quit'}]},{label:'Edit',submenu:[{role:'undo'},{role:'redo'},{type:'separator'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]},{label:'View',submenu:[...['hq','cad','bank','marketplace','business','government'].map((k,i)=>({label:['Headquarters','CAD / MDT','VCNB Economy','Marketplace','Business Centre','Government & Treasury'][i],accelerator:'CmdOrCtrl+'+(i+1),click:()=>{showWindow();select(k)}})),{type:'separator'},{label:'Toggle Focus Mode',accelerator:'CmdOrCtrl+Shift+F',click:toggleFocus},{label:'Reload service',accelerator:'CmdOrCtrl+R',click:()=>action('reload')},{label:'Open in browser',click:()=>action('browser')},{role:'togglefullscreen'}]},{label:'Window',submenu:[{role:'minimize'},...(process.platform==='darwin'?[{role:'zoom'},{role:'front'}]:[{role:'close'}])]}]));
}
function trusted(event){return !!win&&event.sender===win.webContents&&event.senderFrame===win.webContents.mainFrame&&event.senderFrame.url===SHELL;}
ipcMain.on('connect:select',(e,key)=>{if(trusted(e)&&typeof key==='string'&&target(key))select(key)});
ipcMain.on('connect:action',(e,name)=>{if(trusted(e)&&['back','forward','reload','home','browser'].includes(name))action(name)});
ipcMain.on('connect:focus',e=>{if(trusted(e))toggleFocus()});
ipcMain.on('connect:dashboard',e=>{if(trusted(e))select('hq',true,true)});
ipcMain.on('connect:ready',e=>{if(trusted(e))send()});
ipcMain.on('connect:settings',e=>{if(trusted(e))toggleSettings()});
ipcMain.on('connect:pref',(e,k,value)=>{if(trusted(e)&&settingsOpen)tools?.setPref(k,value)});
ipcMain.on('connect:desktop-action',(e,name)=>{if(trusted(e)&&settingsOpen&&['refresh','check-update','download-update','install-update','test-notification','reset-sessions'].includes(name))void tools?.action(name)});
app.on('before-quit',()=>{quitting=true;tools?.stop();tray?.destroy();tray=null});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});

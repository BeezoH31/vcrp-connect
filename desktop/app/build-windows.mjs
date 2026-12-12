import {packager} from '@electron/packager';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const out=process.argv[2];if(!out)throw new Error('Output directory required');
const paths=await packager({dir,name:'VCRP Connect',platform:'win32',arch:'x64',icon:path.join(dir,'connect.ico'),electronVersion:'45.7.0',out,asar:true,prune:true,overwrite:false,ignore:[/\/[^/]+\.test\.cjs$/, /\/build-windows\.mjs$/]});
for(const p of paths){for(const rel of ['VCRP Connect.exe','resources/app.asar'])if(!fs.statSync(path.join(p,rel)).isFile())throw new Error('Missing '+rel);}
console.log('Build output:',paths.join(', '));

import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,readdirSync,rmSync,copyFileSync,existsSync} from 'node:fs'
import {join,extname} from 'node:path'
const build=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir','.hosted-client','--emptyOutDir'],{stdio:'inherit',env:{...process.env,VITE_ALM_HOSTED:'true'}})
if(build.status!==0)process.exit(build.status||1)
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.woff2':'font/woff2'}
const assets={}
function walk(dir,prefix=''){for(const entry of readdirSync(dir,{withFileTypes:true})){const p=prefix+'/'+entry.name,f=join(dir,entry.name);if(entry.isDirectory()){if(['assets','icons'].includes(entry.name))walk(f,p);continue}const type=types[extname(entry.name)];if(!type||entry.name==='sw.js'||!prefix&& !['index.html','favicon.svg','favicon.ico'].includes(entry.name))continue;let b=readFileSync(f);if(entry.name==='index.html')b=Buffer.from(b.toString().replace(/<link[^>]*rel=["']manifest["'][^>]*>/gi,''));assets[p]={type,data:b.toString('base64')}}}
walk('.hosted-client')
rmSync('dist',{recursive:true,force:true});mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');else if(process.env.ALM_CI_BUILD==='true')writeFileSync('dist/.openai/hosting.json',JSON.stringify({project_id:'ci-test-only'}));else throw Error('Hosting identity missing; configure an authorized Site or set ALM_CI_BUILD=true for tests only');writeFileSync('dist/server/index.js','const ASSETS='+JSON.stringify(assets)+';\n'+readFileSync('worker/index.mjs','utf8'));rmSync('.hosted-client',{recursive:true,force:true})

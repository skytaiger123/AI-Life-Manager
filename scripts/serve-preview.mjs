// Serve prebuilt local preview; never bind to public interfaces.
import http from 'node:http'
import {readFile,stat} from 'node:fs/promises'
import {dirname,resolve,sep,extname,join} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {createVault} from '../server/vault.mjs'
import {createPublicLife} from '../server/life-public.mjs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../dist')
const enabled=process.env.ALM_LOCAL_VAULT==='1'
const vault=createVault({enabled,directory:process.env.ALM_VAULT_DIR||join(homedir(),'.ai-life-manager-vault')})
const life=createPublicLife()
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.webmanifest':'application/manifest+json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.mp3':'audio/mpeg'}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('X-Permitted-Cross-Domain-Policies','none')
 if(req.headers.host!=='127.0.0.1:4173'){res.writeHead(403).end('Loopback host only');return}
 if(req.url?.startsWith('/api/life/')){await life(req,res);return}
 if(req.url?.startsWith('/api/vault/')){await vault(req,res);return}
 if(req.url?.startsWith('/api/')||req.url==='/api'){res.writeHead(404).end();return}
 try{
  if(!['GET','HEAD'].includes(req.method??'')){res.writeHead(405,{Allow:'GET, HEAD'}).end();return}
  const pathname=decodeURIComponent(new URL(req.url??'/','http://127.0.0.1').pathname)
  if(pathname.split('/').some(part=>part.startsWith('.'))||pathname.includes('\\')||pathname.includes('\0')){res.writeHead(403).end();return}
  // Historical prototype uses inline scripts; main application has strict script policy.
  const historical=pathname==='/preview/step04-prototype.html'
  res.setHeader('Content-Security-Policy',historical?"sandbox allow-scripts allow-modals allow-downloads; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'":"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' http://127.0.0.1:8787; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'self'")
  let target=resolve(root,'.'+pathname)
  if(target!==root&&!target.startsWith(root+sep)){res.writeHead(403).end();return}
  let exists=false;try{exists=(await stat(target)).isFile()}catch{/* SPA fallback */}
  if(!exists){if(extname(pathname)){res.writeHead(404).end();return}target=resolve(root,'index.html')}
  const bytes=await readFile(target)
  res.writeHead(200,{'Content-Type':mime[extname(target)]??'application/octet-stream'});res.end(req.method==='HEAD'?undefined:bytes)
 }catch{res.writeHead(400).end('Unable to serve preview')}
})
server.requestTimeout=60000;server.headersTimeout=10000
server.on('error',err=>{console.error(err.message);process.exitCode=1})
server.listen(4173,'127.0.0.1',()=>console.log('Preview: http://127.0.0.1:4173 | local vault: '+(enabled?'enabled':'disabled')+' (Ctrl+C to stop)'))

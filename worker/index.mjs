const encoder=new TextEncoder()
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; worker-src 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'}
const send=(body,status=200,headers={})=>new Response(body,{status,headers:{...security,...headers}})
const json=(value,status=200)=>send(JSON.stringify(value),status,{'Content-Type':'application/json; charset=utf-8'})
const redirect=(path,cookie)=>send(null,303,{Location:path,...(cookie?{'Set-Cookie':cookie}:{})})
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
const equal=(a,b)=>{if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)))
async function sign(value,secret){const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return hex(await crypto.subtle.sign('HMAC',key,encoder.encode(value)))}
const cookieName='__Host-alm_access'
const cookie=value=>cookieName+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+(value?28800:0)
async function authenticated(req,env){const token=(req.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';if(!/^\d{13}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(token))return false;const [expiry,nonce,mac]=token.split('.');return +expiry>Date.now()&&equal(mac,await sign(expiry+'.'+nonce,env.ALM_SIGNING_KEY))}
function readCookie(req,name){return (req.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||''}
function sameOrigin(req,url,csrf=''){
 const origin=req.headers.get('origin'),site=req.headers.get('sec-fetch-site')
 if(origin&&origin!=='null')return origin===url.origin
 if(site==='cross-site'||site==='same-site')return false
 if(site==='same-origin')return true
 const referer=req.headers.get('referer')
 if(referer){try{return new URL(referer).origin===url.origin}catch{return false}}
 // Some mobile webviews omit Origin and Fetch Metadata. Require a host-only,
 // same-site double-submit nonce issued by our own login page.
 const stored=readCookie(req,'__Host-alm_login')
 return /^[a-f0-9]{32}$/.test(csrf)&&equal(csrf,stored)
}
function login(message='',status=200){const nonce=hex(crypto.getRandomValues(new Uint8Array(16)));return send(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AI 人生事務管家｜登入</title><style>*{box-sizing:border-box}body{margin:0;background:#f0f5f8;color:#153348;font:16px system-ui,sans-serif;min-height:100vh;display:grid;place-items:center;padding:24px}.card{width:min(100%,420px);padding:36px;background:white;border:1px solid #d4e1e7;border-radius:24px;box-shadow:0 15px 50px #15334815}.logo{display:grid;place-items:center;background:#087c73;color:white;border-radius:16px;width:58px;height:58px;font-size:28px;font-weight:800}h1{font-size:25px;margin:20px 0 8px}p{line-height:1.7;color:#506675}label{display:block;font-weight:700;margin:24px 0 8px}input,button{width:100%;padding:15px;border-radius:12px;font:inherit}input{border:1px solid #a6bac4}button{margin:14px 0;background:#087c73;color:white;border:0;font-weight:bold;cursor:pointer}.notice{background:#fff3d6;padding:12px;border-radius:10px;color:#713b00}small{display:block;line-height:1.7;color:#506675}</style><main class="card"><div class="logo">L</div><h1>AI 人生事務管家</h1><p>把忙碌的每一天，安排得更簡單。</p><form method="post" action="/access"><input type="hidden" name="csrf" value="${nonce}"><label for="password">體驗密碼</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="128" autofocus><button type="submit">登入使用</button></form>${message?'<p role="alert" class="notice">'+message+'</p>':''}<small>受密碼保護的體驗版。行程與待辦保留在各自瀏覽器；共用電腦請避免輸入私人事項。登入密碼不等於個人資料加密。</small></main></html>`,status,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'__Host-alm_login='+nonce+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600'})}
const limits=new Map()
function allowed(key,max,period){let entry=limits.get(key),now=Date.now();if(!entry||entry.until<=now){if(limits.size>=2000)limits.delete(limits.keys().next().value);entry={count:0,until:now+period};limits.set(key,entry)}return ++entry.count<=max}
async function readLimited(body,max){if(!body)return new Uint8Array();let bytes=0;const chunks=[],reader=body.getReader();try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>max)throw Error('too large');chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}const result=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.length}return result}
const cache=new Map()
async function life(req,url,ip){if(req.method!=='POST'||!sameOrigin(req,url)||req.headers.get('x-alm-public')!=='1'||(await readLimited(req.body,1)).length)return json({error:'不支援的請求'},403);if(!allowed('api:'+ip,25,60000))return json({error:'請稍後重試'},429)
 const q=url.searchParams;let target,ttl;const valid=key=>[...q.keys()].length===1&&q.getAll(key).length===1
 if(url.pathname==='/api/life/holidays'&&valid('year')&&/^20\d\d$/.test(q.get('year'))&&+q.get('year')>=2018){target=new URL('https://data.ntpc.gov.tw/api/datasets/308dcd75-6434-45bc-a95f-584da4fed251/json');target.searchParams.set('$filter','year eq '+q.get('year'));target.searchParams.set('size','400');ttl=86400000}
 else if(url.pathname==='/api/life/rate'&&valid('base')&&['USD','JPY','EUR','KRW','GBP','HKD'].includes(q.get('base'))){target=new URL('https://api.frankfurter.dev/v2/rate/'+q.get('base')+'/TWD');ttl=3600000}
 else return json({error:'不支援的查詢'},400)
 const old=cache.get(target.href);if(old&&Date.now()-old.fetchedAt<ttl)return json(old)
 if(!allowed('upstream',20,60000))return json({error:'請稍後重試'},429)
 try{const result=await fetch(target,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(10000)});if(!result.ok||!result.headers.get('content-type')?.includes('json'))throw Error();const data=JSON.parse(new TextDecoder().decode(await readLimited(result.body,512*1024)));const item={fetchedAt:Date.now(),data};if(cache.size>=32)cache.delete(cache.keys().next().value);cache.set(target.href,item);return json(item)}catch{return json({error:'公開來源暫時無法取得'},502)}
}
export default {async fetch(req,env){try{
 const url=new URL(req.url),p=url.pathname,ip=req.headers.get('cf-connecting-ip')||'unknown'
 if(!/^[a-f0-9]{64}$/.test(env.ALM_ACCESS_HASH||'')||!env.ALM_SIGNING_KEY||env.ALM_SIGNING_KEY.length<32)return send('服務尚未設定',503)
 if(p==='/access'&&req.method==='POST'){if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded'))return login('登入表單格式不符，請重新輸入。',403);const form=new URLSearchParams(new TextDecoder().decode(await readLimited(req.body,1024)));if(!sameOrigin(req,url,form.get('csrf')||''))return login('登入安全檢查未通過。請重新輸入密碼；若仍無法登入，請以 Chrome 或 Safari 開啟此網址。',403);if(!allowed('login:'+ip,8,600000))return login('嘗試次數過多，請稍後再試。',429);const pw=form.get('password')||'';if(!pw||pw.length>128||!equal(await digest(pw),env.ALM_ACCESS_HASH))return login('密碼不正確，請再試一次。',401);const value=(Date.now()+28800000)+'.'+hex(crypto.getRandomValues(new Uint8Array(16)));return redirect('/',cookie(value+'.'+await sign(value,env.ALM_SIGNING_KEY)))}
 if(p==='/access/logout'&&req.method==='POST'){if(!sameOrigin(req,url))return send('拒絕跨站請求',403);return redirect('/access',cookie(''))}
 const authed=await authenticated(req,env)
 if(p==='/access'&&req.method==='GET')return authed?redirect('/'):login()
 if(!authed)return p.startsWith('/api/')||p.startsWith('/assets/')||p.includes('.')?send('需要登入',401):redirect('/access')
 if(p==='/api/access/session')return json({authenticated:true})
 if(p.startsWith('/api/life/'))return await life(req,url,ip)
 if(p.startsWith('/api/')||p==='/sw.js'||p.includes('manifest'))return send('不提供此服務',404)
 if(!['GET','HEAD'].includes(req.method))return send('方法不支援',405)
 const item=ASSETS[p]||(!p.includes('.')?ASSETS['/index.html']:null)
 if(!item)return send('找不到資源',404)
 return send(req.method==='HEAD'?null:Uint8Array.from(atob(item.data),c=>c.charCodeAt(0)),200,{'Content-Type':item.type})
 }catch{return send('請求無法處理',400)}}}

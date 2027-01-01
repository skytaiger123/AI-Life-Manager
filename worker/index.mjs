/* global ASSETS, mCookie, M_COOKIE, memberV17 */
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
const cookie=value=>cookieName+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(value?28800:0)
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
function login(message='',status=200){const nonce=hex(crypto.getRandomValues(new Uint8Array(16)));return send(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AI 人生事務管家｜登入</title><style>*{box-sizing:border-box}body{margin:0;background:#f0f5f8;color:#153348;font:16px system-ui,sans-serif;min-height:100vh;display:grid;place-items:center;padding:24px}.card{width:min(100%,420px);padding:36px;background:white;border:1px solid #d4e1e7;border-radius:24px;box-shadow:0 15px 50px #15334815}.logo{display:grid;place-items:center;background:#087c73;color:white;border-radius:16px;width:58px;height:58px;font-size:28px;font-weight:800}h1{font-size:25px;margin:20px 0 8px}p{line-height:1.7;color:#506675}label{display:block;font-weight:700;margin:24px 0 8px}input,button{width:100%;padding:15px;border-radius:12px;font:inherit}input{border:1px solid #a6bac4}button{margin:14px 0;background:#087c73;color:white;border:0;font-weight:bold;cursor:pointer}.notice{background:#fff3d6;padding:12px;border-radius:10px;color:#713b00}small{display:block;line-height:1.7;color:#506675}</style><main class="card"><div class="logo">L</div><h1>AI 人生事務管家</h1><p>把忙碌的每一天，安排得更簡單。</p><form method="post" action="/access"><input type="hidden" name="csrf" value="${nonce}"><label for="password">體驗邀請碼</label><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="128" autofocus><button type="submit">下一步：會員登入</button></form>${message?'<p role="alert" class="notice">'+message+'</p>':''}<p><a href="/access/independent" style="color:#087c73">已有獨立會員帳號？點此登入</a> · <a href="/admin" style="color:#087c73">管理員</a></p><small>體驗邀請碼通過後，使用個人 ChatGPT 帳號確認身分。每個會員的行程存於此瀏覽器的獨立資料庫；共用裝置仍請使用個別瀏覽器設定檔。</small></main></html>`,status,{'Content-Type':'text/html; charset=utf-8','Set-Cookie':'__Host-alm_login='+nonce+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=600'})}
const SIGNIN='/signin-with-chatgpt?return_to=%2Fmember'
const SIGNOUT='/signout-with-chatgpt?return_to=%2Faccess'
async function memberScope(req){
 const id=req.headers.get('oai-authenticated-user-id'),email=req.headers.get('oai-authenticated-user-email')
 if(!id||!email||id.length>512||email.length>512)return null
 return digest('alm.member.v1:'+id)
}
function memberPage(){return send(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>AI 人生事務管家｜會員登入</title><style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f0f5f8;color:#153348;font:16px system-ui,sans-serif;padding:24px}main{width:min(100%,420px);border-radius:24px;background:white;padding:36px;box-shadow:0 15px 50px #15334815}h1{font-size:25px}p{line-height:1.7;color:#506675}a{display:block;text-align:center;text-decoration:none;padding:15px;border-radius:12px;background:#087c73;color:#fff;font-weight:700;margin:20px 0}small{line-height:1.7;color:#506675}button{border:0;background:none;color:#087c73;font:inherit;cursor:pointer}</style><main><h1>登入個人事務管家</h1><p>邀請碼驗證成功。使用自己的 ChatGPT 帳號，即可開啟專屬的行事曆與待辦。</p><a href="${SIGNIN}" target="_top">使用 ChatGPT 帳號登入</a><small>我們不取得你的帳號密碼。行程資料保留於此瀏覽器，不會上傳雲端。舊版共用資料庫保留，不會自動歸入任何會員。<br>不需 ChatGPT 的新會員請<a href="/access/independent">使用獨立會員登入</a>。</small><form method="post" action="/access/logout"><button type="submit">返回登入</button></form></main></html>`,200,{'Content-Type':'text/html; charset=utf-8'})}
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
// Public guest workspace: only static app resources and bounded public-information
// queries. Never issue a member scope, authenticate a guest, or touch member data.
const GUEST_ROUTES=new Set(['/','/calendar','/tasks','/notices','/assistant','/assistant/planning','/life','/efficiency','/personal','/search','/reports','/settings','/settings/data','/settings/security','/guide','/sync'])
function guestEnabled(env){return env.ALM_V17_ENABLED==='staged'||env.ALM_V17_ENABLED==='1'}
async function guestResponse(req,url,ip){
 const p=url.pathname
 if(p.startsWith('/api/life/'))return life(req,url,ip)
 if(!['GET','HEAD'].includes(req.method))return null
 const page=GUEST_ROUTES.has(p),item=page?ASSETS['/index.html']:((p.startsWith('/assets/')||p.startsWith('/icons/')||p==='/favicon.svg'||p==='/favicon.ico')?ASSETS[p]:null)
 if(!item)return null
 let body=Uint8Array.from(atob(item.data),c=>c.charCodeAt(0))
 if(page)body=encoder.encode(new TextDecoder().decode(body).replace('<head>','<head><meta name="alm-member-mode" content="guest">'))
 return send(req.method==='HEAD'?null:body,200,{'Content-Type':item.type})
}
export default {async fetch(req,env,ctx){try{
 const url=new URL(req.url),p=url.pathname,ip=req.headers.get('cf-connecting-ip')||'unknown'
 const staged=env.ALM_V17_ENABLED==='staged'
 if(guestEnabled(env)&&!readCookie(req,M_COOKIE)&&!readCookie(req,cookieName)){const guest=await guestResponse(req,url,ip);if(guest)return guest}
 if(staged&&p==='/access/legacy'&&req.method==='GET')return redirect('/access/legacy-login',mCookie(M_COOKIE,'',0))
 if(staged&&p==='/access'&&req.method==='GET')return redirect('/access/independent')
 if(env.ALM_V17_ENABLED==='1'||(env.ALM_V17_ENABLED==='staged'&&(p==='/admin'||p.startsWith('/account')||p==='/access/independent'||['/access/login','/access/register','/access/recover','/access/email-reset'].includes(p)||p.startsWith('/api/member/')||readCookie(req,M_COOKIE))))return await memberV17(req,env,url,ip,ctx)
 if(!/^[a-f0-9]{64}$/.test(env.ALM_ACCESS_HASH||'')||!env.ALM_SIGNING_KEY||env.ALM_SIGNING_KEY.length<32)return send('服務尚未設定',503)
 if(p==='/access'&&req.method==='POST'){if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded'))return login('登入表單格式不符，請重新輸入。',403);const form=new URLSearchParams(new TextDecoder().decode(await readLimited(req.body,1024)));if(!sameOrigin(req,url,form.get('csrf')||''))return login('登入安全檢查未通過。請重新輸入密碼；若仍無法登入，請以 Chrome 或 Safari 開啟此網址。',403);if(!allowed('login:'+ip,8,600000))return login('嘗試次數過多，請稍後再試。',429);const pw=form.get('password')||'';if(!pw||pw.length>128||!equal(await digest(pw),env.ALM_ACCESS_HASH))return login('密碼不正確，請再試一次。',401);const value=(Date.now()+28800000)+'.'+hex(crypto.getRandomValues(new Uint8Array(16)));return redirect('/member',cookie(value+'.'+await sign(value,env.ALM_SIGNING_KEY)))}
 if(p==='/access/logout'&&req.method==='POST'){if(!sameOrigin(req,url))return send('拒絕跨站請求',403);return redirect(SIGNOUT,cookie(''))}
 const authed=await authenticated(req,env)
 if((p==='/access'||(staged&&p==='/access/legacy-login'))&&req.method==='GET')return authed?redirect('/member'):login()
 if(!authed&&guestEnabled(env)){const guest=await guestResponse(req,url,ip);if(guest)return guest}
 if(!authed)return p.startsWith('/api/')||p.startsWith('/assets/')||p.includes('.')?send('需要登入',401):redirect(staged?'/access/independent':'/access')
 const scope=await memberScope(req)
 if(p==='/member'&&req.method==='GET')return scope?redirect('/'):memberPage()
 if(!scope)return p.startsWith('/api/')||p.startsWith('/assets/')||p.includes('.')?send('需要會員登入',401):redirect(staged?'/access/independent':'/member')
 if(p==='/api/access/session')return json({authenticated:true,scope})
 if(p.startsWith('/api/life/'))return await life(req,url,ip)
 if(p.startsWith('/api/')||p==='/sw.js'||p.includes('manifest'))return send('不提供此服務',404)
 if(!['GET','HEAD'].includes(req.method))return send('方法不支援',405)
 const item=ASSETS[p]||(!p.includes('.')?ASSETS['/index.html']:null)
 if(!item)return send('找不到資源',404)
 let body=Uint8Array.from(atob(item.data),c=>c.charCodeAt(0))
 if(item.type.startsWith('text/html')){const html=new TextDecoder().decode(body).replace('<head>','<head><meta name="alm-member-scope" content="'+scope+'">');body=encoder.encode(html)}
 return send(req.method==='HEAD'?null:body,200,{'Content-Type':item.type})
 }catch{return send('請求無法處理',400)}}}

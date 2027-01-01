import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../dist/server/index.js'
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;');sql.exec(readFileSync('drizzle/0000_membership.sql','utf8'));sql.exec(readFileSync('drizzle/0001_member_security.sql','utf8'))
const db={
 prepare(query){return {bind(...args){return {async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}},query,args}}}},
 async batch(items){sql.exec('BEGIN');try{const r=[];for(const x of items)r.push(await x.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}
}
const env={DB:db,ALM_V17_ENABLED:'1',ALM_MEMBER_PEPPER:'test-only-'.repeat(8),ALM_ADMIN_EMAIL:'owner@example.test'}
const origin='https://test.example'
const owner={'oai-authenticated-user-id':'owner-test','oai-authenticated-user-email':'owner@example.test'}
const req=(path,options={})=>worker.fetch(new Request(origin+path,options),env)
const jar=(res,name)=>{const found=res.headers.getSetCookie().find(v=>v.startsWith(name+'='));return found?.split(';')[0]||''}
const form=async(path,fields,headers={},displayPath=path)=>{
 const get=await req(displayPath,{headers});const html=await get.text();const csrf=html.match(/name="csrf" value="([a-f0-9]{32})"/)?.[1];assert.ok(csrf,html.slice(0,200))
 const c=jar(get,'__Host-alm_form');return req(path,{method:'POST',headers:{...headers,cookie:[headers.cookie,c].filter(Boolean).join('; '),origin,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...fields,csrf})})
}
assert.equal((await req('/api/access/session')).status,401)
assert.equal((await req('/admin',{headers:{'oai-authenticated-user-id':'other','oai-authenticated-user-email':'other@example.test'}})).status,403)
assert.equal((await req('/admin')).status,200)
assert.equal((await req('/admin',{method:'POST',headers:{origin},body:'action=invite'})).status,200)
const invite=async(label)=>{const a=await form('/admin',{action:'invite',label},owner);assert.equal(a.status,200);const code=(await a.text()).match(/新邀請碼（僅顯示這一次，有效 7 天）：([a-f0-9]{32})/)[1];return code}
const pw='test-long-passphrase'
const register=async(name,code)=>{const a=await form('/access/register',{username:name,invite:code,password:pw,repeat:pw});assert.equal(a.status,200);return (await a.text()).match(/<code>([a-f0-9]{48})<\/code>/)[1]}
const code1=await invite('A'),recovery=await register('alice',code1)
assert.notEqual((await form('/access/register',{username:'replay',invite:code1,password:pw,repeat:pw})).status,200)
const code2=await invite('B');await register('bob',code2)
const login=async(username,password=pw)=>{const a=await form('/access/login',{username,password},{},'/access/independent');assert.equal(a.status,303);return jar(a,'__Host-alm_member')}
assert.equal((await form('/access/login',{username:'alice',password:'bad-password-long'},{},'/access/independent')).status,401)
const a=await login('alice'),b=await login('bob')
const sA=await (await req('/api/access/session',{headers:{cookie:a}})).json(),sB=await (await req('/api/access/session',{headers:{cookie:b}})).json();assert.notEqual(sA.scope,sB.scope)
const encrypted=JSON.stringify({format:'alm-encrypted-backup',version:1,kdf:'PBKDF2-SHA256',iterations:600000,cipher:'AES-256-GCM',salt:btoa('a'.repeat(16)),iv:btoa('b'.repeat(12)),ciphertext:btoa('c'.repeat(32))})
const scoped=async(path,cookie,options={})=>{const s=await (await req('/api/access/session',{headers:{cookie}})).json();return req(path,{...options,headers:{...options.headers,cookie,'x-alm-member-scope':s.scope||''}})}
const write=(cookie,revision,e=encrypted)=>scoped('/api/member/snapshot',cookie,{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({revision,encrypted:e})})
assert.equal((await req('/api/member/snapshot',{headers:{cookie:a,'x-alm-member-scope':sB.scope}})).status,403)
assert.equal((await write(a,0,'plaintext')).status,400)
assert.equal((await write(a,0)).status,200);assert.equal((await write(a,0)).status,409);assert.equal((await write(a,1)).status,200)
assert.equal((await (await scoped('/api/member/snapshot',b)).json()).revision,0)
assert.equal((await (await scoped('/api/member/snapshot',a)).json()).revision,2)
const id=sql.prepare('SELECT id FROM alm_members WHERE username=?').get('alice').id
assert.equal((await form('/admin',{action:'local_only',id},owner)).status,200);assert.equal((await write(a,2)).status,403)
await form('/admin',{action:'member',id},owner)
const fresh=await form('/access/recover',{username:'alice',recovery,password:'test-new-long-password',repeat:'test-new-long-password'});assert.equal(fresh.status,200)
assert.equal((await req('/api/access/session',{headers:{cookie:a}})).status,401)
assert.equal((await form('/access/recover',{username:'alice',recovery,password:pw,repeat:pw})).status,401)
const a2=await login('alice','test-new-long-password')
const change=await form('/account',{old:'test-new-long-password',password:'test-changed-long-password',repeat:'test-changed-long-password'},{cookie:a2});assert.equal(change.status,200)
assert.equal((await req('/api/access/session',{headers:{cookie:a2}})).status,401)
const a3=await login('alice','test-changed-long-password')
assert.equal((await form('/admin',{action:'disable',id},owner)).status,200);assert.equal((await req('/api/access/session',{headers:{cookie:a3}})).status,401)
assert.equal((await form('/admin',{action:'delete',id,confirm:'not-alice'},owner)).status,400)
assert.equal((await form('/admin',{action:'delete',id,confirm:'alice'},owner)).status,200)
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM alm_snapshots WHERE member_id=?').get(id).n,0)
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM alm_members').get().n,1)
assert.ok(sql.prepare('SELECT COUNT(*) AS n FROM alm_audit').get().n>5)
console.log('STEP23 membership: invitation, login, two-user separation, encrypted sync CAS, role, recovery, session revocation, disable/delete and audit passed')

// STEP24: separate account for TOTP, device revocation and history ownership.
const code3=await invite('C');await register('carol',code3)
const c=await login('carol'),c2=await login('carol')
const cid=sql.prepare('SELECT id FROM alm_members WHERE username=?').get('carol').id
const devices=await req('/account/devices',{headers:{cookie:c}});assert.equal(devices.status,200);assert.match(await devices.text(),/登入裝置/)
const other=sql.prepare('SELECT public_id FROM alm_sessions WHERE member_id=? ORDER BY created_at DESC LIMIT 1').get(cid).public_id
assert.equal((await form('/account/devices',{id:other},{cookie:b})).status,200)
assert.equal((await req('/api/access/session',{headers:{cookie:c2}})).status,200)
assert.equal((await form('/account/devices',{action:'others'},{cookie:c})).status,200)
assert.equal((await req('/api/access/session',{headers:{cookie:c2}})).status,401)
assert.equal((await req('/api/access/session',{headers:{cookie:c}})).status,200)
assert.equal((await write(c,0)).status,200)
for(let rev=1;rev<=12;rev++)assert.equal((await write(c,rev)).status,200)
const history=await (await scoped('/api/member/history',c)).json()
assert.equal(history.versions.length,10);assert.equal(history.versions[0].revision,12);assert.equal(history.versions[9].revision,3)
assert.equal((await scoped('/api/member/history?revision=12',b)).status,404)
assert.equal((await scoped('/api/member/history?revision=12',c)).status,200)
const enrollment=await form('/account/2fa',{action:'start',password:pw},{cookie:c});assert.equal(enrollment.status,200)
const seed32=(await enrollment.text()).match(/<code>([A-Z2-7]{32})<\/code>/)[1]
assert.ok(!sql.prepare('SELECT sealed FROM alm_mfa_pending WHERE member_id=?').get(cid).sealed.includes(seed32))
function un32(s){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let n=0,bits=0,out=[];for(const x of s){n=n<<5|a.indexOf(x);bits+=5;if(bits>=8){bits-=8;out.push(n>>>bits&255)}}return Uint8Array.from(out)}
async function otp(step){const key=await crypto.subtle.importKey('raw',un32(seed32),{name:'HMAC',hash:'SHA-1'},false,['sign']);const input=new ArrayBuffer(8);new DataView(input).setBigUint64(0,BigInt(step));const h=new Uint8Array(await crypto.subtle.sign('HMAC',key,input));return String((new DataView(h.buffer).getUint32(h[19]&15)&0x7fffffff)%1000000).padStart(6,'0')}
const step=Math.floor(Date.now()/30000),otp1=await otp(step-1),otp2=await otp(step)
assert.equal((await form('/account/2fa',{action:'enable',password:pw,otp:otp1},{cookie:c})).status,200)
assert.equal((await form('/access/login',{username:'carol',password:pw},{},'/access/independent')).status,401)
assert.equal((await form('/access/login',{username:'carol',password:pw,otp:otp1},{},'/access/independent')).status,401)
const loginOtp=await form('/access/login',{username:'carol',password:pw,otp:otp2},{},'/access/independent');assert.equal(loginOtp.status,303)
assert.equal((await form('/access/login',{username:'carol',password:pw,otp:otp2},{},'/access/independent')).status,401)
assert.equal((await form('/admin',{action:'delete',id:cid,confirm:'carol'},owner)).status,200)
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM alm_snapshot_history WHERE member_id=?').get(cid).n,0)
assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM alm_mfa WHERE member_id=?').get(cid).n,0)
console.log('STEP24: device ownership and remote logout, history retention and isolation, TOTP setup/login/replay, encrypted seed and deletion passed')

// Optional provider: verify/reset with intercepted synthetic messages, never send a real email.
assert.match(await (await req('/access/email-reset')).text(),/尚未啟用/)
const code4=await invite('D');await register('david',code4);const d=await login('david')
const originalFetch=globalThis.fetch;let transmitted=[]
globalThis.fetch=async(url,opts)=>{assert.equal(url,'https://api.resend.com/emails');const body=JSON.parse(opts.body);transmitted.push(body);return new Response('{}',{status:200})}
env.ALM_MAIL_ENABLED='1';env.ALM_MAIL_API_KEY='fixture-only';env.ALM_MAIL_FROM='test@example.test'
const email='david@example.test'
try{
 assert.equal((await form('/account/email',{action:'send',email,password:pw},{cookie:d})).status,200)
 assert.equal(transmitted.length,1);assert.equal(transmitted[0].to[0],email)
 const verifyCode=transmitted[0].text.match(/[a-f0-9]{48}/)[0]
 assert.equal((await form('/account/email',{action:'confirm',email,password:pw,code:verifyCode},{cookie:d})).status,200)
 assert.equal((await form('/account/email',{action:'confirm',email,password:pw,code:verifyCode},{cookie:d})).status,400)
 assert.equal((await form('/access/email-reset',{action:'send',username:'not-a-user',email})).status,200)
 assert.equal(transmitted.length,1)
 assert.equal((await form('/access/email-reset',{action:'send',username:'david',email})).status,200)
 assert.equal(transmitted.length,2)
 const resetCode=transmitted[1].text.match(/[a-f0-9]{48}/)[0],newPassword='test-email-reset-long'
 assert.equal((await form('/access/email-reset',{action:'reset',username:'david',email,code:resetCode,password:newPassword,repeat:newPassword})).status,200)
 assert.equal((await form('/access/email-reset',{action:'reset',username:'david',email,code:resetCode,password:pw,repeat:pw})).status,401)
 assert.equal((await req('/api/access/session',{headers:{cookie:d}})).status,401)
 assert.ok(await login('david',newPassword))
}finally{globalThis.fetch=originalFetch;delete env.ALM_MAIL_ENABLED;delete env.ALM_MAIL_API_KEY;delete env.ALM_MAIL_FROM}
console.log('STEP24 optional email: disabled by default, mock transport verification, token replay and reset/revocation passed')

const publicStaged={...env,ALM_V17_ENABLED:'staged',ALM_ACCESS_HASH:'a'.repeat(64),ALM_SIGNING_KEY:'legacy-test-key-'.repeat(4)}
const stagedReq=(path,options={})=>worker.fetch(new Request(origin+path,options),publicStaged)
const entry=await stagedReq('/')
assert.equal(entry.status,200)
const guestHtml=await entry.text()
assert.match(guestHtml,/name="alm-member-mode" content="guest"/)
assert.doesNotMatch(guestHtml,/name="alm-member-scope"/)
const independentPage=await stagedReq('/access/independent')
assert.equal(independentPage.status,200)
const independentHtml=await independentPage.text()
assert.match(independentHtml,/不需要 ChatGPT 帳號/)
assert.match(independentHtml,/免密碼直接使用訪客版/)
assert.equal((await stagedReq('/access/register')).status,200)
assert.equal((await stagedReq('/api/member/snapshot')).status,401)
assert.equal((await stagedReq('/api/access/session')).status,401)
assert.equal((await stagedReq('/api/member/history')).status,401)
assert.equal((await stagedReq('/api/member/snapshot',{method:'POST',headers:{origin,'content-type':'application/json','x-alm-member-scope':sB.scope},body:JSON.stringify({revision:0,encrypted})})).status,401)
assert.equal((await stagedReq('/account')).headers.get('location'),'/access/independent')
const logged=await stagedReq('/',{headers:{cookie:b}})
assert.equal(logged.status,200)
assert.match(await logged.text(),new RegExp('name="alm-member-scope" content="'+sB.scope+'"'))
const expired=await stagedReq('/',{headers:{cookie:'__Host-alm_member='+ '0'.repeat(64)}})
assert.equal(expired.status,200)
assert.match(await expired.text(),/name="alm-member-mode" content="guest"/)
console.log('Guest direct access, independent login, registration and member data protection passed')

// V1.9.5: invitation is optional while supplied invitations still require validation.
const registrationPage=await (await req('/access/register')).text()
assert.match(registrationPage,/個別邀請碼（選填）/)
assert.ok(!registrationPage.match(/<input[^>]*name="invite"[^>]*\brequired\b/))
const openHeaders={'cf-connecting-ip':'192.0.2.10'}
const newFields={password:pw,repeat:pw}
const openRegister=(username,extra={})=>form('/access/register',{...newFields,username,...extra},openHeaders)
const omitted=await openRegister('open-one')
assert.equal(omitted.status,200);assert.match(await omitted.text(),/<code>[a-f0-9]{48}<\/code>/)
const blank=await openRegister('open-two',{invite:'  '})
assert.equal(blank.status,200)
assert.equal((await openRegister('open-one')).status,409)
assert.equal((await openRegister('invalid-format',{invite:'wrong'})).status,400)
assert.equal((await openRegister('invalid-invite',{invite:'f'.repeat(32)})).status,400)
assert.equal((await openRegister('reused-invite',{invite:code1})).status,400)
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM alm_members WHERE username IN ('invalid-format','invalid-invite','reused-invite')").get().n,0)
assert.equal(sql.prepare("SELECT role FROM alm_members WHERE username='open-one'").get().role,'member')
const openLogin=await form('/access/login',{username:'open-one',password:pw},openHeaders,'/access/independent')
assert.equal(openLogin.status,303)
const openCookie=jar(openLogin,'__Host-alm_member')
assert.notEqual((await (await req('/api/access/session',{headers:{cookie:openCookie}})).json()).scope,sB.scope)
assert.equal((await (await scoped('/api/member/snapshot',openCookie)).json()).revision,0)
assert.equal((await req('/api/member/snapshot',{headers:{cookie:openCookie,'x-alm-member-scope':sB.scope}})).status,403)
const deniedAdmin=await req('/admin',{headers:{cookie:openCookie}})
assert.match(await deniedAdmin.text(),/僅網站擁有者可進入管理後台/)
const deniedWrite=await req('/admin',{method:'POST',headers:{cookie:openCookie,origin,'content-type':'application/x-www-form-urlencoded'},body:'action=invite&label=unauthorized'})
assert.match(await deniedWrite.text(),/僅網站擁有者可進入管理後台/)
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM alm_invites WHERE label='unauthorized'").get().n,0)
assert.equal((await openRegister('open-three')).status,200)
assert.equal((await openRegister('open-four')).status,200)
assert.equal((await openRegister('open-five')).status,429)
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM alm_members WHERE username='open-five'").get().n,0)
assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM alm_audit WHERE event='member.registered.open'").get().n,4)
console.log('V1.9.5 optional invitation: omitted and blank, duplicate/invalid/reused rejection, login, scope isolation, no admin privilege and rate limit passed')

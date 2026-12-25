import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../dist/server/index.js'
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON;');sql.exec(readFileSync('drizzle/0000_membership.sql','utf8'))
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
const write=(cookie,revision,e=encrypted)=>req('/api/member/snapshot',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify({revision,encrypted:e})})
assert.equal((await write(a,0,'plaintext')).status,400)
assert.equal((await write(a,0)).status,200);assert.equal((await write(a,0)).status,409);assert.equal((await write(a,1)).status,200)
assert.equal((await (await req('/api/member/snapshot',{headers:{cookie:b}})).json()).revision,0)
assert.equal((await (await req('/api/member/snapshot',{headers:{cookie:a}})).json()).revision,2)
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

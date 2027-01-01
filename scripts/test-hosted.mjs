import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import worker from '../dist/server/index.js'
const origin='https://test.example',password='only-test-password',env={ALM_ACCESS_HASH:createHash('sha256').update(password).digest('hex'),ALM_SIGNING_KEY:'a-test-signing-key-at-least-32-bytes'}
const request=(p,opts={},vars=env)=>worker.fetch(new Request(origin+p,opts),vars)
assert.equal((await request('/',{},{})).status,503)
assert.equal((await request('/')).headers.get('location'),'/access')
assert.equal((await request('/calendar')).status,303)
assert.equal((await request('/assets/arbitrary.js')).status,401)
assert.equal((await request('/api/life/rate?base=USD')).status,401)
assert.match(await (await request('/access')).text(),/體驗邀請碼/)
const login=(pw,from=origin)=>request('/access',{method:'POST',headers:{origin:from,'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({password:pw})})
assert.equal((await login('wrong')).status,401)
assert.equal((await login(password,'https://other.example')).status,403)
const res=await login(password);assert.equal(res.status,303);assert.equal(res.headers.get('location'),'/member')
const cookie=res.headers.get('set-cookie').split(';')[0];assert.match(res.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/)
assert.equal((await request('/calendar',{headers:{cookie:cookie+'x'}})).status,303)
assert.equal((await request('/calendar',{headers:{cookie}})).headers.get('location'),'/member')
assert.equal((await request('/api/access/session',{headers:{cookie}})).status,401)
assert.match(await (await request('/member',{headers:{cookie}})).text(),/使用 ChatGPT 帳號登入/)
const memberA={'oai-authenticated-user-id':'mock-member-a','oai-authenticated-user-email':'a@example.test'}
const memberB={'oai-authenticated-user-id':'mock-member-b','oai-authenticated-user-email':'b@example.test'}
const headers={cookie,...memberA}
assert.equal((await request('/calendar',{headers:memberA})).headers.get('location'),'/access')
const page=await request('/calendar',{headers});assert.equal(page.status,200)
const scopeA=(await (await request('/api/access/session',{headers})).json()).scope
const scopeB=(await (await request('/api/access/session',{headers:{cookie,...memberB}})).json()).scope
assert.match(scopeA,/^[a-f0-9]{64}$/);assert.notEqual(scopeA,scopeB)
const html=await page.text();assert.ok(html.includes('name="alm-member-scope" content="'+scopeA+'"'));assert(!html.includes('mock-member-a'))
const asset=html.match(/src="(\/assets\/[^"]+)"/)[1]
assert.equal((await request(asset)).status,401);assert.equal((await request(asset,{headers:{cookie}})).status,401);assert.equal((await request(asset,{headers})).status,200)
assert.equal((await request('/sw.js',{headers})).status,404)
assert.equal((await request('/api/life/weather?city=kaohsiung&trial=1',{method:'POST',headers:{...headers,origin,'x-alm-public':'1'}})).status,400)
assert.equal((await request('/api/life/rate?base=BAD',{method:'POST',headers:{...headers,origin,'x-alm-public':'1'}})).status,400)
assert.equal((await request('/api/access/session',{headers})).status,200)
const logout=await request('/access/logout',{method:'POST',headers:{...headers,origin}});assert.equal(logout.status,303);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);assert.match(logout.headers.get('location'),/signout-with-chatgpt/)
const loginPage=await request('/access')
assert.equal(loginPage.headers.get('referrer-policy'),'same-origin')
const nonce=(await loginPage.text()).match(/name="csrf" value="([a-f0-9]{32})"/)[1]
const nonceCookie=loginPage.headers.get('set-cookie').split(';')[0]
const formPost=(headers,csrf=nonce)=>request('/access',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',...headers},body:new URLSearchParams({password,csrf})})
assert.equal((await formPost({origin:'null','sec-fetch-site':'same-origin'})).status,303)
assert.equal((await formPost({origin:'null',cookie:nonceCookie})).status,303)
assert.equal((await formPost({cookie:nonceCookie})).status,303)
assert.equal((await formPost({origin:'null'})).status,403)
assert.equal((await formPost({origin:'null','sec-fetch-site':'cross-site',cookie:nonceCookie})).status,403)
assert.equal((await formPost({origin:'https://other.example',cookie:nonceCookie})).status,403)
assert.equal((await formPost({cookie:nonceCookie},'wrong')).status,403)
console.log('Hosted invite, member identity, isolation, session, CSRF, asset and API security assertions passed')

const staged={...env,ALM_V17_ENABLED:'staged'}
for(const route of ['/','/calendar','/tasks','/notices','/assistant','/settings/data','/sync']){
 const guest=await request(route,{},staged)
 assert.equal(guest.status,200)
 const html=await guest.text()
 assert.match(html,/name="alm-member-mode" content="guest"/)
 assert.doesNotMatch(html,/name="alm-member-scope"/)
 assert.equal(guest.headers.get('cache-control'),'no-store')
}
assert.equal((await request(asset,{},staged)).status,200)
assert.equal((await request('/api/member/snapshot',{},staged)).status,503) // member service absent, no bypass
assert.equal((await request('/api/life/rate?base=USD',{method:'POST'},staged)).status,403)
assert.equal((await request('/sw.js',{},staged)).status,401)
assert.equal((await request('/access',{},staged)).headers.get('location'),'/access/independent')
assert.equal((await request('/access/legacy',{},staged)).headers.get('location'),'/access/legacy-login')
assert.match(await (await request('/access/legacy-login',{},staged)).text(),/體驗邀請碼/)
assert.equal((await request('/calendar',{headers:{cookie}},staged)).headers.get('location'),'/access/independent')
assert.match(await (await request('/member',{headers:{cookie}},staged)).text(),/使用 ChatGPT 帳號登入/)
assert.equal((await request('/calendar',{headers:{cookie,...memberA}},staged)).status,200)
assert.equal((await request('/assets/arbitrary.js',{},staged)).status,401)
assert.equal((await request('/api/access/session',{},staged)).status,401)
console.log('Default independent login and explicit legacy archive access regressions passed')

const {readFileSync}=await import('node:fs')
for(const n of ['06','07','08','09','10','11','12','13','14','16','17','18','19','20']){
 const path='/assets/alarm-'+n+'.mp3'
 assert.equal((await request(path)).status,401)
 const snd=await request(path,{headers})
 assert.equal(snd.status,200)
 assert.equal(snd.headers.get('content-type'),'audio/mpeg')
 assert.deepEqual(Buffer.from(await snd.arrayBuffer()),readFileSync('public'+path))
}
console.log('All 14 uploaded MP3 files: authenticated delivery, MIME and byte integrity passed')

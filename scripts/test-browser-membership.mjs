// CI-only hosted integration using an isolated in-memory SQLite adapter.
// No actual account, production server, email, or owner credential is used.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {chromium,expect} from '@playwright/test'
import worker from '../dist/server/index.js'
const sql=new DatabaseSync(':memory:')
sql.exec('PRAGMA foreign_keys=ON')
for(const p of ['0000_membership','0001_member_security'])sql.exec(readFileSync('drizzle/'+p+'.sql','utf8'))
const DB={prepare(query){return{bind(...args){return{async first(){return sql.prepare(query).get(...args)||null},async all(){return{results:sql.prepare(query).all(...args)}},async run(){return{meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}}}}},async batch(items){sql.exec('BEGIN');try{const r=[];for(const i of items)r.push(await i.run());sql.exec('COMMIT');return r}catch(e){sql.exec('ROLLBACK');throw e}}}
const env={DB,ALM_V17_ENABLED:'1',ALM_MEMBER_PEPPER:'ci-fixture-'.repeat(8),ALM_ADMIN_EMAIL:'owner@example.test'}
let origin=''
const server=createServer(async(req,res)=>{try{
 const chunks=[];for await(const c of req)chunks.push(c)
 const method=req.method,body=Buffer.concat(chunks),headers=new Headers()
 for(const [k,v] of Object.entries(req.headers))if(v!==undefined)headers.set(k,Array.isArray(v)?v.join(', '):v)
 // Never trust any browser-supplied owner header; owner fixture created below via direct Worker call.
 headers.delete('oai-authenticated-user-id');headers.delete('oai-authenticated-user-email')
 const response=await worker.fetch(new Request(origin+req.url,{method,headers,...(['GET','HEAD'].includes(method)?{}:{body})}),env)
 for(const [key,value] of response.headers)if(key!=='set-cookie')res.setHeader(key,value)
 if(response.headers.getSetCookie().length)res.setHeader('Set-Cookie',response.headers.getSetCookie())
 res.statusCode=response.status;res.end(Buffer.from(await response.arrayBuffer()))
 }catch{res.statusCode=500;res.end('fixture server error')}})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));origin='http://127.0.0.1:'+server.address().port
let browser
try{
 const owner={'oai-authenticated-user-id':'fixture-owner','oai-authenticated-user-email':'owner@example.test'}
 const form=await worker.fetch(new Request(origin+'/admin',{headers:owner}),env)
 const csrf=(await form.text()).match(/name="csrf" value="([a-f0-9]{32})"/)[1]
 const response=await worker.fetch(new Request(origin+'/admin',{method:'POST',headers:{...owner,origin,'content-type':'application/x-www-form-urlencoded',cookie:form.headers.getSetCookie()[0].split(';')[0]},body:new URLSearchParams({action:'invite',label:'browser fixture',csrf})}),env)
 const invite=(await response.text()).match(/新邀請碼（僅顯示這一次，有效 7 天）：([a-f0-9]{32})/)[1]
 browser=await chromium.launch(process.env.ALM_TEST_CHROMIUM?{executablePath:process.env.ALM_TEST_CHROMIUM,args:['--no-sandbox']}:undefined)
 const desktop=await browser.newContext({viewport:{width:1440,height:900}}),mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const a=await desktop.newPage(),b=await mobile.newPage(),password='fixture-account-long-password',pass='fixture-sync-long-passphrase'
 const guest=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const g=await guest.newPage()
 await g.goto(origin+'/')
 await expect(g.getByRole('heading',{name:'今日總覽'})).toBeVisible({timeout:15000})
 await expect(g.getByText(/免密碼訪客模式/)).toBeVisible()
 await task(g,'訪客專用待辦')
 await g.reload()
 await expect(g.getByRole('button',{name:'編輯 訪客專用待辦'})).toBeVisible()
 assert.equal((await guest.request.get(origin+'/api/member/snapshot')).status(),401)
 await g.goto(origin+'/sync')
 await expect(g.getByText(/雲端同步須登入獨立會員/)).toBeVisible()
 await a.goto(origin+'/access/register')
 await a.getByLabel('個別邀請碼').fill(invite)
 await a.getByLabel(/會員帳號/).fill('browser-test')
 await a.getByLabel('個人密碼（至少 12 字元）',{exact:true}).fill(password)
 await a.getByLabel('再次輸入個人密碼').fill(password)
 await a.getByRole('button',{name:'建立會員'}).click()
 await expect(a.getByRole('heading',{name:'會員已建立'})).toBeVisible()
 async function login(page){await page.goto(origin+'/access/independent');await page.getByLabel('會員帳號',{exact:true}).fill('browser-test');await page.getByLabel('個人密碼',{exact:true}).fill(password);await page.getByRole('button',{name:'登入',exact:true}).click();await expect(page.getByRole('heading',{name:'今日總覽'})).toBeVisible({timeout:15000})}
 await login(a);await login(b)
 await login(g)
 await g.goto(origin+'/tasks?filter=all')
 await expect(g.getByRole('heading',{name:'任務管理'})).toBeVisible()
 await expect(g.getByRole('button',{name:'編輯 訪客專用待辦'})).toHaveCount(0)
 // Wait for the actual POST response and redirect before starting a fresh guest navigation.
 // An immediate goto() can cancel the form submission and preserve the member cookie.
 const logoutResponse=await Promise.all([
   g.waitForResponse(r=>r.url()===origin+'/access/logout'&&r.request().method()==='POST'),
   g.getByRole('button',{name:'登出',exact:true}).click()
 ]).then(([r])=>r)
 assert.equal(logoutResponse.status(),303)
 await expect(g.getByRole('heading',{name:'AI 人生事務管家｜會員登入'})).toBeVisible({timeout:15000})
 assert.equal((await guest.request.get(origin+'/api/access/session')).status(),401)
 await g.goto(origin+'/tasks?filter=all')
 await expect(g.getByText(/免密碼訪客模式/)).toBeVisible()
 await expect(g.getByRole('button',{name:'編輯 訪客專用待辦'})).toBeVisible()
 await guest.close()
 async function task(page,name){await page.goto(origin+'/tasks?filter=all');await page.getByRole('button',{name:'新增任務'}).click();await page.getByLabel('任務名稱').fill(name);await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByRole('button',{name:'編輯 '+name})).toBeVisible()}
 await task(a,'同步測試待辦')
 await a.goto(origin+'/sync')
 await a.getByRole('button',{name:'檢查同步狀態'}).click();await expect(a.getByText('版本 0 · 尚無快照')).toBeVisible()
 await a.getByLabel('同步密語（12–128 字元）').fill(pass);await a.getByLabel('再次輸入密語（上傳時需要）').fill(pass)
 await a.getByLabel('我已備份並確認取代雲端版本').check();await a.getByRole('button',{name:'加密並上傳'}).click();await expect(a.getByText('已成功上傳加密版本 1')).toBeVisible({timeout:20000})
 await b.goto(origin+'/sync');await b.getByRole('button',{name:'檢查同步狀態'}).click();await expect(b.getByText(/版本 1 ·/)).toBeVisible()
 await b.getByLabel('同步密語（12–128 字元）').fill(pass);await b.getByRole('button',{name:'解密並預覽'}).click();await expect(b.getByText(/預覽：行程 0 筆、任務 1 筆/)).toBeVisible({timeout:20000})
 await b.getByLabel('輸入「還原」確認').fill('還原');await b.getByRole('button',{name:'確認還原'}).click();await expect(b.getByText('已還原雲端版本到此裝置')).toBeVisible()
 // Use SPA links so the in-memory synchronization key remains available.
 await a.getByLabel('同步密語（12–128 字元）').fill(pass);await a.getByRole('button',{name:'啟用本次自動同步'}).click();await expect(a.getByText(/自動同步已啟用/)).toBeVisible()
 await b.getByLabel('同步密語（12–128 字元）').fill(pass);await b.getByRole('button',{name:'啟用本次自動同步'}).click();await expect(b.getByText(/自動同步已啟用/)).toBeVisible()
 await a.bringToFront()
 await a.getByRole('link',{name:'任務管理',exact:true}).click();await a.getByRole('button',{name:'新增任務'}).click();await a.getByLabel('任務名稱').fill('自動同步新增');await a.getByRole('button',{name:'儲存任務'}).click()
 await a.getByRole('link',{name:'同步',exact:true}).click();await expect(a.getByText(/已自動同步，雲端版本 2/)).toBeVisible({timeout:45000})
 await b.bringToFront();await expect(b.getByText(/已自動同步，雲端版本 2/)).toBeVisible({timeout:45000})
 await b.locator('nav.mobile-nav a[href="/tasks"]').click();await b.getByRole('button',{name:'全部',exact:true}).click();await expect(b.getByRole('button',{name:'編輯 自動同步新增'})).toBeVisible()
 await a.goto(origin+'/account/devices');await a.getByRole('button',{name:'登出所有其他裝置'}).click();await expect(a.getByText('已登出所有其他裝置')).toBeVisible()
 await b.goto(origin+'/tasks?filter=all')
 await expect(b.getByText(/免密碼訪客模式/)).toBeVisible()
 await expect(b.getByRole('button',{name:'編輯 自動同步新增'})).toHaveCount(0)
 assert.equal((await mobile.request.get(origin+'/api/member/snapshot')).status(),401)
 await b.goto(origin+'/account');await expect(b.getByRole('heading',{name:'AI 人生事務管家｜會員登入'})).toBeVisible()
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM alm_snapshot_history').get().n,1)
 console.log('Hosted browser integration: password-free guest, guest/member isolation, synthetic registration, two browser contexts, encrypted manual and automatic sync, remote logout passed.')
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));sql.close()}

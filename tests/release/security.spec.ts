import {test,expect,type Page} from '@playwright/test'
import {readFile} from 'node:fs/promises'
const pass='test-encryption-secret-123'
const loginPass='test-account-password-123'
async function addTask(page:Page,title:string){await page.goto('/tasks?filter=all');await page.getByRole('button',{name:'新增任務'}).click();await page.getByLabel('任務名稱').fill(title);await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByRole('button',{name:'編輯 '+title})).toBeVisible()}
async function key(page:Page,p=pass,repeat=false){await page.getByLabel('備份加密密語（12–128 字元）',{exact:true}).fill(p);if(repeat)await page.getByLabel('再次輸入備份加密密語（匯出或上傳時需要）').fill(p)}
async function login(page:Page,name:string,create:boolean){await page.goto('/settings/security');await page.getByRole('button',{name:'檢查本機備份服務'}).click();await page.getByLabel('本機帳號（英數、底線、連字號，3–40 字元）').fill(name);await page.getByLabel('本機帳號密碼').fill(loginPass);await page.getByRole('button',{name:create?'建立本機帳號':'登入本機帳號'}).click();await expect(page.getByText(name+' · 個人擁有者')).toBeVisible()}
async function restore(page:Page){await expect(page.getByRole('heading',{name:'加密備份還原預覽'})).toBeVisible();await expect(page.getByRole('button',{name:'確認還原加密備份'})).toBeDisabled();await page.getByLabel('我已另外保存現有資料，了解還原會取代本機資料').check();await page.getByLabel('輸入「還原」確認').fill('還原');await page.getByRole('button',{name:'確認還原加密備份'}).click();await expect(page.getByRole('status')).toHaveText('資料已還原')}
test('encrypted file download, wrong phrase, preview and restore without network',async({page,context})=>{
 await addTask(page,'檔案加密任務')
 const prototype=await page.request.get('/preview/step04-prototype.html');expect(prototype.headers()['content-security-policy']).toContain('sandbox allow-scripts');
 const response=await page.goto('/settings/security');expect(response?.headers()['content-security-policy']).toContain("script-src 'self'");expect(response?.headers()['x-frame-options']).toBe('DENY')
 await expect(page.getByText('離線啟動已就緒',{exact:false})).toBeVisible({timeout:20000})
 await context.setOffline(true);await key(page,pass,true)
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'下載加密備份'}).click();const saved=await download;const path=await saved.path();expect(path).toBeTruthy();const content=await readFile(path!,'utf8');expect(content).not.toContain('檔案加密任務')
 await addTask(page,'還原前新增任務')
 await page.goto('/settings/security');await page.getByLabel('選擇加密備份檔案').setInputFiles({name:'test.alm',mimeType:'application/json',buffer:Buffer.from(content)})
 await key(page,'incorrect-test-passphrase');await page.getByRole('button',{name:'解密並預覽檔案'}).click();await expect(page.getByRole('status')).toHaveText('密語不正確或加密檔案已損壞')
 await key(page);await page.getByRole('button',{name:'解密並預覽檔案'}).click();await restore(page)
 await page.goto('/tasks?filter=all');await expect(page.getByRole('button',{name:'編輯 檔案加密任務'})).toBeVisible();await expect(page.getByRole('button',{name:'編輯 還原前新增任務'})).toHaveCount(0)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('encrypted versioned vault transfer between distinct browser profiles',async({page,browser})=>{
 await addTask(page,'跨設定檔加密任務')
 const name='owner_'+crypto.randomUUID().slice(0,8);await login(page,name,true);await key(page,pass,true);await page.getByLabel('輸入「上傳」確認取代伺服器快照').fill('上傳')
 await page.getByRole('button',{name:'上傳加密快照'}).click();await expect(page.getByRole('status')).toHaveText('加密快照已儲存，版本 1')
 const another=await browser.newContext();try{const p=await another.newPage();await p.goto('http://127.0.0.1:4173/tasks?filter=all');await expect(p.getByRole('button',{name:'編輯 跨設定檔加密任務'})).toHaveCount(0);await p.goto('http://127.0.0.1:4173/settings/security');await p.getByRole('button',{name:'檢查本機備份服務'}).click();await p.getByLabel('本機帳號（英數、底線、連字號，3–40 字元）').fill(name);await p.getByLabel('本機帳號密碼').fill(loginPass);await p.getByRole('button',{name:'登入本機帳號'}).click();await expect(p.getByText(name+' · 個人擁有者')).toBeVisible();await key(p);await p.getByRole('button',{name:'下載並解密預覽伺服器快照'}).click();await restore(p);await p.goto('http://127.0.0.1:4173/tasks?filter=all');await expect(p.getByRole('button',{name:'編輯 跨設定檔加密任務'})).toBeVisible()}finally{await another.close()}
 await page.getByRole('button',{name:'登出本機帳號'}).click();await expect(page.getByRole('status')).toHaveText('已登出；原本的本機行事曆仍保留')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

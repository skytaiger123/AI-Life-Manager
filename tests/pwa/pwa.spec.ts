import {test,expect,type Page} from '@playwright/test'
import {readFile,writeFile} from 'node:fs/promises'
async function ready(page:Page){await page.goto('/');await expect(page.getByText('離線啟動已就緒',{exact:false})).toBeVisible({timeout:20000})}
async function task(page:Page,title:string){await page.goto('/tasks?filter=all');await page.getByRole('button',{name:'新增任務'}).click();await page.getByLabel('任務名稱').fill(title);await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByRole('button',{name:'編輯 '+title})).toBeVisible()}
test('manifest and icons; offline cold reload after precache, create task and persist',async({page,context,request})=>{
 await ready(page)
 const disabled=await request.get('/api/vault/status');expect((await disabled.json()).enabled).toBe(false);
 const manifest=await request.get('/manifest.webmanifest');expect(manifest.headers()['content-type']).toContain('application/manifest+json');const m=await manifest.json();expect(m.display).toBe('standalone')
 for(const icon of m.icons){const response=await request.get(icon.src);expect(response.ok()).toBe(true);expect(response.headers()['content-type']).toBe('image/png')}
 await context.setOffline(true);await page.reload();await expect(page.getByText('離線模式',{exact:true})).toBeVisible();await task(page,'離線持久任務');await page.reload();await expect(page.getByRole('button',{name:'編輯 離線持久任務'})).toBeVisible()
 await page.goto('/assistant');await expect(page.getByRole('heading',{name:'AI 私人秘書'})).toBeVisible()
 expect(await page.evaluate(async()=>{const names=await caches.keys();const paths=(await Promise.all(names.map(async n=>(await (await caches.open(n)).keys()).map(x=>new URL(x.url).pathname)))).flat();return paths.every(x=>!x.startsWith('/api/'))})).toBe(true)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('real service worker update waits for user and retains IndexedDB',async({page})=>{
 await ready(page);await task(page,'更新保留任務')
 const path='dist/sw.js',original=await readFile(path,'utf8');try{
  const priorCache=original.match(/alm-shell-\d+\.\d+\.\d+-[a-f0-9]+/)![0]
  await page.evaluate(async name=>{const cache=await caches.open(name);await cache.put('/assets/rc-test-old.js',new Response('previous-shell-test',{headers:{'Content-Type':'text/javascript'}}))},priorCache)
  const updatedCache='alm-shell-'+JSON.parse(await readFile('package.json','utf8')).version+'-test-update'
  const changed=original.replace(/alm-shell-\d+\.\d+\.\d+-[a-f0-9]+/,updatedCache);expect(changed).not.toBe(original);await writeFile(path,changed)
  await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r!.update()})
  await expect(page.getByText('可更新',{exact:true})).toBeVisible({timeout:20000})
  await expect(page.getByRole('button',{name:'更新並重新啟動'})).toBeDisabled()
  await page.getByLabel('我已儲存未完成內容').check()
  const reloaded=page.waitForEvent('load')
  await page.getByRole('button',{name:'更新並重新啟動'}).click()
  await reloaded
  await expect(page.getByRole('button',{name:'編輯 更新保留任務'})).toBeVisible({timeout:20000})
  await expect.poll(()=>page.evaluate(async()=>await caches.keys())).toContain(updatedCache)
  expect(await page.evaluate(async()=>await caches.keys())).toContain(priorCache)
  expect(await page.evaluate(async()=>await (await fetch('/assets/rc-test-old.js')).text())).toBe('previous-shell-test')
  await expect(page.getByText('可更新',{exact:true})).toHaveCount(0)
 }finally{await writeFile(path,original)}
})
test('integrity UI previews repairs and preserves task',async({page})=>{
 await ready(page);await task(page,'檢查保留任務')
 await page.evaluate(()=>new Promise<void>((resolve,reject)=>{const req=indexedDB.open('ai-life-manager');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result;const tx=db.transaction('tasks','readwrite');const store=tx.objectStore('tasks');const get=store.getAll();get.onsuccess=()=>{const t=get.result.find(x=>x.title==='檢查保留任務');store.put({...t,categoryId:crypto.randomUUID()})};tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}}))
 await page.goto('/settings/data');await page.getByRole('button',{name:'執行完整性檢查'}).click();await expect(page.getByText('發現 1 項問題')).toBeVisible();await expect(page.getByRole('button',{name:'確認安全修復'})).toBeDisabled();const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'下載檢查時的原始資料'}).click();await downloaded;await page.getByLabel('確認已下載後，輸入「修復」').fill('修復');await page.getByRole('button',{name:'確認安全修復'}).click();await expect(page.getByText('未發現已知完整性問題')).toBeVisible();await page.goto('/tasks?filter=all');await expect(page.getByRole('button',{name:'編輯 檢查保留任務'})).toBeVisible()
})

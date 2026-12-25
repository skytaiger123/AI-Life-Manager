import {test,expect,type Page} from '@playwright/test'
async function futureWorkday(page:Page){return page.evaluate(()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const get=(k:string)=>parts.find(p=>p.type===k)?.value;const d=new Date(get('year')+'-'+get('month')+'-'+get('day')+'T00:00:00Z');do{d.setUTCDate(d.getUTCDate()+1)}while(d.getUTCDay()===0||d.getUTCDay()===6);return d.toISOString().slice(0,10)})}
async function create(page:Page,command:string,count:number){await page.goto('/assistant');await page.getByLabel('自然語言指令',{exact:true}).fill(command);await page.getByRole('button',{name:'解析指令',exact:true}).click();await page.getByRole('button',{name:'檢查並預覽草稿'}).click();await expect(page.getByRole('button',{name:'確認儲存 '+count+' 筆'})).toBeVisible();const warn=page.getByLabel('已了解警告，仍保留這些事務');if(await warn.isVisible())await warn.check();await page.getByRole('button',{name:'確認儲存 '+count+' 筆'}).click();await expect(page.getByRole('status')).toContainText('已確認儲存 '+count+' 筆')}
async function command(page:Page,text:string){await page.getByLabel('進階自然語言指令').fill(text);await page.getByRole('button',{name:'解析進階指令'}).click()}
async function records(page:Page){return page.evaluate(()=>new Promise<{events:{title:string;timing:unknown}[];tasks:{title:string;status:string;priorityOverride:string|null}[]}>((resolve,reject)=>{const req=indexedDB.open('ai-life-manager');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction(['events','tasks'],'readonly'),a=tx.objectStore('events').getAll(),b=tx.objectStore('tasks').getAll();tx.oncomplete=()=>{db.close();resolve({events:a.result,tasks:b.result})};tx.onerror=()=>reject(tx.error)}}))}
test('offline day plan preview is read-only, confirmed focus block persists, task remains',async({page,context})=>{
 await page.goto('/');const day=await futureWorkday(page);await create(page,'待辦：規劃測試任務',1)
 await page.goto('/assistant/planning');await expect(page.getByText('離線啟動已就緒',{exact:false})).toBeVisible({timeout:20000})
 await context.setOffline(true);await page.reload();await expect(page.getByLabel('規劃日期')).toBeEnabled();await page.getByLabel('規劃日期').fill(day);await expect(page.getByLabel('規劃日期')).toHaveValue(day);await page.getByRole('button',{name:'產生每日智慧規劃'}).click()
 await expect(page.getByText('已產生規劃，尚未新增正式行程。')).toBeVisible();await expect(page.getByLabel('選擇專注時段：規劃測試任務')).toBeChecked();expect((await records(page)).events).toHaveLength(0)
 await expect(page.getByRole('button',{name:'確認新增專注時段'})).toBeDisabled();await page.getByLabel('我確認加入選取專注時段').check();await page.getByRole('button',{name:'確認新增專注時段'}).click();await expect(page.getByRole('status')).toContainText('已新增 1 筆專注時段')
 await page.goto('/calendar?view=day&date='+day);await expect(page.getByRole('button',{name:/編輯 專注：規劃測試任務/})).toBeVisible()
 await page.goto('/tasks?filter=all');await expect(page.getByRole('button',{name:'編輯 規劃測試任務'})).toBeVisible();expect((await records(page)).tasks[0].status).toBe('todo')
})
test('natural query, conflict preview, chosen alternative and task modification',async({page})=>{
 await page.goto('/');const day=await futureWorkday(page);await create(page,day+' 09:00 調整會議；'+day+' 10:00 既有會議；待辦：調整任務',3)
 await page.goto('/assistant/planning');await command(page,'查詢'+day+'行程');await expect(page.getByRole('heading',{name:'查詢結果'})).toBeVisible();await expect(page.getByText('調整會議',{exact:true})).toBeVisible();expect((await records(page)).events).toHaveLength(2)
 const before=await records(page);await command(page,'將行程「調整會議」改到'+day+' 10:00');await expect(page.getByText('時間重疊：既有會議')).toBeVisible();expect((await records(page)).events).toEqual(before.events)
 await page.getByLabel('我確認上述修改內容').check();await expect(page.getByRole('button',{name:'確認修改事務'})).toBeDisabled()
 await expect(page.getByRole('heading',{name:'可重新預覽的替代時段'})).toBeVisible();await page.locator('.preview-box button.assistant-example').first().click();await expect(page.getByText('已重新預覽替代時段，尚未寫入資料。')).toBeVisible();await page.getByLabel('我確認上述修改內容').check();await page.getByRole('button',{name:'確認修改事務'}).click();await expect(page.getByRole('status')).toHaveText('修改已儲存。')
 await command(page,'將待辦「調整任務」優先順序改為P1');await page.getByLabel('我確認上述修改內容').check();await page.getByRole('button',{name:'確認修改事務'}).click();await expect(page.getByRole('status')).toHaveText('修改已儲存。')
 expect((await records(page)).tasks[0].priorityOverride).toBe('P1')
 await page.reload();await command(page,'查詢待辦「調整任務」');await expect(page.getByText('調整任務',{exact:true})).toBeVisible();await expect(page.getByText(/優先度 P1/)).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('ambiguous name and preview cancellation never write; stale preview blocked',async({page})=>{
 await create(page,'待辦：歧義任務；待辦：歧義任務',2)
 await create(page,'待辦：預覽任務',1)
 await page.goto('/assistant/planning');await command(page,'將待辦「歧義任務」標為完成');await expect(page.getByRole('alert')).toContainText('多筆同名')
 await command(page,'將待辦「預覽任務」標為完成');await expect(page.getByRole('heading',{name:/修改前後預覽/})).toBeVisible();await page.getByRole('button',{name:'取消修改'}).click();expect((await records(page)).tasks.find(t=>t.title==='預覽任務')?.status).toBe('todo')
 await command(page,'將待辦「預覽任務」標為完成');await expect(page.getByRole('heading',{name:/修改前後預覽/})).toBeVisible()
 const other=await page.context().newPage();try{await create(other,'待辦：其他分頁新增',1)}finally{await other.close()}
 await page.getByLabel('我確認上述修改內容').check();await page.getByRole('button',{name:'確認修改事務'}).click();await expect(page.getByRole('alert')).toContainText('資料在預覽後已變更');expect((await records(page)).tasks.find(t=>t.title==='預覽任務')?.status).toBe('todo')
})

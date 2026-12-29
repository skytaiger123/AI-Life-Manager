import {test,expect} from '@playwright/test'
import {readFile} from 'node:fs/promises'
test('T10–11 task create override complete reopen persistent',async({page})=>{
 await page.goto('/tasks?filter=all');await page.getByRole('button',{name:'新增任務'}).click();await page.getByLabel('任務名稱').fill('虛構待辦');await page.getByLabel('重要',{exact:true}).check();await page.getByLabel('優先順序').selectOption('P3');await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByText('P3 · 虛構待辦')).toBeVisible();await page.getByRole('button',{name:'完成 虛構待辦',exact:true}).click();await page.getByRole('button',{name:'已完成',exact:true}).click();await expect(page.getByRole('button',{name:'重新開啟 虛構待辦'})).toBeVisible();await page.reload();await page.getByRole('button',{name:'重新開啟 虛構待辦'}).click();await page.getByRole('button',{name:'全部',exact:true}).click();await expect(page.getByRole('button',{name:'完成 虛構待辦',exact:true})).toBeVisible();
})
test('T14 reminder rule overdue snooze and dismiss',async({page})=>{
 await page.goto('/tasks?filter=all');await page.getByRole('button',{name:'新增任務'}).click();await page.getByLabel('任務名稱').fill('虛構期限');await page.getByLabel('期限類型').selectOption('date');await page.getByLabel('任務期限').fill('2025-01-01');await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByText('P3 · 虛構期限')).toBeVisible();await page.goto('/notices');await page.getByLabel('提醒對象').selectOption({label:'任務：虛構期限'});await page.getByRole('button',{name:'新增提醒'}).click();await expect(page.getByRole('button',{name:'延後10分鐘'})).toBeVisible();await page.getByRole('button',{name:'延後10分鐘'}).click();await expect(page.getByText(/延後至/)).toBeVisible();await page.getByRole('button',{name:'標記已處理'}).click();await page.getByRole('button',{name:'顯示處理紀錄'}).click();await expect(page.getByText(/已處理 ·/)).toBeVisible()
})
test('T16 report empty denominator, selected task',async({page})=>{
 await page.goto('/reports?date=2026-12-23');await expect(page.getByText('期間 0 項行程', {exact:false})).toBeVisible();await page.goto('/tasks?filter=all');await page.getByRole('button',{name:'新增任務'}).click();await page.getByLabel('任務名稱').fill('報告測試');await page.getByLabel('期限類型').selectOption('date');await page.getByLabel('任務期限').fill('2026-12-23');await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByRole('button',{name:'編輯 報告測試'})).toBeVisible();await page.goto('/reports?date=2026-12-23');await expect(page.getByText(/1 項期限或完成落於期間/)).toBeVisible();await page.getByRole('button',{name:'每週',exact:true}).click();await expect(page.getByRole('heading',{name:'每週摘要'})).toBeVisible()
})
test('T17–18 export reset restore and invalid file',async({page})=>{
 await page.goto('/tasks?filter=all');await page.getByRole('button',{name:'新增任務'}).click();await page.getByLabel('任務名稱').fill('備份測試');await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByRole('button',{name:'編輯 備份測試'})).toBeVisible();await page.goto('/settings/data');const downloaded=page.waitForEvent('download');await page.getByRole('button',{name:'下載 JSON 備份'}).click();const dl=await downloaded;const bytes=await readFile((await dl.path())!);await page.getByRole('button',{name:'清除全部資料',exact:true}).click();await page.getByLabel('輸入「清除」二次確認').fill('清除');await page.getByRole('button',{name:'確認清除全部資料'}).click();await expect(page.getByRole('status')).toContainText('已清除資料');await page.getByLabel('選擇 JSON 備份').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await expect(page.getByRole('status')).toContainText('操作失敗');await page.getByLabel('選擇 JSON 備份').setInputFiles({name:'good.json',mimeType:'application/json',buffer:bytes});await expect(page.getByRole('status')).toContainText('驗證通過');await page.getByLabel('輸入「還原」確認').fill('還原');await page.getByRole('button',{name:'確認還原資料'}).click();await expect(page.getByRole('status')).toContainText('資料已還原');await page.goto('/tasks?filter=all');await expect(page.getByRole('button',{name:'編輯 備份測試'})).toBeVisible()
})

test('deleting the task being edited closes the stale form without affecting other tasks',async({page})=>{
 await page.goto('/tasks?filter=all')
 for(const title of ['保留測試任務','刪除測試任務']){
  await page.getByRole('button',{name:'新增任務'}).click()
  await page.getByLabel('任務名稱').fill(title)
  await page.getByRole('button',{name:'儲存任務'}).click()
  await expect(page.getByRole('button',{name:'編輯 '+title,exact:true})).toBeVisible()
 }
 await page.getByRole('button',{name:'編輯 刪除測試任務',exact:true}).click()
 await expect(page.getByRole('heading',{name:'編輯待辦'})).toBeVisible()
 await page.getByRole('button',{name:'刪除 刪除測試任務',exact:true}).click()
 await page.getByRole('button',{name:'確認刪除任務'}).click()
 await expect(page.getByRole('heading',{name:'編輯待辦'})).toHaveCount(0)
 await expect(page.getByRole('button',{name:'編輯 刪除測試任務',exact:true})).toHaveCount(0)
 await expect(page.getByRole('button',{name:'編輯 保留測試任務',exact:true})).toBeVisible()
 await page.reload()
 await expect(page.getByRole('button',{name:'編輯 保留測試任務',exact:true})).toBeVisible()
 await expect(page.getByRole('button',{name:'編輯 刪除測試任務',exact:true})).toHaveCount(0)
})

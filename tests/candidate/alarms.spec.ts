import {test,expect} from '@playwright/test'
test('quick action creates event with two reminders and standalone timer persists',async({page})=>{
 await page.goto('/');await page.getByRole('link',{name:'新增行程',exact:true}).click()
 await expect(page.getByLabel('行程名稱')).toBeVisible();await page.getByLabel('行程名稱').fill('新版本快速行程')
 await page.getByRole('button',{name:'前15分鐘',exact:true}).click();await page.getByRole('button',{name:'準時',exact:true}).click()
 await page.getByRole('button',{name:'快速儲存'}).click();await expect(page.getByText('行程已儲存')).toBeVisible()
 await page.goto('/notices');await expect(page.getByText('提前 15 分鐘',{exact:true})).toBeVisible();await page.getByLabel('響鈴音效').selectOption('urgent');await page.getByRole('button',{name:'啟用並試聽音效'}).click();await expect(page.getByText('本次使用已開啟音效，已試播')).toBeVisible();await page.getByRole('button',{name:'靜音',exact:true}).click()
 await page.getByLabel('鬧鐘名稱').fill('專注倒數');await page.getByLabel('鬧鐘類型').selectOption('timer')
 await page.getByRole('button',{name:'25 分鐘',exact:true}).click();await page.getByRole('button',{name:'新增鬧鐘'}).click()
 await expect(page.getByText('鬧鐘已新增')).toBeVisible()
 await page.reload();await expect(page.getByRole('button',{name:'暫停 專注倒數'})).toBeVisible()
 await page.getByRole('button',{name:'暫停 專注倒數'}).click();await expect(page.getByRole('button',{name:'啟用 專注倒數'})).toBeVisible()
 await page.getByRole('button',{name:'刪除 專注倒數'}).click();await page.getByRole('button',{name:'確認刪除鬧鐘'}).click();await expect(page.getByText('鬧鐘已刪除')).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('quick task with due date and reminder',async({page})=>{
 await page.goto('/');await page.getByRole('link',{name:'新增待辦',exact:true}).click();await expect(page.getByLabel('任務名稱')).toBeVisible()
 await page.getByLabel('任務名稱').fill('快速交付');await page.getByLabel('期限類型').selectOption('date');await page.getByLabel('任務期限').fill('2027-01-01');await page.getByRole('button',{name:'前30分鐘'}).click();await page.getByRole('button',{name:'儲存任務'}).click();await expect(page.getByRole('button',{name:'儲存任務'})).toHaveCount(0);await page.goto('/notices');await expect(page.getByText('提前 30 分鐘',{exact:true})).toBeVisible()
})

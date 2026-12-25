import {test,expect} from '@playwright/test'
test('shell navigation and calendar view changes',async({page})=>{
 await page.goto('/')
 await expect(page.getByRole('heading',{name:'今日總覽'})).toBeVisible()
 await page.getByRole('link',{name:'開啟行事曆'}).click()
 await expect(page.getByRole('heading',{name:'智慧行事曆'})).toBeVisible()
 await page.getByRole('button',{name:'月',exact:true}).click()
 await expect(page).toHaveURL(/view=month/)
 await page.getByRole('button',{name:'年',exact:true}).click()
 await expect(page).toHaveURL(/view=year/)
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})
test('all routes render and no fake AI connection',async({page})=>{
 for(const [route,title] of [['/tasks','任務管理'],['/assistant','AI 私人秘書'],['/notices','通知中心'],['/reports','事務報告'],['/settings','個人設定'],['/settings/data','資料與備份']]){
  await page.goto(route)
  await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible()
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 }
 await page.goto('/assistant')
 await expect(page.getByText('未連接 AI API', {exact:false})).toBeVisible()
})

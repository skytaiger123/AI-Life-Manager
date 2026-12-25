import {test,expect} from '@playwright/test'
test('Android bridge opt-in, permission status, native queue sync and cancellation (mock OS)',async({page})=>{
 await page.addInitScript(()=>{
  const state={enabled:false,exact:false,notifications:false,channel:true,queued:0,scheduledAt:0,until:0,omitted:0,error:'',testAt:0}
  let entries: {id:string;title:string;at:number}[]=[]
  const put=(raw:string)=>{const q=JSON.parse(raw);entries=q.entries;Object.assign(state,{queued:entries.length,until:q.until,omitted:q.omitted,scheduledAt:entries[0]?.at??0});return JSON.stringify(state)}
  Object.defineProperty(window,'ALMAndroid',{value:{
   status:()=>JSON.stringify(state),enable:(raw:string)=>{state.enabled=true;return put(raw)},replace:put,
   disable:()=>{entries=[];Object.assign(state,{enabled:false,queued:0,scheduledAt:0,until:0});return JSON.stringify(state)},
   requestExact:()=>{state.exact=true},requestNotifications:()=>{state.notifications=true},openNotificationSettings:()=>{},
   test:()=>{state.testAt=Date.now()+15000;return JSON.stringify(state)},stop:()=>{},saveDocument:()=>{}
  }})
 })
 await page.goto('/notices')
 await expect(page.getByRole('heading',{name:'Android 背景鬧鐘'})).toBeVisible()
 await expect(page.getByText('精準鬧鐘權限：尚未允許',{exact:false})).toBeVisible()
 await page.getByRole('button',{name:'設定精準鬧鐘權限'}).click()
 await page.getByRole('button',{name:'允許通知',exact:true}).click()
 await expect(page.getByText('精準鬧鐘權限：已允許',{exact:false})).toBeVisible()
 await page.getByLabel('鬧鐘名稱').fill('Android同步測試');await page.getByLabel('鬧鐘類型').selectOption('timer')
 await page.getByRole('button',{name:'新增鬧鐘'}).click();await expect(page.getByText('鬧鐘已新增')).toBeVisible()
 await page.getByRole('checkbox',{name:/我同意將本 App/}).check()
 await page.getByRole('button',{name:'啟用原生自動同步'}).click()
 await expect(page.getByText('同步已啟用 · 待安排 1 項',{exact:false})).toBeVisible()
 await page.getByRole('button',{name:'暫停 Android同步測試'}).click()
 await expect(page.getByText('同步已啟用 · 待安排 0 項',{exact:false})).toBeVisible()
 await page.getByRole('button',{name:'15 秒後測試響鈴'}).click();await expect(page.getByText('測試鬧鐘：',{exact:false})).toBeVisible()
 await page.getByRole('button',{name:'關閉原生同步並取消排程'}).click()
 await expect(page.getByText('同步未啟用 · 待安排 0 項',{exact:false})).toBeVisible()
})

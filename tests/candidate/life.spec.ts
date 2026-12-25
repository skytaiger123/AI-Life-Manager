import {test,expect} from '@playwright/test'
test('optional life services: no calls until click, local conversion, cache and failed refresh',async({page,context})=>{
 let calls=0
 await page.route('**/api/life/**',async route=>{
 calls++;const u=new URL(route.request().url());expect(route.request().method()).toBe('POST');expect(route.request().headers()['x-alm-public']).toBe('1')
 if(u.pathname.endsWith('/rate')){expect(u.search).toBe('?base=USD');await route.fulfill({json:{fetchedAt:Date.now(),data:{date:'2026-12-25',base:'USD',quote:'TWD',rate:32}}})}
 else if(u.pathname.endsWith('/weather')){expect(u.search).toBe('?city=kaohsiung&trial=1');await route.fulfill({json:{fetchedAt:Date.now(),data:{timezone:'Asia/Taipei',daily:{time:['2026-12-25','2026-12-26'],weather_code:[0,61],temperature_2m_min:[15,16],temperature_2m_max:[22,23],precipitation_probability_max:[0,70]}}}})}
 else {const year=u.searchParams.get('year');await route.fulfill({json:{fetchedAt:Date.now(),data:[{date:year+'1231',year,name:'測試假日',isholiday:'是',holidaycategory:'放假'}]}})}
 })
 await page.goto('/');expect(calls).toBe(0);await page.getByRole('link',{name:/生活資訊 天氣/}).click();await expect(page.getByRole('heading',{name:'生活資訊'})).toBeVisible();expect(calls).toBe(0)
 const weather=page.locator('section').filter({has:page.getByRole('heading',{name:'出門天氣'})}),rates=page.locator('section').filter({has:page.getByRole('heading',{name:'外幣換算'})}),holidays=page.locator('section').filter({has:page.getByRole('heading',{name:'台灣放假日'})})
 await expect(weather.getByRole('button',{name:'查詢／更新'})).toBeDisabled()
 await weather.getByRole('checkbox').check();await weather.getByRole('button',{name:'查詢／更新'}).click();await expect(weather.getByText('外出可準備雨具。')).toBeVisible()
 await rates.getByRole('button',{name:'查詢／更新'}).click();await expect(rates.getByText('NT$ 3,200')).toBeVisible();await rates.getByLabel('金額（僅在本機換算）').fill('10');await expect(rates.getByText('NT$ 320',{exact:true})).toBeVisible()
 await holidays.getByRole('button',{name:'查詢／更新'}).click();await expect(holidays.getByText('測試假日')).toBeVisible();expect(calls).toBe(3)
 await page.reload();await expect(rates.getByText(/本機快取/)).toBeVisible();expect(calls).toBe(3);await context.setOffline(true);await page.unroute('**/api/life/**')
 await rates.getByRole('button',{name:'查詢／更新'}).click();await expect(rates.getByRole('alert')).toBeVisible();await expect(rates.getByText('NT$ 3,200')).toBeVisible()
 await page.getByRole('button',{name:'清除本機生活資訊快取'}).click();await expect(rates.getByText('尚無資料。請手動查詢。')).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
})

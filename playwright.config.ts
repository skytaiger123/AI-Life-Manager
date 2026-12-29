import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir:'./tests/e2e',
  reporter:[['list'],['html',{open:'never'}]],
  use:{trace:'retain-on-failure',screenshot:'only-on-failure',baseURL:'http://127.0.0.1:5173',launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:undefined},
  webServer:{command:'npm run dev',url:'http://127.0.0.1:5173',reuseExistingServer:!process.env.CI},
  projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}]
})

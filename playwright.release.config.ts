import {defineConfig} from '@playwright/test'
export default defineConfig({
 testDir:'./tests/release',workers:1,
 use:{baseURL:'http://127.0.0.1:4173',launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:undefined},
 webServer:{command:'node tests/release/start-fixture.mjs',url:'http://127.0.0.1:4173',reuseExistingServer:false},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:900}}},{name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}]
})

# STEP07 v0.3.0 測試紀錄（2026-12-23）
Linux Node 24、Chromium / Playwright；全部使用虛構資料。從已保存 V0.2.0 ZIP 解壓並沿用。
| 檢查 | 最終結果 |
|---|---|
| npm ci | 成功（237 packages, 不新增正式依賴） |
| ESLint | 通過 |
| TypeScript | 通過 |
| Vitest | 42/42 通過（29 從 V0.2.0 保留、13 新增） |
| Vite 編譯 | 成功；dist 隨附 |
| Playwright desktop 1440×900 | 11/11 |
| Playwright mobile 390×844 | 11/11 |
| 已編譯版 1440/390/360 | 3/3：任務保存重載、七個路由無整頁水平溢出、無 pageerror |
新增程式測試涵蓋四象限、排序、完成重開、過期、子任務、非法資料、提醒掃描去重/延後/處理、期限更新、報告、JSON 還原、無效備份、不安全 CSV 字元、ICS 單次全天、故障注入交易回滾、行程與提醒備份還原。E2E 新增任務優先與重載、通知操作、日週報表、真實 JSON 下載/清除/無效檔/還原，每組桌面/手機各跑一次。
初輪測試發現 JSX 括號錯誤，已修復。系統 Chromium 啟動器無對應二進位，改用隔離 npm @sparticuz/chromium 的 /tmp/chromium（非專案依賴）。修復後22/22全數通過。Vite 仍有 Zod 註解及大型 chunk 警告（706.5kB、gzip 218.1kB），未阻止編譯。
未驗證：實際 Windows/手機裝置、Safari/Firefox/Edge、系統通知實際送達與拒絕權限完整 E2E、長期壓測、完整安全/無障礙、歷史重建、重複 ICS 外部解析器、離線冷啟、全 T/U 驗收。本版保持前版 IndexedDB schema v2；原 migration 測試保留，未測真實 Windows 上的舊瀏覽器 profile 升級。沒有可靠背景推播；重複補列約30日，匯入未處理提醒重新計算。備份未加密。

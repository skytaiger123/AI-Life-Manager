# STEP10 V0.6.0 測試紀錄（2026-12-24）
直接沿用 V0.5.0，以 Linux Node 24.24.0、Chromium Playwright 執行；使用虛構資料，隔離的 @sparticuz/chromium 測試瀏覽器不加入正式相依。無真實付費 API／公開部署。

| 檢查 | 最終結果 |
|---|---|
| npm ci | 成功 |
| npm run lint | 通過 |
| npm run typecheck | 通過 |
| Vitest | 68/68（原61＋新增7） |
| AI proxy 模擬整合 | 5/5 |
| 本機 vault Node 整合 | 8/8 |
| 原功能桌面 Chromium 1440×900 | 14/14 |
| 原功能手機模擬 Chromium 390×844 | 14/14 |
| PWA 已編譯版桌面及手機模擬 | 6/6 |
| STEP10 已編譯版桌面及手機模擬 | 4/4 |
| Vite production + SW | 通過 |
| release:check | 通過 |

總計119項自動化程式及瀏覽器測試通過（68＋5＋8＋28＋6＋4）。另有 lint、型別、正式編譯、發布工件及 ZIP 驗證。

- 新增 Vitest：AES 備份 roundtrip、salt/IV 隨機、密文無原文、錯密語、竄改、非法參數、短密語、備份驗證、加密還原防過期；5000任務＋2000提醒的備份關聯測試。最終一次純驗證約1.12秒，為當次 Linux 模擬資料測量，非實際手機效能 SLA。
- Node 本機 vault：停用狀態、註冊/雜湊/登入、session cookie、拒絕跨來源/缺 Origin/未登入/明文、帳號快照隔離、CAS 版本競爭、登出與到期、節流、重啟保留快照但失效舊 session（測試重建 handler、讀同一目錄）。
- 實際正式編譯版瀏覽器：安全 header 和歷史原型 sandbox header；離線下載加密檔、錯密語拒絕、正確解密預覽、二次確認還原、確認資料變更；兩個獨立瀏覽器 context 登入同一帳號、上傳版本1、下載解密後還原、登出；手機與桌面各兩項。
- 原 28 項 E2E 與6項 PWA 回歸皆通過，PWA 檢查預設 vault 未啟用、快取排除 API、真實 worker 更新並保存資料。
- 初次整套及強化後整套均通過。最終 build 主要 JS 約753 KB（gzip 233 KB），Vite 上游 PURE 註解及大型 chunk 警告未阻止編譯。現場實測大量資料的整體 UI 流暢度未驗收。
- 未驗證：Windows 啟動腳本真實系統、實體手機、Firefox/Edge/Safari、正式 HTTPS/安全 Cookie、公開雲端/付費、跨裝置自動雙向同步、正式權限角色、帳號刪除/密碼重設、正式資安及隱私合規、大量多使用者或完整無障礙壓測。現有 IndexedDB、普通 JSON、CSV 非加密；登入不隔離同一瀏覽器的本機資料。原 STEP09 邊界保留。不得因測試通過就公開部署。

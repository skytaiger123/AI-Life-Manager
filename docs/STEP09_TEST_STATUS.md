# STEP09 V0.5.0 測試紀錄（2026-12-24）
Linux 本機 Node、Chromium Playwright；使用虛構資料及隔離 @sparticuz/chromium 測試瀏覽器（未加入正式依賴）。未使用真實 API 金鑰。
| 驗證 | 最終結果 |
|---|---|
| npm ci | 通過 |
| ESLint | 通過 |
| TypeScript | 通過 |
| Vitest | 61/61（原55＋新增6） |
| AI proxy 模擬整合 | 5/5 |
| Vite build + PWA 生成 | 通過 |
| 舊版 E2E desktop 1440×900 | 14/14 |
| 舊版 E2E mobile 390×844 | 14/14 |
| PWA 真實已編譯版 desktop | 3/3 |
| PWA 真實已編譯版 mobile | 3/3 |
總計100項自動化測試（61＋5＋28＋6），全部通過。另有 lint、typecheck、編譯。
- 新增單元測試：健康、分類/母任務/衍生提醒修復、確認字、資料變更拒絕、強制錯誤回滾、保留錯誤資料、缺設定不取代分類。
- PWA：manifest / 圖示 MIME、Service Worker 控制、斷網 reload、離線新增任務後 reload、秘書路由啟動、API 不在快取、頁寬；實際更新 worker script、等待使用者確認、重新載入、快取替換、資料保留；自動注入孤立分類、預覽、下載、修復、確認保留任務。測試更新會暫時更換 dist/sw.js 並 finally 恢復原始檔案，勿同時開啟實際生產資料網站做測試。
- 初次 PWA 測試發現生成器替換到註解而非常數（初次2個桌面測試失敗）；修正後手機更新測試也揭露測試必須等待 reload load event。修正並完整重跑 6/6 成功。
- Vite Zod 上游註解、JS 大於500KB 提醒非阻斷；編譯 JS 約741 KB（gzip 230 KB）。
未驗證：真實 Windows OS 安裝、實體 Android/iPhone、Safari/Firefox/Edge、實際 HTTPS 部署、第一次無網路造訪、背景通知/推播、裝置同步、長期儲存與瀏覽器配額、大量/極端損壞資料、完整資安及無障礙審核、真實 OpenAI API。本版只保守修復已知邏輯問題，不能保證物理 DB 救援。其他原規格缺項請看 STEP08_TEST_STATUS.md。

# STEP06 v0.2.0 測試紀錄
2026-12-23；Linux，Node 24 系列；Chromium 以 Playwright 自動化。使用虛構測試資料，不包含任何實際個人行程。
 
| 項目 | 最終結果 |
|---|---|
| npm ci / 相依安裝 | 成功；保留鎖定檔、增加 Dexie/Temporal/Zod/fake-indexeddb |
| npm run lint | 通過 |
| npm run typecheck | 通過 |
| npm test | 4檔、29/29 成功（既有9、領域12、資料庫服務8） |
| npm run build | 成功；dist 含 HTML/JS/CSS 與 STEP04 原型 |
| 開發版 Playwright | 桌面1440×900、手機型390×844，14/14 成功 |
| 已編譯版本機伺服器 | 1440、390、360px 各驗證新增、重載、日週月年、無整頁橫向溢出、無 pageerror，3/3 成功 |

## 詳細測試
- 29 程式測試：日曆日期導航與模型9；全天/跨日、相鄰時段、緩衝、重疊與空閒、替代時間、每週、月31日、閏日、DST、例外、範圍與無效時間12；資料庫重開、預覽不寫、CRUD revision、衝突確認、競爭變更、分類、系列例外、舊版 schema 升級8。
- 14 瀏覽器測試：每個 viewport 分別測試新增/編輯/複製/刪除及重載、衝突預覽與替代時間、全天跨日及年摘要、重複單次變更及刪除、分類新增搜尋篩選與刪除重新分配、導航/視圖、各路由與未連接 AI 的明示。
- 初次執行 E2E：12 成功、2 分類定位超時；已新增選單明確 aria-label，再重跑全部 14 項成功。初次資料庫 reopen 測試失敗，修正 initialize 明確 open 後全數重驗。
- 測試採已具備的隔離預編譯 Chromium 路徑 PLAYWRIGHT_CHROMIUM_EXECUTABLE=/tmp/chromium；不包含該瀏覽器於 ZIP。一般 Windows 開發使用 npx playwright install chromium。
- Vite 報告壓縮前 minified JS 約 668 kB（gzip 約207 kB）大於預設 500kB 提醒閾值；Zod 上游註解位置警告，未阻止編譯。後續可做 code splitting 及依賴審查。

## 未驗證
真實 Windows 筆電及 cmd 啟動、真實 Android/iPhone、Safari、Firefox、Edge、完整無障礙、壓力及大量資料、人工拖曳流程、正式資安審查、完整原規格 T01–T24/U01–U20 全排列。備份、提醒、待辦、正式 AI 仍未實作，不得宣稱已完成。單元 DB migration 使用 fake-indexeddb；實際瀏覽器驗證新 DB 與持久化，未在 Chromium 建立 v1 舊資料庫再升級。

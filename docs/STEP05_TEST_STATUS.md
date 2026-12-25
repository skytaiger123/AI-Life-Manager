# STEP05 測試紀錄
日期：2026-12-23。執行環境 Linux，Node 24.24.0、npm 11.21.3。實測 package-lock.json 的 npm ci 已成功；鎖定檔包含 Windows 選用原生依賴，未在實際 Windows 機器執行腳本。
 
| 項目 | 結果 |
|---|---|
| npm ci --no-audit --no-fund | 通過 |
| npm run lint（含本機預覽腳本） | 通過（修正 Node globals 後重驗） |
| npm run typecheck | 通過 |
| npm test | 2檔、9項單元測試通過 |
| npm run build | 通過，產物 dist/index.html、JS/CSS 及前階段示範 |
| Playwright E2E（開發伺服器） | 4/4通過：1440×900桌面、390×844手機的導覽、日曆切換、各頁顯示及無橫向溢出 |
| 已編譯 dist（本機預覽） | 通過：SPA路由回退，前版 HTML 200；以 Chromium 檢查1440、390、360px主要頁及日曆月年視圖、未有整頁橫向溢出 |
| npm audit --omit=dev | 執行當下回報0項已知漏洞（僅 production 相依，非完整資安審查） |
 
測試瀏覽器說明：官方 Playwright Chromium 安裝下載被網路限制拒絕（403）。使用隔離的 npm @sparticuz/chromium 預編譯測試瀏覽器提供可執行檔來完成上述 E2E。此替代測試瀏覽器不在專案依賴和 ZIP 內；一般 Windows 請依 README 安裝 Playwright 標準瀏覽器。測試環境可透過 PLAYWRIGHT_CHROMIUM_EXECUTABLE 覆寫瀏覽器路徑，不必更改一般用戶設定。
目視檢查：桌面與390px首頁截圖，側欄/底部導航、色彩及狀態文字閱讀正常。未完成完整無障礙、跨瀏覽器（Safari/Edge/Firefox）、實體手機、實體 Windows、通知、壓力與資安實測。ESLint 9 套件安裝時有維護狀態警告，暫時保留與目前已測工具鏈相容的鎖定版本，正式上線前評估升級並重測。
 
重要：通過的9項單元測試為日期導覽及預設值；4項 E2E 為基礎殼導覽與畫面，不等於十項功能全數完成。STEP03/04 的 FR/T/U 完整驗收仍須在後續實作逐項進行。 

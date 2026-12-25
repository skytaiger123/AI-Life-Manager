# ADR 0001｜STEP05 基礎選擇
- 之前規格的 React/TypeScript/Vite/Tailwind、嚴格型別、離線優先原則保留；React Router 使用 BrowserRouter 讓路由與 query 狀態相容 STEP03/04。預覽伺服器導覽回退至 index.html。
- 響應式版型沿用深海藍、晨曦白；正式畫面資料尚無，使用「—」而不是示範統計。STEP04 原型独立於 public/preview。
- 日期導覽以 date-only UTC 算術，今日用 Asia/Taipei；非正式行程時區轉換或 recurrence engine，僅導覽工具。
- 依賴由 npm 精確版本和 lockfile 鎖定。套件檢查與更新需基於真實測試，不自稱最新或安全無虞。
- Windows 附可執行 .cmd 與自包含 dist 的本機 Node 預覽；不直接雙擊 dist/index.html，不將 node_modules 或密鑰打包。
- 公開部署、AI proxy、資料庫、金鑰、背景推播、3D 均不在本階段。

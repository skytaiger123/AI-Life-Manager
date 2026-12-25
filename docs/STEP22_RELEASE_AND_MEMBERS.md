# STEP22 — V1.6.0 會員與發布流程
## 環境與費用
GitHub 是原始碼主存放庫；公開網站由原 Sites Worker 部署。公開 repo 使用標準 GitHub-hosted Ubuntu runner，未加入付費 runner、第三方付費 API、雲端資料儲存或信用卡。GitHub Secrets 不存 Sites 私密金鑰。
## Codex 修改與同步
1. 開啟 skytaiger123/AI-Life-Manager，先 fetch/pull --ff-only，檢查本機是否有未提交資料。
2. 修改程式、撰寫測試；核對 git diff，禁止 .env、金鑰、實際行程、.openai/hosting.json、dist、node_modules 入庫。
3. 對確定的檔案進行 git add 與 git commit，執行 npm run sync:github。此命令驗證目標、乾淨 main、型別、單元及後端測試、本機 PWA、Hosted build，再確認遠端祖先，非 fast-forward 一律拒絕。不可 force-push。
4. GitHub Actions 每次 main push、PR 及 v* 標籤均自動執行相同檢查。看 Actions 綠燈後才能發布。
5. 確認版本、建立 Git tag 與 GitHub Release（含測試結果），保存 Sites version ID / deployment ID / GitHub commit。GitHub Actions 無 Sites 部署憑證；發布由有權限的 Codex / Sites 工具操作，不宣稱已建立不受監督的自動公開部署。
## 網站更新與回復流程
- 首先確認現行成功發布與其保存版本。將測試成功的程式同步到 Sites 的 source checkout（只帶經審查的差異，不從公開 GitHub 複製 hosting ID 或 secret），保留 .openai/hosting.json。
- 運行 npm run build:hosted 及 npm run test:hosted，透過 Sites 保存新版本再依既有 audience 部署。使用者先備份本機資料；不修改/刪除原 IndexedDB。
- 成功後做 HTTP 驗證：未邀請、邀請後未會員、已會員、拒絕跨站、無權 API，記錄 version ID。
- 發布失敗：查 deployment status，停止重試；使用同一 Site 的原成功 saved version ID 重新部署。保持原 audience 及 secrets，不刪資料、不重建專案。核對公告與 HTTP；如需回復 GitHub，使用 git revert + CI（不重寫歷史）。
- **回復基準 V1.5.1**：登入相容性修補版，請在既有 Sites 專案的版本記錄選擇對應保存版本（不公開站台專屬部署識別碼）。此版本沒有個人會員閘門，回復會暫時恢復舊的共用邀請碼模式，需由擁有者接受此限制；新個別會員資料庫仍在，不會合併或刪除。若問題涉及權限，先停止發布並修復會員閘門，而非以降級安全保護作永久方案。
## 會員與資料
- 既有體驗碼是邀請閘門，不是個人密碼。第二階段使用 Sites 原生 ChatGPT 登入，服務端驗證平台簽發身份；未登入不能索取 App 資源/API。把平台穩定 ID 雜湊成獨立資料庫名稱並注入已驗證的 HTML；不採信查詢字串或本機設定值。
- 登出清除邀請 cookie 並使用平台登出；不同會員分開 IndexedDB；標籤切換/回到前景/定期查驗會鎖定畫面，避免普通操作看到其他會員資料。
- 舊版 ai-life-manager 資料庫保留，不會自動歸入任一帳號；使用者可先在舊版匯出備份，再到新會員工作區手動還原。沒有備份的舊資料留在原裝置，可由擁有者安排回復舊版取回。不要清除網站資料。
- 限制：資料依會員和瀏覽器分區，不是獨立裝置上的加密隔離。共用電腦須使用獨立瀏覽器設定檔，勿輸入敏感資料；有裝置或開發者工具權限的人仍可能讀到本機 IndexedDB。既有加密備份可用；無跨裝置同步、個別帳號註冊系統、後台或資料庫雲端儲存。

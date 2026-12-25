# STEP21：GitHub 上傳套件（V1.5.1）
本套件源自公開版最新修補 b660ab6（登入相容性），保留本機 Web/PWA、Android 原始碼、生活資訊及原有測試。已排除原始站台專屬設定、Git 歷史、node_modules、dist 及私人密碼／金鑰。未上傳任何私人行程資料。
 
## Windows 初次上傳
1. 安裝 Git for Windows（https://git-scm.com/download/win）。使用其 Git Credential Manager 登入 GitHub。
2. 解壓縮整份 ZIP，進入 AI-Life-Manager 資料夾。不要先在本機設定 AI API 密鑰。
3. 點兩下 UPLOAD-GITHUB-WINDOWS.cmd；此程式固定目標為 https://github.com/skytaiger123/AI-Life-Manager.git。
4. 確認目標是自己的空白專案；首次 GitHub 登入可能開啟瀏覽器，按提示完成授權。若 Git 提示缺少提交者名稱與信箱，設定個人 Git 身分後重試。
5. 檢查 https://github.com/skytaiger123/AI-Life-Manager 是否看到 README.md、src、native、worker、scripts。
6. 若遠端已存在提交或分支，腳本拒絕強制覆寫。務必讓 Codex 先拉取與檢查。
 
## 本機執行
按 README.md 與 START_HERE_新手指南.md 操作，先安裝 Node.js 22.12 或更新的相容版本，再執行 START-WINDOWS.cmd。
 
## 公開網站部署
GitHub 保存原始碼，不是現有網站的伺服器後端。原公開網站目前仍由 Sites 的 Worker 提供。GitHub Pages 不支援真正的後端密碼驗證，切勿以純前端密碼取代。
若要以本套件更新既有 Sites，請在授權的 Sites 專案中取得其正確 .openai/hosting.json（勿從他處任意複製 ID）、設定部署密鑰，再執行 npm ci、npm run build:hosted、npm run test:hosted。必要的 ALM_ACCESS_HASH、ALM_SIGNING_KEY 必須配置在伺服器 Secret，而非 GitHub 原始碼中。新部署使用長隨機密碼。未開通付費服務。
 
目前公開網址：https://ai-life-manager-access.noxno1.chatgpt.site

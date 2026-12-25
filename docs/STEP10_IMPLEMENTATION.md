# STEP10 V0.6.0｜商業化及發布前強化
2026-12-24。直接延續 V0.5.0；不重建專案、不變更 ai-life-manager IndexedDB v2。沒有付費開通、雲端帳號、公開部署、外部同步或真實 AI 呼叫。

## 1. 使用者可用功能
- 個人設定 → 安全與發布準備。加密檔案匯出、錯誤密語/竄改拒絕、解密預覽、確認還原；離線可用（首次成功載入 PWA）。一般 JSON/CSV/ICS 和 IndexedDB 本身仍是明文。加密還原預覽記錄當下本機資料狀態，於實際寫入交易重新比對，如有新資料則拒絕還原，需重新解密預覽。
- AES-256-GCM 隨機 96-bit IV、128-bit Salt、PBKDF2 SHA-256 600,000 次，固定 AAD 與格式版本、128-bit 驗證標籤。密語 12–128 字元，不上傳、也不留在瀏覽器的持久資料。無找回密語機制。
- 可手動啟用本機備份服務（同一預覽來源，127.0.0.1:4173）。帳號 3–40 英數/底線/連字號，不需信箱；密碼 12–128 字元。scrypt 隨機 salt 雜湊，登入使用 256-bit 隨機 session token，server 僅持有 token 雜湊；HttpOnly / SameSite=Strict / 30 分鐘固定到期，服務重啟失效。敏感寫入檢查 Origin、Host、JSON 類型；無跨來源 CORS；登入全域節流及同時僅一個驗證。
- 伺服器資料檔預設位於使用者 home 下 .ai-life-manager-vault（Windows 通常 %USERPROFILE%\.ai-life-manager-vault）；ALM_VAULT_DIR 可手動指定隔離目錄。檔案含帳號名稱、password salt/hash、加密快照、版本/時間等元資料。每帳號僅一份最新快照；單進程序列化寫入、臨時檔 rename、版本衝突 409。沒有自動合併、歷史、雲端或多進程鎖。只在使用者明確按上傳時傳送密文。
- 登入權限僅屬伺服器備份資源的 owner；所有權由 session 推導而非用戶請求指定 ID。**不保護同一瀏覽器 profile 內既有 IndexedDB**；不同人應使用獨立的 OS 帳號及瀏覽器 profile。不做既有資料的強制登入遷移。兩個 profile 可藉同一個本機帳號手動移轉快照。
- 本機試用環境不使用 Secure Cookie 或 HTTPS；CSRF 防線與 host 限制不是正式公開部署防護。原始 App 的一般通知與本機 AI 功能不變。
- 主 App preview CSP：script self、connect self + 選配 loopback AI proxy、禁止嵌入、object/base 限制；style inline 因 React 樣式需求。歷史原型採 sandbox（不允許 same-origin/網路），避免與真正 App 共用資料。No-store、nosniff、Referrer-Policy、Permissions-Policy。開發 Vite 不代表正式預覽 header。
- parseBackup 使用 Map 改善子任務、例外與提醒規則查詢，避免重複線性掃描；仍同步解析完整 JSON，超大資料可能有 UI 延遲，20MB 上限保持。加密封套 30MB 上限。未宣稱最佳化所有行事曆查詢。
- 舊 AI proxy 為先前已存在的選配服務，仍只能手動啟用、不開啟付費 API；無執行第三方呼叫。

## 2. 帳號、資料與商業規劃界線
現在只有「本機個人版」可用，全部現有功能免費試用。Professional 方案（跨裝置、長期歷史、選配 AI）、Team 方案（工作區、角色、團隊協作）是規劃，未設價格、不結帳、不鎖定既有功能、不假裝已啟用。未接入金流、外部帳號或推播。
正式版前必須做：
- 確認服務區域、個資保留/刪除/匯出、個資法及隱私聲明經適當審閱；此專案的說明不是合規認證或法律意見。
- 實際 HTTPS/TLS、安全 Cookie、合適的 OAuth/OIDC 或驗證服務、密碼重設/MFA、帳號刪除與資料保留策略、分租戶授權、獨立稽核、端點限流與拒絕服務保護。
- 雲端方案採備份 transport port（status/auth/snapshot），以相同版本合約及密文格式；正式實作需交易式後端 (每 owner + revision 原子 compare-and-swap)；如果要做自動雙向同步，需 record ID/revision/tombstones 與衝突解決介面，不能把快照覆蓋當作同步。
- 實體 Windows/Android/iOS、Safari/Edge/Firefox、效能、無障礙、備援演練、依賴漏洞掃描與滲透測試；檢查未啟用 AI、付款、追蹤或公開部署。
- 使用者另行明示部署與付費授權，先建立 staging，再決定正式部署。執行 npm run release:check 只是本機工件檢查，不是安全證書。

## 3. 本機運維
先普通預覽；只有需要帳號時停止舊 preview，手動開啟 START-VAULT-WINDOWS.cmd。不要分享同一瀏覽器設定檔。停止程式後可備份伺服器目錄到安全位置；勿打包或提交帳號檔。沒有帳號刪除 UI；若確定不再需要所有本機伺服器帳號，先備份需要的資料、停止服務，再由使用者自行處理該資料夾。未刪除資料時重啟依舊保留快照。若密語遺失，只有原本本機資料或其他備份可供恢復。

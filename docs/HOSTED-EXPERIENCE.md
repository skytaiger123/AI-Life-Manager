# STEP 20 — 公開密碼體驗版 V1.5.1
本機版與 Android APK 保留。此分支以 worker 進行伺服器端密碼檢查，不複製任何原本的 IndexedDB 資料。
- build: node scripts/build-hosted.mjs
- test: node scripts/test-hosted.mjs
- ALM_ACCESS_HASH (強隨機密碼的 SHA-256 hex), ALM_SIGNING_KEY (獨立強隨機簽章金鑰) 須由部署服務 secret 設定；不可提交明碼。換密碼同時更換簽章金鑰。缺少 secret 時拒絕全部服務。
- 8 小時 Secure HttpOnly 同站 cookie；登入、API 採實例內限速，並非跨實例持久防護。登出移除 cookie，但不刪除同瀏覽器的 IndexedDB，也不構成獨立帳號或端對端加密。
- 公開版停用 PWA 離線安裝、本機 AI API、伺服器備份與天氣來源（商用授權待審）。僅固定假日、匯率上游，無任意代理。無付費服務、無上傳行程，網頁無原生背景響鈴保證。

## V1.5.1 登入相容性修補
改用 same-origin Referrer-Policy，避免一般瀏覽器的表單 POST 因 no-referrer 將 Origin 變成 null；允許瀏覽器同源 Fetch Metadata，無來源資訊的舊式 WebView 則須提供短效 host-only nonce（雙重提交驗證）。明確跨站請求仍拒絕；保留密碼、簽章、存取閘門與限速。

# STEP19 V1.5.0 驗收紀錄（2026-12-25）
- npm ci、lint、typecheck、build、release:check 通過。Vite 依賴 PURE 註解及大 chunk 警告仍存在；初始 JS 683461 bytes／gzip 213538 bytes，離線快取 22 檔。
- Vitest 125/125（新增3項 API 資料驗證）、proxy 5/5、vault 8/8、本機公開資料閘道 4/4（白名單、拒絕非法呼叫、TTL/併發/失敗、大小及 JSON），共142項程式和 server 測試。
- 核心 E2E 28/28、candidate 18/18（新增 desktop/mobile 2項生活資訊：不自動連線、天氣明確同意、幣別/金額、本機快取、錯誤及清除）、PWA 6/6、發布/備份 4/4、智慧規劃 6/6、效率 4/4、個人化 4/4；共70項瀏覽器測試。總計212項自動化測試全數通過；不重複計入實測。
- 真實來源：三個 provider 直接 HTTP 查詢成功，經正式 loopback preview gateway 的 USD/TWD、政府2027年假日、高雄兩日天氣皆 HTTP 200；Vite dev gateway JPY/TWD HTTP 200。
- 真實瀏覽器畫面：首次三項並行查詢天氣未於25秒測試期限顯示成功；改依序查詢 USD/TWD、2026年政府日曆、天氣均 HTTP 200 且 UI 正確驗證顯示。1440×900 與 390×844 視覺檢查，手機無橫向溢出。外部服務延遲/失效仍可能發生，App 有錯誤及快取提示。候選測試使用受控 fixture，不冒充真實來源。
- Android 原生 Internet 權限及隔離維持；此次未建新 APK、未實機測試 Android/iOS/Windows 安裝。保留 V1.4.0 APK，新的功能需使用本機 Web 版。PWA 手機尺寸測試不代表實機或公開部署。
- 無付費、公開部署或外部登入；天氣僅個人非商業測試，正式商業授權未完成。非安全稽核。詳細操作、限制、來源見 STEP19_PUBLIC_LIFE.md。

# STEP18 V1.4.0 驗收紀錄（2026-12-25）
- npm ci、lint、typecheck、build、release:check 通過。Vite 依賴中 PURE 註解及大 chunk 警告不阻礙建置；初始 JS 682603 bytes／gzip 213182 bytes，離線快取 21 檔。
- Vitest 122/122、proxy 5/5、vault 8/8。
- 核心 E2E 28/28、candidate 16/16（含新增首頁與快速鬧鐘桌面／手機回歸）、PWA 6/6、發布及備份 4/4、智慧規劃 6/6、效率 4/4、個人化 4/4。共 68 項瀏覽器測試，合計 203 項 JS、server、browser 測試。另驗證重要急件入口帶入 P1 及 Android 未授權禁用同步按鈕。
- 1440×900 桌面、390×844 手機：實際渲染檢視首頁和鬧鐘畫面；Android 權限畫面用 mock bridge。非實機 UI。
- Java AlarmWindow 6/6。使用 Android 官方 SDK 平台 35、Build Tools 35.0.0，核對 SDK SHA-1 後編譯 APK，v2/v3 簽章、zipalign 驗證、所有 APK assets 與 dist 逐 byte 一致。package tw.alm.lifemanager、versionCode140、versionName1.4.0、minSdk26、target35。
- 新測試簽章與 V1.3.0 不同，無法直接覆蓋安裝。務必先確認可還原備份，再移除舊版。私鑰未納入專案。
- 未接實機：實際安裝、鎖屏/背景響鈴、重啟、權限及不同品牌省電策略仍待實機驗收。未測 Gradle Windows 重建／iPhone；未開通付費服務、公開部署，非獨立安全稽核。

# STEP17 V1.3.0 驗收紀錄（2026-12-25）
- npm ci 237 套件；lint、typecheck、build、release:check 通過。原始不規則空白與 Java Toast import 錯誤已修正；首輪新隊列單元測試預期64筆，查核90天截止日為63筆，修正測試預期後全數通過。Vite >500 KB chunk 警告仍存在。
- Vitest 122/122（含新增4項原生隊列測試）；proxy 5/5、vault 8/8。
- 核心 E2E 28/28、candidate 14/14（含新增 Android 假 bridge 桌面/手機2項）、PWA 6/6、發布/加密備份4/4、智慧規劃6/6、效率4/4、個人化4/4。Chromium 158 headless，不是 Android 真機。全數201項不同 JS/browser/server 測試通過。
- Java AlarmWindow 6/6（純 Java；到期、過期、排序、去重、空隊列及補響），總計207項不同測試。
- Android 官方 repository SDK平台35 r2、build-tools 35.0.0、platform-tools 37.0.4，下載 SHA-1 核對官方清單：platform=0bb560a90a7a2cbd0dd8348224d518b638fe7949；build tools=2cfaa0bbb2336e9ec18ed3ecea84fa2e2af607bc；platform tools=ea47cb02c83c6194957d618fe62c3d68bccd7f38。用 Android SDK android.jar 編譯全部 Java source，d8 產生 DEX，aapt2 link，zipalign，apksigner 私有測試簽章。APK v2/v3 驗證及 alignment 通過、ZIP CRC 通過，所有 assets 與最終 dist byte-for-byte 一致。AAPT2 badging 核對 package tw.alm.lifemanager / versionCode 130 / versionName 1.3.0 / minSdk26 / target35，無 INTERNET 權限。
- ADB devices -l 無任何實體設備；無真機安裝、實際背景／鎖屏音效、權限對話框、重啟及檔案選擇實機測試。native bridge 測試使用 mock OS，純 Java 測試不代表 OS 送達。實機 A01–A13 見 STEP17_PHONE_ACCEPTANCE.md。Android 原生 App 只管理自己的精準鬧鐘，不同步其他時鐘 App；iPhone 保留 STEP16 方案。Gradle / Windows 重建未驗證；此次採官方工具直接編譯。
- 無公開部署、無付費服務或外部金鑰；簽署私鑰不包含在交付物。非獨立安全稽核。
- 最終回報介面及取消測試更新後，重新執行 test:native 8/8，與已計數 candidate 重疊，不重複計入。

## STEP24 V1.8.0 候選版
- lint/typecheck、130/130 單元測試、建置及 release:check 通過；hosted 及 SQLite 會員測試（裝置隔離/撤銷、10 份歷史留存、MFA 啟用及重放、郵件 mock 驗證/重設/撤銷）通過。沒有傳送真實郵件。
- 28 項既有 Playwright E2E 嘗試執行，但 Chromium 於啟動階段關閉，未完成瀏覽器功能驗收；不得算作通過。實際手機及電腦雙裝置測試待使用者及正式候選版環境。
- 未全面加密原有 IndexedDB；不擅自搬移/清除既有資料。詳 STEP24_SECURE_SYNC.md。

## V1.9.1 鬧鐘聲音修正
- 前景提醒掃描縮短為 5 秒。可靠顯示未解鎖／就緒／靜音狀態；新增鬧鐘時嘗試由使用者點擊解鎖音效，若被阻擋仍保存鬧鐘並明確提示。未成功播放的到期提醒不提前標記為已播放。
- 三種有聲脈衝、立即試聽與 5 秒試響；測試不寫入行程資料庫。瀏覽器實際聲音輸出、手機鎖屏、背景、音量及藍牙須由裝置使用者確認。原生 APK 未重新建置。
- 134/134 Vitest（新增 3 項音效測試）、proxy 5/5、公開 API 4/4、vault 8/8、lint/typecheck/build/release:check、hosted 與 membership 通過。雲端瀏覽器實際點擊「立即試聽」「5 秒後試響」，確認 AudioContext 就緒及兩項播放觸發提示；實體喇叭聲音未能遠端聽取。

## V1.9.2 上傳提醒鈴聲（2026-12-27）
- 使用者提供的 14 個原始 MP3（06–14、16–20）原樣複製至 public/assets，保留 3 款內建音效，共 17 款。透過 Web Audio 解碼、實際到期提醒與立即／5 秒試響共用播放路徑，靜音停止音源。每裝置依會員範圍保存預設選擇；不是每筆鬧鐘獨立音效，不改資料庫、原生 Android 鬧鐘或 iOS 設定。
- lint/typecheck、137/137 單元測試、公開 API、proxy、vault、build、release:check、hosted、membership 通過。伺服器 14 個音檔 UID 權限檢查、audio/mpeg MIME 及逐 byte 相同通過；PWA build 工件含音檔。開發預覽實際瀏覽器選單 17 筆、未來舞曲即時試響、小狗汪汪延遲試響、靜音及重新載入後保留選擇通過。實體喇叭聲音、鎖屏／背景與手機實機待驗收；未重建 APK。

## V1.9.3 鬧鐘與行程刪除（2026-12-27）
- 保留單筆與重複行程的刪除方式；新增獨立的「全部刪除鬧鐘」「全部刪除行程」入口，確認筆數、不可直接復原提示及文字驗證。依既有鬧鐘標記區分資料，單一會員工作區內使用 IndexedDB 交易、快照版本檢查及關聯提醒／例外／送達紀錄清除。保留另一類資料、個人設定及任務；不操作外部手機時鐘。
- lint、typecheck、139/139 Vitest、proxy、life、vault、build、release:check、hosted、membership 通過；原有 14 個 MP3 檔案完整。雲端瀏覽器開發預覽實際新增虛構鬧鐘、取消及確認批次刪除、建立虛構行程與確認批次刪除、空清單停用按鈕通過。未觸及正式個資。
- npm ci --offline 缺乏快取，採同專案既有依賴副本；Playwright 桌面／手機測試在 Chromium 啟動前失敗（退出 127），未計為通過。真機與手機鎖屏未驗證、未重建 APK。

## V1.9.4 鬧鐘單次確認（2026-12-27）
- 全部刪除鬧鐘僅需按一次「確認」，無需輸入文字；顯示筆數、保留取消、交易與過期快照檢查。全部刪除行程仍需輸入原確認文字。未異動會員現有資料。
- lint、typecheck、139/139 Vitest、proxy、life、vault、build、release:check、hosted、membership 通過。開發預覽瀏覽器用單筆虛構鬧鐘確認取消不刪除、按一次確認立即清除、清單歸零。未驗證實體手機、未重建 APK；未重跑自動化 Playwright 套件。

## V1.9.5 邀請碼選填（2026-12-28）
- 登入提示與註冊表單明確標示選填；無邀請碼直接建立普通會員，填寫須通過驗證及原子消費。新增免邀請註冊限速及稽核事件；不修改既有資料與 schema、管理員身分驗證、登入/密碼/復原/同步限制。
- lint、typecheck、139/139 Vitest、proxy、life、vault、build、release:check、hosted、membership 通過。SQLite 合成測試覆蓋缺省與空白邀請碼、重複帳號、錯誤及重複使用邀請碼、登入、範圍隔離、管理員權限拒絕、限速。初次測試以未授權管理頁取得表單 CSRF 不成立，改為直接驗證未授權的管理頁及 POST 均顯示擁有者登入提示，確認沒有新增邀請碼後通過。
- 未在正式資料庫建立測試會員，未重跑 Playwright 或手機實機測試，未啟用郵件或付費服務。

# STEP16 V1.2.0 測試狀態（2026-12-25）
採合成資料，Linux Node 24.24，瀏覽器 Chromium 158（以 npm @sparticuz/chromium 取得，未納入產品依賴），桌面1440×900／手機模擬390×844。
- npm ci 成功（237 套件）；初次 offline 快取未命中，改用網路取得相同 lockfile。
- lint、typecheck、build、release:check 通過。初次 lint 控制字元 regex 警告已調整。build 仍有 >500 kB chunk 警告；首頁 JS 677607 bytes、gzip 211206、21 個快取資產。
- Vitest 118/118（含新 4 項：下一次重複、暫停、任務偏移、過期/遠期/DST、時間取整及捷徑編碼）；proxy 5/5，vault 8/8。
- Java ClockGuard 6/6（JDK compiler module 編譯並執行測試）；這不是 Android APK/Activity 編譯或真機測試。
- 核心 E2E 28/28；PWA 6/6；candidate 基礎導引/大量列表/跨分頁還原 6/6，鬧鐘/任務 UI 4/4 及新交接 2/2 於 test:native 最終重測通過。
- 初次系統 Chromium 路徑缺少執行檔，官方下載受阻；改用替代 headless Chromium 後核心 E2E 全數通過。初次 candidate 選單文字定位衝突、textarea 標籤定位及任務尚未交易完成即跳頁，調整測試為精確定位、角色定位與等待寫入後，test:native 桌面/手機6/6通過。新測試模擬剪貼簿拒絕、驗證 JSON、手動確認、平台切換及暫停；不實際呼叫手機 App。
- 未測真機 iOS、Android、Windows 安裝或音量；Android SDK 未建置 APK，iOS 捷徑需手動建立，AlarmKit 為下一階段原生規格，未執行。無公開部署、無付費服務或 API；非正式安全稽核。
- 發布／加密備份 4/4、智慧時間規劃 6/6、效率 4/4、個人化 4/4。
- 合計不同測試：195 項 JS / browser / server ＋ 6 項 Java guard = 201/201 通過；初期失敗與重測不重複計數。

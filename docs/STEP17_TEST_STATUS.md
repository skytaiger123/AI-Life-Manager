# STEP17 V1.3.0 驗收紀錄（2026-12-25）
- npm ci 237 套件；lint、typecheck、build、release:check 通過。原始不規則空白與 Java Toast import 錯誤已修正；首輪新隊列單元測試預期64筆，查核90天截止日為63筆，修正測試預期後全數通過。Vite >500 KB chunk 警告仍存在。
- Vitest 122/122（含新增4項原生隊列測試）；proxy 5/5、vault 8/8。
- 核心 E2E 28/28、candidate 14/14（含新增 Android 假 bridge 桌面/手機2項）、PWA 6/6、發布/加密備份4/4、智慧規劃6/6、效率4/4、個人化4/4。Chromium 158 headless，不是 Android 真機。全數201項不同 JS/browser/server 測試通過。
- Java AlarmWindow 6/6（純 Java；到期、過期、排序、去重、空隊列及補響），總計207項不同測試。
- Android 官方 repository SDK平台35 r2、build-tools 35.0.0、platform-tools 37.0.4，下載 SHA-1 核對官方清單：platform=0bb560a90a7a2cbd0dd8348224d518b638fe7949；build tools=2cfaa0bbb2336e9ec18ed3ecea84fa2e2af607bc；platform tools=ea47cb02c83c6194957d618fe62c3d68bccd7f38。用 Android SDK android.jar 編譯全部 Java source，d8 產生 DEX，aapt2 link，zipalign，apksigner 私有測試簽章。APK v2/v3 驗證及 alignment 通過、ZIP CRC 通過，所有 assets 與最終 dist byte-for-byte 一致。AAPT2 badging 核對 package tw.alm.lifemanager / versionCode 130 / versionName 1.3.0 / minSdk26 / target35，無 INTERNET 權限。
- ADB devices -l 無任何實體設備；無真機安裝、實際背景／鎖屏音效、權限對話框、重啟及檔案選擇實機測試。native bridge 測試使用 mock OS，純 Java 測試不代表 OS 送達。實機 A01–A13 見 STEP17_PHONE_ACCEPTANCE.md。Android 原生 App 只管理自己的精準鬧鐘，不同步其他時鐘 App；iPhone 保留 STEP16 方案。Gradle / Windows 重建未驗證；此次採官方工具直接編譯。
- 無公開部署、無付費服務或外部金鑰；簽署私鑰不包含在交付物。非獨立安全稽核。
- 最終回報介面及取消測試更新後，重新執行 test:native 8/8，與已計數 candidate 重疊，不重複計入。

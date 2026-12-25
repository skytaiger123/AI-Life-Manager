# STEP17｜Android 原生背景鬧鐘 V1.3.0 測試候選版
2026-12-25，程于洲核准。保留既有 PWA、IndexedDB v2 及 iPhone 手動交接。此次提供 Android APK（獨立下載）與 Android 原生程式碼。沒有公開部署、付費服務、廣告、外部帳號或網路權限。

## 安裝及第一輪實機測試（新手）
1. 先下載 V1.3.0 Android 測試版 APK 到手機（Android 8.0+；舊版系統的 WebView 必須支援現有網頁 JavaScript，建議更新 Android System WebView 並使用 Android 13–15/以上測試）。此為私下測試套件，不是 Google Play 正式發行版。
2. 用手機檔案管理員點 APK，依系統提示允許該來源安裝 App，安裝後撤回該來源權限。不要繞過安全警告；遇到阻擋請回報截圖。APK 已用本機候選簽章簽署，非公開商店簽章。
3. 開啟 App → 鬧鐘與通知 → Android 背景鬧鐘。按「設定精準鬧鐘權限」到 Android 系統鬧鐘與提醒設定允許；按「允許通知」，並確認通知頻道未停用。可在系統設定管理音量、勿擾與通知。
4. 按「15 秒後測試響鈴」，鎖定螢幕，等待15秒。若響鈴，在通知中按停止；或回 App「停止響鈴／取消測試」。最多60秒自動停止。此測試不需啟用資料同步。
5. 新增虛構鬧鐘（如2分鐘後），勾選同意並啟用原生自動同步。核對「系統下一次登記」時間，離開 App 並鎖屏。勿使用「強制停止」測試普通背景行為；那會取消或限制 Android 排程。
6. 測試改期（例如新增2分鐘提醒再修改日期時間），確認舊時刻不響，新時刻響；暫停/刪除/完成任務時確認原生排程消失。測試完成後清除虛構提醒。
7. 若未響，回 App 查看最近系統回報、原生權限、音量、通知頻道、勿擾及廠商省電限制。不要將「系統已登記」或「音訊已啟動」當作實際可聽見。重要時刻需備用系統鬧鐘，未經真機驗證前勿單獨依賴。
8. 舊瀏覽器資料：原電腦或 PWA 先下載 JSON（敏感資料建議用加密備份），自行安全轉移到手機，Android App 內「設定→資料與備份」選檔驗證後還原。原生 App 與瀏覽器來源不同，無自動雲端／跨裝置同步。Android 使用系統檔案選擇器儲存、讀取備份；下載成功需檔案寫入確認，取消不會宣稱成功。文件與檔案選擇器尚待真機驗收。

## 實作細節
- Android App ID tw.alm.lifemanager，versionCode 130；min API 26、target API 35。工程在 native/android-app；STEP16 的 native/android 交接助手另行保留。已用官方 SDK 35、aapt2、d8、zipalign、apksigner 與 Java compiler 實際建置 APK。
- WebView 使用私有本機 HTTPS 虛擬來源 alm.local、資產內嵌，拒絕非本地請求、禁止跨來源 frame、無 INTERNET 權限，不載入歷史原型。JavaScript bridge 僅服務內建 UI；原生不傳資料至網路。手機 APK 的選配 AI Proxy 與 Windows 本機 vault 不可連線，請保留 PWA 使用這些功能。APK 更新必須安裝新版簽署檔，而非 PWA SW 更新。
- 原生精準鬧鐘：SCHEDULE_EXACT_ALARM（Android 12+ 需使用者授權），POST_NOTIFICATIONS（Android 13+），AlarmManager.setAlarmClock、immutable PendingIntent、私有 receiver、boot/package/time change 重新登記。只管理本套件鬧鐘，**不寫入其他時鐘 App 鬧鐘清單**。
- 背景響鈴：精準 alarm receiver 取到期項目、先持久標記避免重複，再登記下一項；前景媒體播放服務播放手機預設鬧鐘音效（AudioAttributes.USAGE_ALARM），不調高系統音量、不要求勿擾豁免或全螢幕權限。高優先通知可停止，60秒後停止；服務不成功則嘗試備用通知。原生音訊開始回報不代表物理揚聲器出聲。多項同時到期合併一次響鈴。停止音效不代表任務完成；App 內仍可解除/延後。App 內建音效在原生模式且權限可用時抑制，避免同時響兩次。
- 自動同步：啟用前明確勾選；Dexie 已提交快照、頁面恢復及每30秒檢查。由規則、行程、任務、例外及交付狀態重新產生所有未來提醒；保留重複日期、提前偏移、延期及取消；跨時區按原資料定義的絕對時刻。原生端檢驗格式、唯一ID、長度、範圍；SharedPreferences 同步 commit、同一個 PendingIntent 重新登記下一項，收到舊 broadcast 時重新讀取現有隊列，不響已取消項目。
- 有限範圍：未來90天、最早2000項，超額顯示數量；重新開啟 App 擴展視窗。手機長時間不開 App 超過90天不保證後續重複鬧鐘。遲到超過2分鐘不補響，用 App 內通知查看歷史。重啟後需要系統可啟動 App 的 boot broadcast（一般為解鎖後），關機、強制停止、清除資料、撤銷權限、廠商省電及勿擾不保證響鈴。已開始響鈴的鬧鐘若在 App 改期，先按停止。
- IndexedDB 與原生隊列不是同一交易：若資料寫入後立即強制停止、系統權限撤回或同步出錯，原生可能保留舊隊列。開 App 確認同步狀態再關閉；出錯可關閉同步取消所有本 App 排程，修復後重開。既有手機鬧鐘仍不受影響。本機資料清除／還原需等同步完成。未做雲端同步。
- 官方文件：https://developer.android.com/develop/background-work/services/alarms ；https://developer.android.com/about/versions/14/changes/schedule-exact-alarms 。

## Codex／開發者重建
1. 專案根目錄 npm ci、npm run build，再以 Android Studio 開啟 native/android-app（JDK17/SDK35/Gradle8.9/AGP8.7.3）。Gradle 如拒絕 manifest 的 package 屬性（直接 aapt2 需要此值），在 Gradle 專用 manifest 移除 package/版本屬性，namespace/versionCode/versionName 已在 app/build.gradle 定義。Gradle 路徑未在本次實際執行。
2. Linux 已實測 build-offline-linux.sh：輸入官方 android.jar、build-tools 35 目錄、自己建立的私密 keystore（alias alm）與輸出 APK。可使用 keytool 建立新候選 keystore；請在安全離線位置保存，勿將密碼或私鑰放入專案。腳本支援互動輸入密碼或用環境變數 ALM_KEY_PASS。此版候選簽章私鑰不隨 ZIP 提供，使用不同簽章不能直接覆蓋安裝，請先備份再依系統要求卸載舊版後安裝。正式發布需由使用者自行掌管持久簽署金鑰。
3. Android Studio debug APK 或重新簽署 APK 的套件 ID 相同，簽署憑證不同可能需要備份後卸載再安裝。此版 APK 以獨立檔提供，不需 Android Studio 才能安裝。Windows 版打包及真機未測。
4. 自動測試：npm run test:native 包含瀏覽器假 Android bridge 測試，確認 JS 與 UI 的契約，不是實際 Android OS。native/android-app/tests/AlarmWindowTest.java 是純 Java 計時政策測試。

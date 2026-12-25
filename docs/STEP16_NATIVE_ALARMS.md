# STEP16｜V1.2.0 原生鬧鐘交接
2026-12-25，程于洲核准 Android＋iPhone 雙平台規劃。保留本機 PWA 與 IndexedDB v2；無公開部署、付費服務、帳號或外部網路請求。

## 一分鐘使用方式
1. 使用原本瀏覽器與網址，先匯出舊版備份，再啟動新版。
2. 通知中心建立鬧鐘（或行程/任務設定提醒）。在「手機原生鬧鐘」選手機系統與交接提醒。
3. 核對下次響鈴日期、時間、裝置時區。複製資料或直接查看。Android 可手動設定時鐘，或使用下列自建助手；iPhone 可手動設定時鐘或使用自建捷徑。
4. 在手機時鐘核對日期、時刻、開關、音量及鈴聲，回到 App 勾選確認（僅本頁暫記，不是 OS 回報，重載即清除）。
5. App 內提醒仍開啟，可能雙重響鈴；獨立鬧鐘可手動暫停 App 端。原生鬧鐘不會被 App 暫停、修改、刪除、還原或同步。改期後先撤銷舊手機鬧鐘再建新鬧鐘，避免重複。

手機本身須能開啟 PWA（需可達的安全來源；127.0.0.1 僅限電腦自己，沒有跨裝置同步）。現階段直接用 Windows 查看設定資料，再手動在手機輸入即可，無需部署。將電腦資料交接到手機時需確認手機時區與畫面一致。不要把私人資料傳到陌生服務。

## Android 交接助手（原始碼，非已安裝 APK）
native/android 根目錄含 Gradle 專案及 Java source。Android SDK 未安裝於本次環境，未建置 APK、未真機執行。
- Windows 安裝 Android Studio（免費工具）、JDK 17、SDK Platform 35，開啟 native/android；Gradle 8.9 搭配 AGP 8.7.3。若 IDE 需要 Gradle wrapper，透過本機已安裝的 Gradle 8.9 執行 gradle wrapper --gradle-version 8.9；首次同步需下載對應依賴。不要公開發布。
- 使用手機開發者模式的 USB 偵錯或 Android 模擬器，以 Android Studio Run 安裝 debug 版。確認信任電腦；完成後可關閉 USB 偵錯。
- 在手機長按貼上 App 複製的 JSON，核對並勾選確認，再點按開啟手機時鐘。助手使用 ACTION_SET_ALARM、EXTRA_HOUR、EXTRA_MINUTES、EXTRA_MESSAGE、EXTRA_SKIP_UI=false，宣告 SET_ALARM 權限；無 INTERNET 權限、不在背景監控剪貼簿、不持久儲存傳入文字。時鐘 App 不支援或拒絕時手動設定。
- 只交接一次下次時刻，無重複日參數；不預設跳過時鐘 UI。不會控制其他既有鬧鐘。ACTION_SHOW_ALARMS 可嘗試開啟時鐘列表。沒有可靠成功回傳，須人工核對。
- Java ClockGuard 對實際手機時區重新核對「下一次相同時刻」，拒絕過期、非整分鐘、遠期日期及 DST 歧義。純 Java 測試位於 native/android/tests，需 JDK（javac），不依賴 Android SDK。
- 官網：https://developer.android.com/guide/components/intents-common#Clock

## iPhone：自建捷徑（不必安裝 iOS 原生 App）
在 iPhone 的「捷徑」App 建立名為「AI人生事務管家鬧鐘」的個人捷徑。PWA 使用 Apple 官方 shortcuts://run-shortcut URL scheme 並傳入三行純文字：24h HH:mm、名稱、完整日期時間與時區。使用者須自行建立捷徑，不會下載或秘密安裝。
1. 新增「分割文字」（Split Text），輸入選擇捷徑輸入，分隔符為新行。
2. 三次「從列表取得項目」（Get Item from List），分別取得第 1（時間）、第 2（名稱）、第 3（預定日期時區）項；可使用「設定變數」命名。
3. 新增「顯示提示」（Show Alert），顯示名稱及預定日期時區，確認手機時鐘的下一次相同時間確實等於預定日期，開啟取消選項；不符就取消。
4. 新增「建立鬧鐘」（Create Alarm / Add Alarm，依 iOS 語言版本），時間使用第 1 項（如動作需要日期型別，先用「從輸入取得日期」轉換；請先測試 08:30 格式，若無法解析，改手動輸入），標籤使用第 2 項；不設定重複。若介面不支援變數或動作不存在，改用時鐘 App 手動設定。
5. 以距現在15分鐘的虛構事項測試。回到 PWA 選 iPhone，點「開啟 iPhone 捷徑」，接受系統可能顯示的確認提示。再次進入時鐘 App 核對是否建立，並實測鎖屏及勿擾。不要僅憑 PWA 的交接訊息認為已設好。此捷徑操作未在實體 iPhone 驗證。
- Apple 說明：https://support.apple.com/guide/shortcuts/run-a-shortcut-using-a-url-scheme-apd624386f42/ios

## iOS 原生 App 後續規格（尚未實作）
- iOS 26+、macOS/Xcode，AlarmKit AlarmManager.requestAuthorization、Info.plist NSAlarmKitUsageDescription；授權後以唯一 UUID schedule，按既有 App 提醒識別碼與版本持久對應，支援取消、暫停、恢復及查詢。舊版 iOS 採捷徑/手動。
- AlarmKit 是 App 專屬系統鬧鐘，並非任意操作 Apple 時鐘 App 的鬧鐘。原生橋接需驗證 JS payload、限制來源、異動原生結果真實回傳；行程變更先預覽，再取消舊/設定新，部分失敗顯示需要人工處理。拒絕授權時保留 App 提醒。
- 真機需測試一次/每週、倒數、鎖屏、勿擾、重啟、取消、改期、權限拒絕、DST 及跨時區。不得承諾關機、沒電或所有廠牌省電下仍會響。
- 官網：https://developer.apple.com/documentation/AlarmKit/scheduling-an-alarm-with-alarmkit

## 安全與界線
PWA 計算下一次有效 App 規則（偏移、任務期限、重複例外，最多366天），整分鐘向上取整；以當前裝置時區呈現。僅當原生日/時刻可代表同一絕對時間時才給快捷交接。過期、遠期或有 DST 歧義時只給人工日期資訊，不應設成下一次同時刻。倒數轉成目標時間一次提醒，不是原生倒數計時器；重複只交接下一次，無原生雙向同步。
原 schema、交易及備份不變；不儲存外部鬧鐘識別碼，不從其他 App 讀取狀態。手動確認是暫時 UI 狀態，不能當作稽核或成功證明。P1/P2 待辦與獨立鬧鐘顯示原生建議。禁止自動關閉既有 App 提醒；人工作業可能重複。App 未執行不保證前景提醒。

## 舊版升級及 Codex 驗收
保存使用者原本的資料庫來源及瀏覽器設定檔。Windows 先匯出備份，停止舊版預覽，解壓新版、雙擊 START-PREVIEW-WINDOWS.cmd，使用既有 http://127.0.0.1:4173；若提示新版，先儲存表單再確認更新。不要清除網站資料。已附 dist，可預覽，不需安裝 npm 套件。Codex 開啟 AI-Life-Manager 資料夾並讀取 AGENTS.md。本機開發 npm ci、npm run lint、npm run typecheck、npm test、npm run build、npm run test:native（需 Playwright Chromium；4174 專用測試來源不讀使用者的4173資料）。

# AI 人生事務管家 / AI Life Manager

STEP25 V1.9.0：[公司經營與大學生雙工作台](docs/STEP25_ROLE_WORKSPACE.md)。
STEP24 V1.8.0 智慧同步與會員安全候選版：[功能、操作與限制](docs/STEP24_SECURE_SYNC.md)。

STEP23 V1.7.0 獨立會員及加密同步候選版：[會員操作、安全及限制](docs/STEP23_MEMBERSHIP.md)。

STEP22 V1.6.0 會員體驗與 GitHub CI：請看 [發布、回復及會員說明](docs/STEP22_RELEASE_AND_MEMBERS.md)。
STEP 19 公開 API 生活資訊候選版 V1.5.0 — 程于洲 — 2026-12-25

## STEP19 V1.5.0
- 新增生活資訊：台灣政府放假日、外幣參考換算、個人非商業測試天氣。手動查詢、來源時間、資料快取及隱私控制。
- 以本機 Windows Web/PWA 服務使用，不公開部署；Android 原生離線隔離維持，不另編 APK。
- 安裝與 API 條款見 [STEP19 公開 API](docs/STEP19_PUBLIC_LIFE.md)。

## STEP18 V1.4.0
- 首頁突出下一個行程、快速新增與可點擊統計；手機五大導航；鬧鐘快速設定及三步原生權限導引。
- 安裝前務必閱讀 [STEP18 介面及簽章注意事項](docs/STEP18_GLANCEABLE_UI.md)。

## STEP17 V1.3.0
- Android 離線 APK：完整 WebView 介面、系統 AlarmManager 精準提醒、使用者授權後自動同步、15 秒測試、最多60秒鈴聲及停止。
- APK 與瀏覽器資料獨立，透過 JSON/加密備份手動移轉。Android 原生鬧鐘為本 App 專屬系統排程，不修改其他時鐘 App。
- 安裝、權限、實機驗收、90天/2000項限制及簽章說明：docs/STEP17_ANDROID_NATIVE.md。尚未真機驗證。

## STEP16 V1.2.0
- 通知中心 → 手機原生鬧鐘：選擇提醒、預覽下次時間、手動交接 Android 或 iPhone。
- Android 交接助手原始碼與 iPhone 捷徑設定說明見 docs/STEP16_NATIVE_ALARMS.md；不含已編譯 APK 或 iOS App，未真機驗收。不自動同步或假報成功。
- 保留原 IndexedDB v2 資料與前景提醒；遠期日期或夏令時間歧義不提供僅時刻的快捷交接。

## STEP15 V1.1.0
- 四大首頁操作、主導覽精簡、表單收合、快速儲存與多重提前提醒。
- 單次、每天、平日、每週及倒數鬧鐘、三種可試聽音效及延後提醒。前景使用，不保證背景響鈴。
- 升級、限制與實作見 docs/STEP15_FOCUS_ALARMS.md。

## STEP14 發布候選版
- 首次使用導引（四步、可暫停／略過／重啟）、首頁入口、全域搜尋及幫助。
- 路由分載、50 筆任務分頁、排序及提醒掃描優化；保留上版離線資源。
- 普通備份匯出驗證、跨視窗還原及清除版本防護、未來主要版本阻擋；IndexedDB v2 保留。
- 詳細操作、升級與還原：docs/STEP14_INSTALLATION_MANUAL.md；驗收：docs/STEP14_RELEASE_GATE.md、docs/TEST_STATUS.md。
- 候選版供本機測試，不是已正式商業上線。未公開部署、未啟用付費服務。

## Windows 快速試用
1. 解壓縮，安裝 Node.js 24（最低 22.12，https://nodejs.org/）。
2. 雙擊 START-PREVIEW-WINDOWS.cmd，瀏覽 http://127.0.0.1:4173。已編譯 dist，不需 npm 安裝。
3. 開發改用 START-WINDOWS.cmd（npm ci，需網路），瀏覽 http://127.0.0.1:5173。
4. **兩個網址的 IndexedDB 各自獨立！** 同瀏覽器、同設定檔、同網址才可讀回原資料。先用虛構資料；可用 JSON 備份跨來源轉移，不是自動同步。
5. 給 Codex：開啟解壓後 AI-Life-Manager 資料夾，閱讀 AGENTS.md 與 START_HERE_新手指南.md。

## STEP06 保留功能
- 日（時間排序）、週（七日欄）、月（日期格）、年（月摘要可跳轉），日期導航、搜尋與分類。
- 新增、編輯、複製、刪除、拖曳改日後確認；標題、時區、全天/跨日、忙碌/空閒、地點、備註。
- 每日、每週、每月、每年重複，間隔、週幾、結束日期或次數；單次異動/刪除、整系列編輯。
- 衝突、緩衝、疑似重複警告；草稿預覽、確認後儲存，可用工作時間內替代時段。
- IndexedDB（Dexie）v1→v2 schema、分類預設、資料驗證、原子交易、版本檢查、異動紀錄。
- 分類新增、修改、隱藏、排序、刪除/重新分配；時區、工作時間、緩衝設定；今日總覽讀取實際資料。

## STEP07 保留功能
- 待辦 CRUD、子任務一層、期限（無／日期／時刻）、開始日期、分類、耗時、依賴、完成與重開、搜尋、P1–P4 及人工覆寫。
- 通知中心可為已儲存行程與有期限任務新增多個提醒；前景30秒掃描、補列、延後與標記處理；使用者主動授權系統通知。
- 每日／每週事務摘要、歷史不足標示、空閒、衝突數、完成率、首頁即時待辦。
- 完整 JSON 備份，20MB上限，版本/資料驗證、預覽、輸入「還原」才覆蓋，交易失敗回滾；清除資料需輸入「清除」。
- CSV 防試算表公式注入，ICS 單次事件（不含重複系列，匯出時列出省略）。JSON 保留所有行程系列與例外。
- 資料庫名稱及實體 schema v2 沿用 V0.2.0，不需 destructive migration；啟用先前預留表。

## STEP08 保留功能
- 本機中文規則解析：今天、明天、後天、下週指定日、YYYY-MM-DD、月日（本年）、中文時間及24小時格式、單次全天、跨午夜時長、期限、多重提醒；有限英文 task/today/tomorrow/next weekday，最多20筆，以換行或分號分隔。缺失欄位要求釐清，未提供時長標示60分鐘假設。
- 可編輯草稿、衝突/批內碰撞及疑似重複待辦、確認後才寫入正式資料。IndexedDB drafts 預留表；20分鐘有效、取消/重預覽、資料變更拒絕、交易中全部回滾、同一草稿重複確認返回原 ID。
- 選配 OpenAI API 本機後端（127.0.0.1:8787），預設不開啟，需 AI_ENABLE=1、使用者自備金鑰與模型、前端明確同意本次傳送。只傳本次文字、時間/時區、分類名，不傳行事曆及待辦內容。伺服器使用 Responses API、結構化輸出、store:false、限流、逾時及來源限制。未呼叫真實付費 API；僅模擬測試。
- 本階段只支援新增單次行程與待辦。不支援文字修改/刪除/重複規則、複雜中文、多語系完整理解、AI 摘要、Undo；既有介面可繼續操作。

## STEP09 保留功能
- 正式預覽版 PWA manifest、192/512px 圖示、Service Worker 編譯資產預快取及離線路由；首次需連線載入完成。開發模式不註冊 Service Worker。
- 安裝、離線狀態、檢查更新與持久儲存許可 UI。更新下載後等待使用者儲存並確認，啟用新快取並重新載入；不清除 IndexedDB。
- 資料與備份頁：格式/關聯檢查、問題分類、原始 JSON 下載、明確確認、安全交易修復；只解除不存在的分類/母任務參照、補缺設定、清除孤立衍生提醒紀錄。保留無法確認的錯誤，不自動刪除事件任務。資料若在預覽後更改則拒絕修復並重查。
- 手機安全區、輸入文字尺寸、觸控、鍵盤焦點、減少動畫、錯誤復原畫面。持久儲存由瀏覽器決定，並非真正備份。
- 手機安裝需 HTTPS 正式來源；本機 127.0.0.1 只供電腦測試。手機實機及 OS 安裝對話框未驗證。尚無可靠背景推播、雲端同步或公開部署。

## STEP10 保留功能
- 個人設定 → 安全與發布準備：AES-256-GCM 加密備份、密語解密、預覽與明確還原，可離線使用。
- START-VAULT-WINDOWS.cmd：手動啟用本機帳號及版本化加密快照，僅 127.0.0.1:4173；預設普通 preview 關閉服務。帳號只隔離 server 快照，原 IndexedDB 不被帳號隔離，請使用獨立 profile。
- server 以 scrypt 密碼雜湊、cookie session、Host/Origin 檢查、節流、原子檔案替換及版本衝突拒絕；預覽版 CSP、header、舊原型 sandbox。
- 5,000 任務＋2,000 提醒關聯測試，release:check 工件檢查。無公開部署、金流、付費開通，真機及正式安全審核待驗收。
- 商業計畫、局部安全與已知限制見 docs/STEP10_IMPLEMENTATION.md。此版非正式上線認證。

## STEP11 新功能
- 今日總覽或 AI 私人秘書 → 智慧規劃與查詢修改。完全本機規則：工作日/有效工作時段、忙碌行程、緩衝、P1–P4、期限、依賴、待辦預估時長；產生每日建議，確認才新增專注時段，不修改任務期限或狀態。
- 自然語言查詢（指定日、本週/下週、逾期、全部未完成、關鍵字）及單次行程移動、任務期限/優先度/完成/重新開啟；同名拒絕，重複須指定原日期。修改先預覽、檢查衝突、重新選擇替代、明確確認、交易中拒絕過期資料。
- 支援語句：「查詢本週事務」、「將今天行程「課程會議」改到明天下午3點」、「將待辦「行政報告」期限改為明天下午5點」、「將待辦「行政報告」優先順序改為P1」。完整規格 docs/STEP11_IMPLEMENTATION.md。
- 進階功能非生成式模型，僅受限繁中命令與貪婪規劃。無自動延期、批次刪除、自動雲端同步或正式部署。保留 STEP10 的商業上線限制。

## 架構
src/domain/calendar/engine.ts（重複與衝突演算）、src/shared/validation/calendar.ts（Zod 驗證）、src/infrastructure/db/database.ts（Dexie）、src/application/calendarService.ts（讀寫、交易、異動記錄）、src/application/useCalendar.ts（liveQuery）、src/features/calendar（四視圖與編輯器）。UI 不直接操作資料表。
docs 保存 STEP03/04 原始規格、歷史紀錄及 STEP06 追蹤、測試與決策。dist 是已編譯版本；node_modules 不包含。

## 驗證
npm ci → npm run lint → npm run typecheck → npm test → npm run test:proxy → npm run test:life → npm run test:vault → npm run build → npm run release:check。
npx playwright install chromium → npm run test:e2e → npm run test:pwa → npm run test:release → npm run test:planner → npm run test:efficiency → npm run test:personal → npm run test:candidate（先 build，勿同時啟動 4173 預覽）。
實際測試結果見 docs/TEST_STATUS.md。

## 已知邊界
單機單瀏覽器設定檔，不跨裝置同步；清除網站資料會刪除資料。週/日為排序欄/清單，尚非有分鐘比例的時間格；不提供手機拖曳。重複系列確認預覽為有限範圍（最長366日），未來超出需重新檢查；視圖會檢查已顯示的日期。提醒不保證關閉 App 後送達；重複系列約最近30日補列。歷史報告使用現有紀錄，不能完整重建已刪除或重開的任務。ICS 僅單次；JSON 完整備份為未加密檔，請妥善保存。本機自然語言規則已實作；選配付費 API 尚未以真實金鑰驗證。PWA 已啟用；選配帳號只管理本機伺服器加密快照，無雲端帳號、第三方同步或公開部署。離線啟動不代表瀏覽器絕不清除儲存；原始損壞資料備份未必可直接還原。本版為迭代開發，不是正式商業上線版。

## STEP12 V0.8.0 效率管理
今日總覽 → 效率管理與週月規劃（桌面側欄亦可直達 /efficiency）。以本機資料即時計算週月行事曆安排、工作容量、忙碌占用率、專注時段、任務完成率與目前逾期，提供每日分布及 CSV 自動摘要。不是實際工時打卡，也不在背景寄送。
- 週月規劃在未來工作日安排每個待辦最多一次，避開既有忙碌、緩衝、期限與依賴；確認先預覽再使用 STEP11 原子交易，選取才加入專注行程。
- 目標：名稱、數量、單位、可選期限、手動進度、封存。每日習慣：開始日期、指定日期打卡/取消、封存、期間達成率。由 IndexedDB settings.reportPreferences.efficiencyV1 保存，原 v2 schema 不變，備份及還原涵蓋。
- 無外部分析 SDK、生成式 AI 呼叫、付費或公開部署。詳細規格 docs/STEP12_IMPLEMENTATION.md；新瀏覽器測試 npm run test:efficiency（先建置 dist）。

## STEP13 V0.9.0 智慧個人化與情境感知
- 今日總覽 → 設定個人化首頁，或桌面側欄「個人化管理」(/personal)。六種職業模式、顯示名稱、專注分鐘偏好（每日及週月規劃預設）、六個首頁區塊可選與排序。工作日/時段仍由個人設定單獨控制。
- 自訂工作或生活角色，將既有分類逐一映射。每週工作生活平衡統計 busy 定時行程聯集，跨類重疊獨立列出；不代表實際工時。不自動重新分類事務。
- 六種職業日程範本、可自訂1–8個同日定時行程、儲存/移除；預覽後確認才以原行事曆服務原子批次寫入，衝突不可提交。無自動套用。
- 情境建議依時區、現在時間、工作日、當前/下一行程及未完成任務，在首頁載入/本機資料變動時計算；不讀取 GPS、感測器或外部服務。
- 智慧搜尋 (/search) 使用繁中關鍵字及 NFKC 正規化，標題優先、多詞 AND；行程起日內31天實際展開，其餘搜尋所有現存任務、目標、習慣、已存自訂範本。最多100筆，連到對應功能頁。非語意向量搜尋。
- 個人化資料經 Zod 驗證存於既有 settings.reportPreferences.personalV1；原 v2 schema 保留，備份及還原涵蓋，與 STEP12 追蹤共存。詳細 docs/STEP13_IMPLEMENTATION.md；npm run test:personal（先 build）。

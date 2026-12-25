# AI 人生事務管家｜STEP 04 UI／UX 介面規格 V1.0
日期：2026-12-23；專案發起人：程于洲。STEP 01–03 已確認。本文件為 STEP03 技術規格的 UI 補充，非替代，不縮減 FR01–FR10 或 T01–T24。交付：可離線開啟的 HTML 互動原型、設計系統、全部路由及正式 UI 驗收規格。原型僅虛構資料、記憶體狀態；重新整理即重置。不連線，不實作持久化、可靠背景通知、真 AI 或完整排程演算法。

## 1. 設計方向
產品定位：讓忙碌的專業人士快速掌握今日、用一句話建立事務，在同一處追蹤行程與任務。以原創「深海藍＋晨曦白」商務風格，不模仿任何既有專有介面。首頁優先呈現日期、行程、P1 任務與可採取的行動；不以裝飾、虛構數位人或大型圖像佔用管理工作空間。3D人物延後。繁體中文優先、24 小時、週一週首、預設台北時區；保留英文及長文字適配。品牌簡易 L 字標為暫定識別，商標及正式品牌未查核。
設計效率目標：首頁至新增行程 ≤2 次點擊；今天→待辦勾選一鍵完成；建立行程所需欄位最少化（名稱、日期、時間，其他合理預設可修改）；不強制登入或授權通知才能使用基本功能。

## 2. 設計系統
| Token | 值 | 用途 |
|---|---|---|
| color.canvas | #F3F6FA | 工作區底色 |
| color.surface | #FFFFFF | 內容、表單 |
| color.nav | #14243E | 深藍側欄 |
| color.text | #15243C | 主文字 |
| color.muted | #596B82 | 次文字 |
| color.border | #DCE4EE | 一般分隔線 |
| color.inputBorder | #BDCBDC | 表單邊框，需驗證可辨識性 |
| color.primary | #285CC6 | 主要操作 |
| color.primaryHover | #1C489F | 主要操作 hover |
| color.focus | #75A8FF | 鍵盤焦點，需與背景實測 |
| color.success | #16765F | 完成、正確 |
| color.warning | #9A550A | 衝突風險、提醒 |
| color.danger | #B22E3C | 高優先、刪除、重疊 |
字體：Noto Sans TC（已安裝時）→ Microsoft JhengHei → system-ui。正式 UI 不依賴外部字體下載；標題28/24px（桌面/手機）、區塊標題19/17px、正文15–16px、次文字13–14px、日曆密集標記不低於12px（點擊區獨立達44px，手機月格以日期與色點為主）。數字等寬、金額不適用。間距 4/8/12/16/20/24/32px；卡片16px圓角（手機13px）；表單9–10px；陰影僅浮層與卡片輕微層次。預設淺色，深色主題非 V1.0。
分類色：工作#326BCA、會議#B33A51、私人#258065、家庭#AA6A24、學習#8055B7、健康#AE4F81、財務#287D86、休閒#64748B、自訂色必須驗證。彩色標籤搭配文字或圖示，勿以顏色作唯一意義；任務 P1–P4 輔以名稱。
互動：最小觸控目標44x44 CSS px（相鄰日期可採密集排布但提供等價大按鈕及日清單）、焦點可見、正常/hover/active/focus/disabled/loading，明確禁止重複提交。對比目標一般文字4.5:1、大字3:1、必要非文字要3:1（正式實作需測量）；鍵盤 tab 順序與視覺順序一致；禁止僅用顏色、hover、拖曳。導覽 active 以 aria-current。禁止捏造統計。

## 3. 響應式版型
| 寬度 | 導覽 | 主內容 | 編輯器 |
|---|---|---|---|
| ≥1280 | 固定248px側欄、72px上列 | 32px內距；內容上限1536px；首頁2欄（1.6:1），4個KPI | 右側抽屜或寬610px對話框，原型採對話框 |
| 768–1279 | 200–248px側欄 | 24px內距；不足1050px改單欄；KPI視寬調整 | 對話框寬最多610px |
| 360–767 | 62px頂列＋固定底部5個入口 | 14–16px內距；首頁單欄、KPI 2×2、底部預留安全區 | 近全寬可捲動表單；保存與取消可見 |
桌面側欄順序：今日總覽／智慧行事曆／任務管理／AI管家／通知中心／事務報告／設定。手機底部：總覽／日曆／任務／AI／設定；頂端通知；設定內設明確報告與資料備份入口。正式 UI 應用路由與 URL 保留目前畫面、日曆 view/date 及任務 filter；返回可回原狀態。縮放200%、裝置旋轉、鍵盤彈出時檢查捲動與焦點。禁止整頁橫向溢出，必要日曆內部可滾動且標籤固定。手機底部不遮住表單及提示。

## 4. 頁面契約
### UI01 今日總覽 /
標頭：日期、問候、新增行程。KPI：今日行程、今日未完成、P1 未完成、今日完成率（無分母—；正式數值依 STEP03，不取原型簡化統計）。左主欄今日時間軸（依時間、全天置首）、優先處理任務（按 P1–P4/期限）、完成快速操作；右欄本機或 AI 事務摘要、完成進度、接下來行程。每張卡片可到相應路由/日期。手機順序：標頭→KPI→時間軸→優先任務→摘要。空白提供「新增第一個行程／任務」，沒有未完成任務顯示明確空態。若資料讀取失敗不把未知數據顯示為0。
### UI02 智慧行事曆 /calendar?view=week&date=YYYY-MM-DD
上列：上一／今天／下一、日期標題、日期跳轉、日週月年、搜尋、分類篩選、建立。日：時間軸與全天區、行程點選。週：桌面七欄時間格、重疊並排或聚合、sticky時刻、全天區；手機七天日期帶＋按日期分組的清單；原型使用縱列事件卡，不代表正式精準時間格。月：7欄日期格，跨月灰色、今天與選中分開標記；桌面事件摘要＋超額「另 N 項」展開；手機色點＋選中日期的大清單，不能只靠色點資訊。年：12個月份縮圖／摘要及選月；選中後進入月。搜尋與篩選不改變資料；全天、跨日、重複及不同時區按 domain 處理；重疊標籤、重複標誌、提醒圖示加文字說明。拖曳後只預覽，顯示新舊時間及確認，提供編輯表單替代。日期超出查詢界限顯示「請縮小查詢區間」。行程點擊開啟編輯器。
### UI03 任務 /tasks?filter=today
今日、本週、全部、逾期、已完成；搜尋與分類；P1–P4 以四象限摘要可篩選，列表按系統優先度或使用者排序；每列勾選、名稱、期限、優先度、分類、耗時、進行中／完成、編輯、更多（延期/刪除）。行動版以卡片代替寬表格。勾選後即更新，提供 Undo，未完成子任務先提醒；視覺展示「人工指定」和「系統建議」及原因。空清單顯示新增任務。
### UI04 AI 私人秘書 /assistant
頂端模式：本機規則／雲端AI已連接／雲端不可用，不允許錯誤標為已連接。輸入文字、可取消請求、處理中狀態；顯示 AI 待確認卡（新建/修改/刪除種類、日期時間、分類、提醒、假設及問題），可編輯每筆操作、取消整批、確認全部。草稿中衝突與既有衝突卡並列；可選替代時段、明示保留或取消；錯誤或過期重載並重新確認。模型回覆純文字，拒絕任意網址或指令；送出資料前解釋雲端模式會傳輸必要內容，允許選擇本機，不傳金鑰。無 API key 時顯示限制與本機規則例子。原型只模擬單筆「月/日 HH:mm 標題」，2026示範年份。
### UI05 通知中心（全站抽屜或 /notices）
分類：未處理／已處理／延後／未能準時送達（補列）；每列時間、事項、狀態、檢視原行程／任務、延後、解除或標記處理；通知權限在設定中按需請求。若瀏覽器通知被拒絕仍可用 App 內通知；App 未執行的提醒可能漏送，下次開啟補列；不展示假系統推播。通知空態「目前沒有待處理通知」。
### UI06 事務報告 /reports
每日／每週、日期選擇與前後導航；期間行程數、待辦與逾期、完成率和空閒區間，工作/私人分類分布；先展示程式實算資料，再顯示有標明來源的 AI／本機摘要。晨間計畫與晚間回顧、查看原始項目。資料不全顯示資料不足；無分母顯示—。過往重新開啟的完成率依歷史判斷。圖表提供文字數字替代；不使用虛構排行榜或無依據工作效率分數。
### UI07 個人設定 /settings + /settings/data
分組：工作時間/工作日、時區、語言、緩衝時間、預設提醒、全天提醒時間；分類名稱/顏色/顯示或隱藏/排序/刪除（確認重新分配）；通知權限及 AI 模式/授權。資料頁：JSON 備份/選檔驗證/版本與筆數預覽/替換確認/成功回報；CSV 行程或任務匯出、ICS 行事曆匯出；清除資料二次確認（輸入「清除」）。本機裝置資料無自動雲端同步或加密保證，提醒共用設備與備份敏感。不可將 API 金鑰輸入存放於前端。原型僅提供 demo JSON 匯出，其他功能為正式設計契約。

## 5. 共用流程及必要對話框
| 元件 | 欄位／操作 | 驗證及行為 |
|---|---|---|
| EventEditor | title, date, start/end（含結束日期）, timezone, allDay, category, location, note, busy/free, recurrence, reminderRules；複製／刪除／儲存 | title必填、end>start、date-only end exclusive；刪除／系列需確認；重疊先處理；未儲存關閉先提醒 |
| TaskEditor | title, description, startDate, dueDate 或 dueAtUtc, importance, urgency, priorityOverride, estimatedMinutes, dependencyNote, parent/children, category, status, reminderRules | 日期型與時刻型互斥；可無期限；子任務一層無循環；人工優先 |
| RecurrenceEditor | 每日/週/月/年、interval、週幾、結束方式、例外、預覽未來5次 | 依STEP03跳過不存在日，DST警告；單次／整系列修改刪除先顯示影響 |
| ReminderEditor | 多重偏移（5/10/15/30分、1/2小時、1/3/7天、自訂），啟用，基準 | 偏移非負，無基準拒絕；重複值合併 |
| ConflictPanel | 原行程與提案時間、類型、3 個建議時段 | 重疊／緩衝／疑似重複區別；可取消、調整、確認保留；無候選時明示 |
| ConfirmationDialog | 受影響事項、前後值、取消及明確動詞 | 刪除按鈕不可預設焦點；Esc取消；回復觸發焦點 |
| DataRestoreDialog | 檔案大小、版本、筆數、驗證與錯誤、備份提醒、確認覆蓋 | 不支援版本拒絕；不寫入直到確認；失敗完整回滾 |
| Toast/InlineAlert | 成功/警告/錯誤、undo（可用時） | 狀態宣告 live region；錯誤不只短暫 toast，欄位旁顯示並可聚焦 |
| Loading/Empty/Error | skeleton/空態/錯誤與重試 | 不能用假資料取代缺少資料；保留未保存輸入 |
| CategoryEditor | 名稱、HEX色、隱藏、排序、刪除後分配 | 長度、重名與引用檢查；不以色彩單獨傳達 |

## 6. 介面文字規格（正式版）
「草稿已產生，尚未建立行程」；「確認新增 2 項行程」；「行程時間重疊，請調整時段或確認保留」；「目前找不到可用時段，請擴大搜尋範圍」；「資料已變更，請重新檢查後再確認」；「目前為本機規則模式，複雜指令可能需手動新增」；「背景通知未必準時送達」；「此操作會完整替換目前資料，建議先備份」；「資料庫暫時無法使用，未儲存的內容仍保留於本頁」。不可用技術代碼替代友善原因；需要時提供可複製 requestId 但不顯示個資/金鑰。

## 7. 正式 React 元件與資料契約
AppShell, DesktopNav, MobileNav, Topbar, PageHeader, StatusPill, ActionButton, Field, DateTimeInput, EmptyState, InlineAlert, ConfirmDialog, AccessibleDialog, ToastRegion, MetricCard, CalendarToolbar, DayTimeline, WeekGrid, MonthGrid, YearOverview, AgendaList, EventCard, EventEditor, RecurrenceEditor, ReminderEditor, TaskList, TaskEditor, PriorityQuadrant, AssistantComposer, ProposalCard, ConflictPanel, NotificationList, ReportSummary, CategoryEditor, BackupPanel。
標準 props: Button{variant,loading,disabled,onClick,type,ariaLabel}; Field{label,id,error,required,description}; EventCard{eventOccurrence,onOpen}; CalendarToolbar{view,date,filters,onChange}; TaskList{tasks,onToggle,onEdit}; ProposalCard{draft,warnings,onEdit,onCommit,onCancel}; ConflictPanel{conflicts,alternatives,onSelect,onOverride,onCancel}; 不直接傳 model API 金鑰。頁面 query state 使用 router，form state 保留於本次編輯，domain 統計/時區/衝突由 service 取得，無直接資料庫或模型呼叫。對破壞性操作集中用 confirmation service，增加 pending、retry、回滾及重複提交保護。 
設計 Token 寫入 CSS variables/Tailwind theme，禁止在功能頁到處自訂近似顏色。正式實作可用適當的無障礙元件庫與圖示庫，版本於建立專案時驗證。原型單檔 HTML 非 React 正式程式碼，不直接作為 production 架構複製。

## 8. UI 驗收矩陣（附加，不能取代 STEP03 T01–T24）
| ID | 測試情境 | 預期 |
|---|---|---|
| U01 | 1440×900、1280×800、768×1024、390×844、360×780 | 所有頁可導覽，不發生整頁橫向溢出；底列不遮住操作 |
| U02 | 首頁新增及任務完成 | ≤2次點擊打開表單；勾選更新正確數據 |
| U03 | 日週月年切換 | 篩選與日期狀態可預期且行程不遺失 |
| U04 | 手機月份點日期 | 顯示精確日清單；超額提示可讀取完整行程 |
| U05 | 日曆拖曳、鍵盤及表單編輯 | 等價操作；修改前有確認 |
| U06 | 時間重疊／緩衝／疑重 | 可區別原因，建議可選擇且不默默移動 |
| U07 | 任務 P1–P4／子任務／期限 | 正確分類、建議理由、人工覆寫可識別 |
| U08 | AI ready/clarification/unsupported | 可編輯、提問、取消，確認前不異動 |
| U09 | API 失敗／逾時／連點／草稿過期 | 顯示真實錯誤，不執行、不重複 |
| U10 | 重複單次/整系列 | 清楚影響範圍及例外預覽 |
| U11 | 提醒延後、處理及通知權限拒絕 | App 內通知仍可用，背景送達限制可見 |
| U12 | 報告缺資料與無任務 | 正確數值／—／資料不足，非美化統計 |
| U13 | JSON 還原及錯誤檔案 | 先驗證預覽確認，拒絕時原資料不變 |
| U14 | 資料清除、刪除及 Undo | 確認、清楚結果、安全撤銷或提示失敗 |
| U15 | Tab/Shift+Tab/Esc/Enter、焦點、讀屏 | 鍵盤可完成核心操作，dialog focus trap/restore、label、live status |
| U16 | 字體放大200%、長標題、色弱 | 可讀、不裁切關鍵資訊；資訊不只靠色彩 |
| U17 | 儲存錯誤、離線、刷新 | 真實狀態，不顯示虛假成功；提示備份 |
| U18 | 手機新增、取消、軟鍵盤與捲動 | 欄位及保存/取消都能到達 |
| U19 | 所有可點擊控制 | 具備對應行為；未開發的功能不放置假按鈕 |
| U20 | 2,000行程／5,000任務與週/月切換 | 依STEP03測性能及回報實際結果 |

## 9. 給 Codex 的下一階段指令
完整閱讀 STEP03 與本規格；先檢查工作目錄、AGENTS.md、未提交變更，不覆蓋使用者內容。當程老師確認 STEP04 後，只進入 STEP05（階段A），建立 React+TS+Vite 基礎、設計 token、路由、共用元件、桌機/手機 shell、空白狀態與測試。將原型作為風格/流程參考，勿把虛構資料或 demo parser 當正式功能。依需求追蹤表標記已完成／未完成／未驗證；正式開發測試需使用虛構資料。先建立驗收測試，執行 lint、typecheck、test、build，記錄真實結果。未確認不要付費、公開部署、接 API 或導入真實個資；停止後等候下一階段指令。

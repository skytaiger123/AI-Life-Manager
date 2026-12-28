# STEP08 需求追蹤
| 需求 | V0.4.0 進度 |
|---|---|
| FR01 | 保留 V0.2.0 四視圖／CRUD；仍無分鐘比例時間格 |
| FR02 | 本機自然語言單次新增、草稿確認、選配 AI proxy（模擬測試）；文字更新/刪除、重複、AI 摘要仍待補 |
| FR03 | 待辦 CRUD、期限、子任務、狀態、搜尋篩選 |
| FR04 | P1–P4、期限急迫度、人工覆寫、穩定排序、依賴及耗時解釋 |
| FR05 | 保留原行程衝突與替代時段 |
| FR06 | 前景掃描、補列、規則多重、延後、解除、通知權限；未保證背景 |
| FR07 | 保留重複規則與單次例外 |
| FR08 | 分類與待辦整合；分類刪除重新分配 |
| FR09 | 日／週報表、當日首頁、空閒、完成率；歷史不足明示 |
| FR10 | JSON 驗證/預覽/原子還原、雙確認清除、CSV、單次 ICS；ICS 重複與例外省略 |
原 T01–T24、U01–U20 不改。新增 T06–09、T20；保留 T10、11、14、16–19 的部分核心情境；完整上線驗收仍未完成。

## STEP09 v0.5.0 增量（FR01–FR10 原有功能繼續維護）
| ID | 本版實作及驗證 |
|---|---|
| PWA01 | Manifest、圖示、standalone、正式版安裝提示/手動指引；實際 OS 安裝待實機 |
| PWA02 | 版本與內容雜湊快取，離線頁面/資產；離線重載及任務 CRUD 保存瀏覽器測試 |
| PWA03 | 新 worker 等待確認，確認後 activate/reload；測試實際快取版本切換與 IndexedDB 保留 |
| PWA04 | 原始資料檢查、可安全修復/人工項目、下載快照、確認與防過期交易、失敗回滾 |
| PWA05 | 手機安全區、字級、焦點、減少動畫、狀態、儲存許可、錯誤復原；手機 Chromium viewport 回歸 |
原始 T/U 保留；尚無背景可靠推播、雲端同步、正式 HTTPS 部署、本機以外真實裝置相容性驗收。

## STEP10 V0.6.0 增量（FR01–FR10 保持）
| ID | 本版實作 |
|---|---|
| RLS01 | 加密備份、離線還原與錯誤密語拒絕 |
| RLS02 | 本機 owner 註冊登入/登出、session、帳號隔離與節流 |
| RLS03 | 加密快照手動移轉、版本衝突/原子替換；非自動同步 |
| RLS04 | 正式預覽安全 header、舊原型 sandbox、預設停用服務 |
| RLS05 | 大量備份關聯檢查、發布工件一致性檢查 |
| RLS06 | 商業方案規劃及上線閘門；公開服務、金流、正式雲端與真機未上線 |

## STEP11 V0.7.0 增量
| ID | 實作與驗證 |
|---|---|
| PLN01 | 工作日、剩餘時段、忙碌/緩衝、期限、優先度、依賴的本機規劃 |
| PLN02 | 每日實際建議、空檔與未安排原因，選擇專注時段並交易確認 |
| PLN03 | 受限繁中自然語言查詢日期/週/逾期/未完成/標題 |
| PLN04 | 單次行程改期（重複指定 occurrence）、衝突及替代重新預覽 |
| PLN05 | 任務期限/人工優先度/完成/重新開啟，驗證子任務 |
| PLN06 | 先預覽、確認、取消/20分鐘、快照交易過期防護及回滾 |
原 FR01–FR10、歷史 T01–T24/U01–U20 與既有測試保留。進階秘書不呼叫生成式模型，不支援批次修改/刪除或全域最佳化，正式商業上線條件未變。

## STEP12 V0.8.0
| ID | 實作 |
|---|---|
| EFF01 | 週月日曆期間、目前資料計算與每日時間聯集 |
| EFF02 | 工作容量、占用、空檔、專注及規則建議 |
| EFF03 | 任務期間完成率、目前逾期、空分母 |
| EFF04 | 多日連續空檔、預覽與安全選取提交 |
| EFF05 | 數值目標及封存、每日習慣打卡與達成率 |
| EFF06 | 本機即時週月報表與 CSV、備份及設定持久化 |

## STEP13 V0.9.0
| ID | 實作 |
|---|---|
| PER01 | 六職業模式、稱呼及專注時長偏好 |
| PER02 | 角色及分類對應、週工作生活平衡去重 |
| PER03 | 依當前本機時間、行程及任務的情境建議 |
| PER04 | 六個範本及自訂儲存、預覽、衝突、安全交易 |
| PER05 | 本機跨類型關鍵字搜尋、範圍及結果導覽 |
| PER06 | 首頁區塊顯示及排序、同資料庫備份還原 |

## STEP14
| 需求 | 實作 | 驗證 |
|---|---|---|
| 全功能回歸 | 延續 STEP06–13 服務與資料庫 | 原有 suite |
| 首次使用與 UI | guideService、Guide、Dashboard、App、CSS | releaseCandidate.test、candidate |
| 效能 | route lazy、Tasks 分頁、ranked、scan、search | releaseCandidate.test、candidate、release:check |
| 安全及資料更新 | backup、BackupPanel、SW、serve-preview | releaseCandidate.test、原 vault/PWA/release |
| 安裝及發布閘 | STEP14_INSTALLATION_MANUAL、STEP14_RELEASE_GATE | 文件及工件檢查 |

## STEP15 V1.1.0
| 需求 | 實作 | 驗證 |
|---|---|---|
| 忙碌使用者首頁及簡化導覽 | Dashboard、App、navigation、styles | candidate alarms、shell、personal |
| 快速行程與待辦 | Calendar、EventEditor、Tasks、CalendarService、ProductivityService | alarms.test、candidate alarms、原 E2E |
| 多元鬧鐘與延後 | AlarmService、AlarmPanel、Notifications、AlarmBanner、alarmAudio | alarms.test、candidate alarms、原 productivity / PWA |
| 舊資料保護及離線 | 原 v2 schema、備份驗證、PWA 工件 | backup/restore unit、PWA、release |

## STEP16 V1.2.0
| 需求 | 實作 |
|---|---|
| 原生交接預覽 | nativeAlarms、NativeAlarmPanel，已啟用規則、下次日期時區、遠期/DST 防護 |
| Android | Java 助手 Gradle 原始碼、明確確認及 ACTION_SET_ALARM；APK 未建置 |
| iPhone | 官方捷徑 URL、使用者自建捷徑指引；AlarmKit 原生規格，未實作原生 App |
| 同步安全 | 手動確認，不自動停用 App 提醒；異動需手動取消/重設 |

## STEP17 V1.3.0
| 需求 | 實作 |
|---|---|
| Android APK | native/android-app，內嵌 dist，SDK35 編譯、簽章、對齊 |
| 原生權限 | 精準鬧鐘／通知授權按鈕，狀態檢查，拒絕不排程 |
| 手機背景 | AlarmManager.setAlarmClock、receiver、60秒前景音訊、重啟恢復 |
| 自動同步 | buildAndroidQueue、useAndroidSync、AlarmStore，限90天2000項 |
| 資料保護 | 私有 WebView 資產，無網路權限，系統文件選擇器備份 |
| 真機驗收 | A01–A13 清單，ADB 無實機，未完成 |

## STEP18 V1.4.0
- FR01–FR10 原功能與資料庫維持；首頁下一個行程、四個入口、實際統計及優先事項以原有 application services 實作。
- 新首頁入口到今日任務、P1 篩選、今日行事曆與通知；手機 5 個主功能入口、更多功能保留。
- 通知頁快捷定位、快速設定約 10 分鐘後的單次鬧鐘、可留空名稱、Android 原生設定三步及狀態。
- 介面新增回歸測試 tests/candidate/glanceable.spec.ts；Android mock bridge 回歸維持。實機驗收仍見 STEP17_PHONE_ACCEPTANCE.md。

## STEP19 V1.5.0
- FR01–FR10 保留。LIFE01 政府假日、LIFE02 台幣參考換算、LIFE03 個人非商用天氣、LIFE04 手動同源白名單閘道及離線快取、LIFE05 自動化＋真實來源驗收；來源及邊界見 STEP19_PUBLIC_LIFE.md。
- 不新增 DB schema；不更改行程、不使用真實私人資料，不開通外部付費 API，不公開部署。Android 原生即時外部服務與新 APK 尚未交付。

## V1.9.3 鬧鐘及行程清除
- FR01/FR05：保留單筆刪除，新增分開的全部刪除，顯示筆數，輸入確認文字，快照異動時拒絕操作。交易中清除目標類型相關提醒及例外；測試隔離、拒絕過期預覽、保留其他資料。

## V1.9.4 簡化確認
- FR05：全部刪除鬧鐘以單次明確確認代替文字確認；行事曆批次刪除維持原有要求，交易及防誤刪範圍不變。

## V1.9.5 會員註冊
- 新增無邀請碼的普通會員註冊流程，保留非空邀請碼的有效性及一次性驗證、安全稽核、限速、會員資料隔離、管理員權限。相關 SQLite Worker 測試通過。

# STEP09 V0.5.0｜PWA 與完整性
日期 2026-12-24；原始 V0.4.0 原地延伸，不做全新專案。

## PWA
- public/manifest.webmanifest、icons：獨立視窗與圖示。Chrome/Edge/Android/iOS 支援方式取決於瀏覽器；localhost 允許本機安全開發。正式手機使用需 HTTPS。沒有公開部署。
- scripts/build-pwa.mjs 於 Vite 編譯後列出 shell 與資產，以版本/內容 hash 命名 cache；scripts/sw-template.mjs 定義 install（全數成功才安裝）、activate（僅清理本 App 舊快取）、fetch（僅同來源允許的靜態路徑及 SPA navigation）。/api/、/preview/、外部請求不快取。開發模式不啟用 SW。
- PwaStatus：連線狀態/快取控制狀態、手動檢查更新、beforeinstallprompt、手動安裝提示、storage.persist()/estimate()。新 worker 等待，使用者確認儲存後才 skipWaiting；其他已開啟視窗提示重新整理、不強制 reload。首次線上成功啟動後才能離線。
- App shell cache 不存個人資料或 AI 輸入，個人資料繼續使用同來源同 profile 的 IndexedDB ai-life-manager v2。清除網站資料、瀏覽器驅逐或使用無痕可能導致資料遺失。

## 完整性與安全範圍
- application/integrity.ts：跨表唯讀一致性讀取，檢查既有 schema/部分草稿欄位、缺少關聯/母事件/提醒/系列 ID。正常備份驗證使用既有 parseBackup；並非磁碟物理修復、資料救援或全型別法證工具。
- 修復範圍：解除已不存在分類（事件、任務、預設分類）、已不存在/自我參照母任務；補缺設定；清除無規則的衍生提醒紀錄。無效格式、循環多層關聯、母事件/規則缺失、未知錯誤保留人工檢查。主行程與任務不刪除。修復事件或任務增加 revision，保留其他合法欄位。
- 預覽含原始 JSON、問題列表、筆數及資料簽章（本機記憶體中的序列化資料比對，不是密碼學或驗證所有遭破壞的資料形式）。下載原始快照並輸入修復，交易內重新讀取，比對後重新計算修復項目，任何寫入失敗整批回滾；修復後再驗證。資料變更（含其他分頁）會要求重新檢查。下載按鈕只能發起下載，使用者須確認檔案確實保存。損壞原始檔不保證正常匯入。
- 正常初始化如設定缺失依原有行為補設定，若已有分類則不重建重複預設分類。DB schema 無變化。重大 IndexedDB 開啟錯誤時不嘗試清空資料。ErrorBoundary 避免渲染例外造成全空白並提供重新載入、資料頁連結。
- 完整性檢查屬於本機邏輯驗證；大量資料效能、惡意資料、底層資料庫破壞、Windows/Safari 真機及完整安全審核仍需驗收。

## 延續限制
關閉 App 後無可靠背景排程/通知；未實作 push server、帳號、跨裝置同步。AI API 依然選配，未真實呼叫。PWA 無需 Blender。現階段不做公開部署或正式商業承諾。

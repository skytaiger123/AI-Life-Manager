# STEP14 正式產品發布前閘門 V1.0.0
本文件是本機發布候選版驗收，不是公開部署核准。STEP13 已由產品所有者批准；STEP14 待確認。

## 候選版範圍
支持本機單人事務管理；保留所有 STEP06–13 原功能，新增四步使用導引及版本／效能／資料保護強化。預設離線規則引擎，不付費，不公開，不連接外部帳號。不以分析結果宣稱實際工時、AI 語意搜尋或背景推播。

## 技術驗收規格
- npm ci、lint、typecheck、Vitest、Node proxy/vault、build、release:check。
- Playwright 開發版 E2E；正式編譯版 PWA、release、planner、efficiency、personal、candidate；桌面 1440×900 與手機模擬 390×844。
- V0.9.0 備份仍可還原（合成文件）；v2 資料庫重開保留資料；未來主版本拒絕；還原/清除時防止過期預覽覆寫變動。
- 合成負載 5,000 tasks、1,000 events、2,000 reminder rules；首次掃描建立 2,000 deliveries，再掃描無重複；匯出驗證、還原及重建。不是生產環境效能 SLA。
- 首頁 JS 原約 819.31 kB，V1.0.0 實測 674,610 bytes（gzip 210,277 bytes），減少約 17.7%；仍有 >500 kB 編譯警告，不宣稱低階手機效能達標。
- 首頁和導引桌面／手機截圖位於 docs/step14-screenshots，使用全新空資料庫，不含真實個資。
- ZIP 可解壓、包含 src、dist、測試、lockfile、手冊與 Windows .cmd，排除 node_modules、憑證與執行快取。
- 測試實際結果見 TEST_STATUS.md。

## 正式公開商業發布前，仍需由產品所有者另行核准
1. 實體 Windows 安裝、低階電腦及真實 Android/iOS；Safari、Edge、Firefox，實際 PWA 安裝與更新。
2. 正式 HTTPS 部署、錯誤監控、恢復演練、效能壓測、資料保留政策、第三方資安測試與完整無障礙驗收。
3. 法律／隱私合規、服務條款與支援流程，實際商業付費與服務成本另行評估。
4. 若有多使用者需求，需設計可信任身分隔離及服務端授權。現有 vault 僅保護其本機帳號保存之加密資料，不隔離同一瀏覽器 IndexedDB。普通資料與匯出檔未加密。
5. 外部 AI API、推播、雲端備份、同步、付費或公開部署須產品所有者事先授權。

結論：候選版可交給 Codex 本機測試及產品所有者驗收；不得據此宣稱公開商業服務已就緒。

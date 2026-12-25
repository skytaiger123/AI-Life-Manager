# 發布前驗收清單｜候選版本 v0.6.0
本機開發包，非正式商業上線版。任何外部服務須經程于洲確認。

| 閘門 | 驗收方式 | 本版判定 |
|---|---|---|
| 功能相容 | 原有 28 項 Chromium E2E + PWA 更新保留資料 | 見 TEST_STATUS.md |
| 加密與還原 | 亂數化、錯密語、竄改、關聯檢查、預覽後資料變更及 browser file roundtrip | 見 TEST_STATUS.md |
| 本機授權 | owner 來源隔離、登入登出、過期、服務重啟、節流、並行 PUT compare-and-swap | 見 TEST_STATUS.md |
| 依賴／資安 | 授權服務上的依賴掃描、金鑰與資料安全審查、真實部署滲透、威脅模型和負載驗收 | 未通過正式驗收（待做） |
| 隱私 | 個資蒐集最小化、刪除、停用/保留期限、密碼重設、政策由適當專業人士審閱 | 規劃、待審 |
| 平台 | 實體 Win10/11、Android、iOS、Safari、Firefox、Edge 逐案安裝、更新及備份還原 | 待做 |
| 雲端 | 授權 staging HTTPS、租戶隔離、持久儲存、交易式版本、備援、監控、負載與災難恢復 | 未部署 |
| 商業 | 訂價與免費/Pro/Team 方案、付款退款流程、條款、客服；取得負責人明示同意 | 規劃，未開通 |
| 發布 | 驗證正式 CDN/service-worker header、安全 Cookie、資料庫遷移演練、rollback 與服務停機計畫 | 待做 |
| 發布決策 | 負責人核准且阻斷項解除 | NO-GO，僅本機測試 |

## 雲端介面交接（規格，非已啟用服務）
現行：VaultStatus（enabled/account/metadata）, auth register/login/logout, snapshot GET/PUT(expectedRevision,encrypted). GET 不應變更狀態、PUT CAS；只從已驗證身份取得 owner。密文端到端還原前需驗證。
未來：單獨 server transport、真正 HTTPS、Secure Cookie、原子 CAS database、account deletion & export、角色 owner/editor/viewer（viewer 不能修改，editor 不能更改 workspace 所有權，owner 需明確授權）；不能用 UI 遮蔽取代服務端權限。需釐清加密金鑰分享/回收前不開 team。
跨裝置同步若採 record-level，設計 stable IDs + revision + tombstone、client outbox、server cursor、idempotent mutation、明確 conflict preview。現階段是單份加密快照手動移轉，不是上述協議。

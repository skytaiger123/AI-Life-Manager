# STEP08 技術移交
- parser.ts：有限確定性本機解析、不猜測模糊指令、Zod strict object + 日期/時間/時區/分類/提醒驗證；遠端回傳亦重新驗證，能獨立解讀者檢查日期/起始時間/類型一致。輸入 4000 字、20 筆上限。
- assistantService.ts：依既有 CalendarService/ProductivityService 交易層，預覽寫入 drafts 表（正式事件/任務/提醒不動），保存有效期、資料版本與預覽簽章，確認交易重檢；批次衝突、人工同意、有任一失敗回滾。重新預覽將上一份草稿標取消；重複確認返回已存在的 resultIds。資料庫名稱與 v2 不變。
- Assistant.tsx：顯示來源、假設、問題、可編輯欄位、預覽和取消、最近20筆、恢復待確認草稿；輸入與生成模型內容均純文字。
- server/ai-proxy.mjs：Node HTTP loopback 8787，僅接受明確來源 127.0.0.1:4173/5173，Content-Type JSON、Host 檢查；每分鐘10次、一次並行、32KB 請求上限、預設20秒上游逾時、限制模型輸出，OpenAI Responses API strict JSON Schema、store:false。金鑰僅 server env；沒有金鑰或未明確啟用不發送；不記錄原文與金鑰。不提供跨網路安全保證，公開前必須有登入授權、配額及安全審查。選配模型由使用者配置；API 真實呼叫未驗證。
- CORS 為本機防護，不是身分驗證；API 啟用才可能產生費用。AI 回覆仍可能理解錯誤，須人工核對。無自動模型工具或資料庫存取權。
- 未做：自然語言更新刪除/重複及複雜跨日文字範圍、多語系完整理解、AI 摘要（原 T23）、Undo（原 T24）、實地 Windows/手機及跨瀏覽器完整測試、PWA、雲端同步、正式商業安全審查。現有行事曆/任務 CRUD 仍可使用。
- 既有 JSON 還原策略：不恢復臨時/舊 AI 草稿，不自動執行已確認草稿；完整清除會清掉 drafts。

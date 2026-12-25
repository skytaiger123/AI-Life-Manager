import {downloadFile} from '../../application/downloadFile'
import {useState} from 'react'
import {Card} from '../../components/Ui'
import {integrityService,type RepairPlan} from '../../application/integrity'
export function IntegrityPanel(){
 const [plan,setPlan]=useState<RepairPlan|null>(null),[saved,setSaved]=useState(false),[word,setWord]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
 async function scan(){setBusy(true);setSaved(false);setWord('');setPlan(null);setMessage('');try{setPlan(await integrityService.preview())}catch{setMessage('無法讀取資料庫，請勿清除網站資料。請嘗試原有備份或交由開發者檢查。')}finally{setBusy(false)}}
 async function download(){if(!plan)return;setBusy(true);setSaved(false);try{await downloadFile('life-manager-before-repair.json',plan.rawBackup,'application/json');setSaved(true)}catch(e){setMessage(String(e))}finally{setBusy(false)}}
 async function repair(){if(!plan||!saved)return;setBusy(true);try{const next=await integrityService.repair(plan,word);setPlan(next);setMessage('交易已完成；剩餘 '+next.issues.length+' 項問題。');}catch(e){setMessage(String(e));setPlan(null)}finally{setSaved(false);setWord('');setBusy(false)}}
 return <Card title="資料庫完整性檢查與修復" className="integrity-panel"><p>檢查資料格式與參照關係，不會重設資料庫。只修復可明確判斷的無效關聯，保留原始行程與任務。</p><button className="primary" disabled={busy} onClick={()=>void scan()}>執行完整性檢查</button>
 {plan&&<div className="preview-box"><strong>{plan.issues.length?('發現 '+plan.issues.length+' 項問題'):'未發現已知完整性問題'}</strong><p>行程 {plan.counts.events} · 任務 {plan.counts.tasks} · 可修復 {plan.actions.length} 項</p>{plan.issues.length>0&&<ul className="integrity-list">{plan.issues.map((i,n)=><li key={n}>{i.table} / {i.id}：{i.message}（{i.repairable?'可修復':'人工檢查'}）</li>)}</ul>}
 <button onClick={download} disabled={busy}>下載檢查時的原始資料</button><p className="muted">原始資料可能含損壞欄位，未必可直接匯入；請妥善保管，並確認已下載完成。</p>
 {plan.actions.length>0&&<><label className="field">確認已下載後，輸入「修復」<input value={word} onChange={e=>setWord(e.target.value)} disabled={!saved||busy}/></label><button className="primary" disabled={!saved||word!=='修復'||busy} onClick={()=>void repair()}>確認安全修復</button></>}</div>}{message&&<p aria-live="polite" className="warning">{message}</p>}</Card>
}

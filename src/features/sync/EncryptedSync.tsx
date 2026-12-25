import {useState,useRef} from 'react'
import {Card,PageHeader,StageNotice} from '../../components/Ui'
import {backupService,parseBackup} from '../../application/backup'
import {encryptBackup,decryptBackup} from '../../application/secureBackup'
import {memberScope} from '../../infrastructure/db/database'
type Snapshot={revision:number;encrypted:string|null;updated_at:number|null}
const limit=512*1024
async function active(){const r=await fetch('/api/access/session',{cache:'no-store'});if(!r.ok||(await r.json()).scope!==memberScope)throw Error('會員已登出或變更，請重新登入')}
async function request(method='GET',body?:unknown){await active();const r=await fetch('/api/member/snapshot',{method,cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});const data=await r.json().catch(()=>({error:'同步服務暫時無法使用'}));if(!r.ok)throw Error(data.error||'同步失敗');return data as Snapshot}
export function EncryptedSync(){
 const [snap,setSnap]=useState<Snapshot|null>(null),[pass,setPass]=useState(''),[repeat,setRepeat]=useState(''),[status,setStatus]=useState(''),[pending,setPending]=useState(false),[uploadConfirm,setUploadConfirm]=useState(false),[restoreWord,setRestoreWord]=useState(''),[preview,setPreview]=useState<{raw:string;signature:string;events:number;tasks:number}|null>(null)
 const locked=useRef(false)
 const act=async(fn:()=>Promise<void>)=>{if(locked.current)return;locked.current=true;setPending(true);setStatus('');try{await fn()}catch(e){setStatus(e instanceof Error?e.message:'同步失敗')}finally{setPending(false);locked.current=false}}
 const clear=()=>{setPass('');setRepeat('');setRestoreWord('');setUploadConfirm(false)}
 const independent=document.querySelector('meta[name="alm-member-mode"]')?.getAttribute('content')==='independent'
 if(!independent)return <><PageHeader title="加密同步" description="會員加密快照"/><StageNotice>獨立會員同步尚未開啟。既有本機加密備份仍可使用。</StageNotice></>
 return <><PageHeader title="加密跨裝置同步" description="在手機與電腦登入同一個會員，再手動同步。"/><StageNotice>資料先在裝置內以 AES-256-GCM 加密；伺服器只保存密文。同步密語與登入密碼不同。忘記同步密語無法復原。每份雲端快照上限 512 KB；較大資料請使用原有本機備份。</StageNotice>
 <div className="stack"><Card title="雲端版本"><button disabled={pending} onClick={()=>void act(async()=>{setSnap(await request());setPreview(null);clear();setStatus('已讀取雲端版本，尚未變更資料')})}>檢查同步狀態</button>{snap&&<p>版本 {snap.revision} · {snap.updated_at?new Date(snap.updated_at).toLocaleString('zh-TW'):'尚無快照'}</p>}</Card>
 <Card title="加密密語"><label className="field">同步密語（12–128 字元）<input type="password" autoComplete="new-password" value={pass} maxLength={128} onChange={e=>setPass(e.target.value)} disabled={pending}/></label><label className="field">再次輸入密語（上傳時需要）<input type="password" autoComplete="new-password" value={repeat} maxLength={128} onChange={e=>setRepeat(e.target.value)} disabled={pending}/></label><p className="muted">密語僅留在本頁記憶體，操作後清除。登入密碼重設不會更改同步密語。</p></Card>
 <Card title="將此裝置上傳"><p>上傳會以目前資料取代雲端快照，不自動合併。若有其他裝置更新，會阻止覆蓋。</p><label className="check"><input type="checkbox" checked={uploadConfirm} onChange={e=>setUploadConfirm(e.target.checked)} disabled={pending}/>我已備份並確認取代雲端版本</label><button className="primary" disabled={pending||!snap||!uploadConfirm||pass.length<12||pass!==repeat} onClick={()=>void act(async()=>{try{if(!snap)return;const encrypted=await encryptBackup(await backupService.export(),pass);if(new TextEncoder().encode(encrypted).length>limit)throw Error('密文大於 512 KB，請改用本機加密備份');const result=await request('POST',{revision:snap.revision,encrypted});setSnap({...result,encrypted});setPreview(null);setStatus('已成功上傳加密版本 '+result.revision)}finally{clear()}})}>加密並上傳</button></Card>
 <Card title="將雲端版本還原到此裝置"><p>請先檢查雲端版本並輸入相同密語。還原前必須先備份本機資料。</p><button disabled={pending||!snap?.encrypted||pass.length<12} onClick={()=>void act(async()=>{try{if(!snap?.encrypted)return;const raw=await decryptBackup(snap.encrypted,pass),parsed=parseBackup(raw);setPreview({raw,signature:await backupService.signature(),events:parsed.records.events.length,tasks:parsed.records.tasks.length});setStatus('解密及驗證完成，尚未變更本機資料')}finally{clear()}})}>解密並預覽</button>
 {preview&&<><p>預覽：行程 {preview.events} 筆、任務 {preview.tasks} 筆。</p><p className="warning">還原將取代此會員目前裝置資料，請先在資料與備份頁另存。</p><label className="field">輸入「還原」確認<input value={restoreWord} onChange={e=>setRestoreWord(e.target.value)} disabled={pending}/></label><button className="danger-btn" disabled={pending||restoreWord!=='還原'} onClick={()=>void act(async()=>{await active();await backupService.restore(preview.raw,restoreWord,preview.signature);setPreview(null);clear();setStatus('已還原雲端版本到此裝置')})}>確認還原</button><button disabled={pending} onClick={()=>{setPreview(null);clear()}}>取消</button></>}</Card>
 {status&&<p role="status" className="panel">{status}</p>}</div></>
}

import {downloadFile} from '../../application/downloadFile'
import {useState} from 'react'
import {Card,PageHeader,StageNotice,ActionLink} from '../../components/Ui'
import {backupService,parseBackup} from '../../application/backup'
import {encryptBackup,decryptBackup,MAX_ENCRYPTED_BYTES} from '../../application/secureBackup'
import {vaultRequest,type VaultStatus,type VaultMetadata} from '../../application/vaultClient'

export function Security(){
 const [pass,setPass]=useState(''),[repeat,setRepeat]=useState(''),[file,setFile]=useState(''),[raw,setRaw]=useState(''),[preview,setPreview]=useState<ReturnType<typeof parseBackup>|null>(null),[ack,setAck]=useState(false),[word,setWord]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false)
 const [status,setStatus]=useState<VaultStatus|null>(null),[username,setUsername]=useState(''),[password,setPassword]=useState(''),[uploadWord,setUploadWord]=useState(''),[source,setSource]=useState(''),[signature,setSignature]=useState('')
 function clearPreview(){setRaw('');setPreview(null);setAck(false);setWord('');setSource('');setSignature('')}
 function clearPasswords(){setPass('');setRepeat('');setPassword('')}
 async function act(fn:()=>Promise<void>){setBusy(true);setMessage('');try{await fn()}catch(e){setMessage(e instanceof Error?e.message:'操作失敗')}finally{setBusy(false)}}
 async function encrypted(){if(pass!==repeat)throw Error('請確認兩次加密密語完全一致');return encryptBackup(await backupService.export(),pass)}
 async function openEncrypted(text:string,from:string){clearPreview();const decrypted=await decryptBackup(text,pass);const parsed=parseBackup(decrypted);setSignature(await backupService.signature());setRaw(decrypted);setPreview(parsed);setSource(from);setMessage('解密與驗證通過；尚未變更本機資料')}
 const account=status?.account,meta=status?.metadata
 return <><PageHeader title="安全與發布準備" description="加密備份、本機帳號及版本管理"/>
 <StageNotice>預設本機模式，不需要帳號、不收費、不自動上傳。此頁的本機帳號只管理加密備份；不會鎖定或隔離目前瀏覽器內的行事曆。多人請使用不同瀏覽器設定檔。</StageNotice>
 <div className="stack"><Card title="加密備份密語"><p>使用 AES-256-GCM 保護匯出的資料；本 App 不會將密語寫入持久儲存或帳號；請勿將密語與備份放在一起。遺失密語無法解密。請使用與登入密碼不同的長密語。</p>
 <label className="field">備份加密密語（12–128 字元）<input type="password" autoComplete="new-password" maxLength={128} value={pass} onChange={e=>setPass(e.target.value)} disabled={busy}/></label>
 <label className="field">再次輸入備份加密密語（匯出或上傳時需要）<input type="password" autoComplete="new-password" maxLength={128} value={repeat} onChange={e=>setRepeat(e.target.value)} disabled={busy}/></label>
 <button className="primary" disabled={busy||pass.length<12||pass!==repeat} onClick={()=>void act(async()=>{try{await downloadFile('life-manager-encrypted.alm',await encrypted(),'application/json');setMessage('已產生加密備份下載；請確認檔案已保存')}finally{clearPasswords()}})}>下載加密備份</button>
 <label className="field">選擇加密備份檔案<input type="file" accept=".alm,application/json" disabled={busy} onChange={e=>{const f=e.target.files?.[0];setFile('');clearPreview();if(f)void act(async()=>{if(f.size>MAX_ENCRYPTED_BYTES)throw Error('加密檔案超過 30 MB');setFile(await f.text());setMessage('已讀取加密檔案，請輸入密語後預覽')})}}/></label>
 <button disabled={busy||!file||pass.length<12} onClick={()=>void act(async()=>{try{await openEncrypted(file,'加密檔案')}finally{clearPasswords()}})}>解密並預覽檔案</button>
 </Card>
 {import.meta.env.VITE_ALM_HOSTED!=='true'&&<Card title="本機帳號與加密備份版本">
 <p>本機備份服務需要手動執行 START-VAULT-WINDOWS.cmd，僅在 127.0.0.1 運作。開啟服務不會連接任何雲端。帳號採個人擁有者權限，共用瀏覽器內的原有 IndexedDB 不受帳號隔離。</p>
 <button disabled={busy} onClick={()=>void act(async()=>{clearPreview();setUploadWord('');setStatus(await vaultRequest<VaultStatus>('status'));setMessage('已讀取本機服務狀態')})}>檢查本機備份服務</button>
 {status&&!status.enabled&&<p className="warning">本機備份服務未啟用；檔案加密功能仍可使用。</p>}
 {status?.enabled&&!account&&<div className="stack"><p>建立或登入本機帳號（不是雲端帳號）。登入密碼需 12–128 字元。</p><label className="field">本機帳號（英數、底線、連字號，3–40 字元）<input autoComplete="username" maxLength={40} value={username} onChange={e=>setUsername(e.target.value)} disabled={busy}/></label><label className="field">本機帳號密碼<input type="password" autoComplete="current-password" maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label><div className="row">{(['login','register'] as const).map(action=><button key={action} className={action==='login'?'primary':''} disabled={busy||!/^[a-zA-Z0-9_-]{3,40}$/.test(username)||password.length<12} onClick={()=>void act(async()=>{try{clearPreview();setStatus(await vaultRequest<VaultStatus>(action,'POST',{username,password}));setMessage('本機備份帳號已登入')}finally{clearPasswords()}})}>{action==='login'?'登入本機帳號':'建立本機帳號'}</button>)}</div></div>}
 {account&&meta&&<div className="stack">
 <div className="row"><strong>{account.username} · 個人擁有者</strong><button disabled={busy} onClick={()=>void act(async()=>{await vaultRequest('logout','POST',{});setStatus({enabled:true,account:null,metadata:null});clearPreview();clearPasswords();setUploadWord('');setMessage('已登出；原本的本機行事曆仍保留')})}>登出本機帳號</button></div>
 <p>伺服器備份版本：{meta.revision} {meta.updatedAt&&'・'+new Date(meta.updatedAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}</p>
 <p className="warning">上傳會以目前瀏覽器資料製作新的加密快照，取代帳號上一次伺服器快照；版本不符時拒絕覆寫。不會自動合併，也不保留多版歷史。請先另存備份。</p>
 <label className="field">輸入「上傳」確認取代伺服器快照<input value={uploadWord} onChange={e=>setUploadWord(e.target.value)} disabled={busy}/></label>
 <button className="primary" disabled={busy||uploadWord!=='上傳'||pass.length<12||pass!==repeat} onClick={()=>void act(async()=>{try{const next=await vaultRequest<VaultMetadata>('snapshot','PUT',{expectedRevision:meta.revision,encrypted:await encrypted()});setStatus({...status,metadata:next});setMessage('加密快照已儲存，版本 '+next.revision)}finally{clearPasswords();setUploadWord('')}})}>上傳加密快照</button>
 <button disabled={busy||!meta.revision||pass.length<12} onClick={()=>void act(async()=>{try{const snap=await vaultRequest<VaultMetadata&{encrypted:string}>('snapshot');await openEncrypted(snap.encrypted,'本機伺服器版本 '+snap.revision);setStatus({...status,metadata:{revision:snap.revision,updatedAt:snap.updatedAt}})}finally{clearPasswords()}})}>下載並解密預覽伺服器快照</button></div>}
 </Card>}
 {preview&&<Card title="加密備份還原預覽"><p>{source} · 行程 {preview.records.events.length} 項 · 任務 {preview.records.tasks.length} 項 · 提醒 {preview.records.reminderRules.length} 項</p><p className="warning">還原會取代目前瀏覽器的資料。未處理提醒重新計算，草稿不恢復。請先將現有資料下載備份。</p><label className="check"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)} disabled={busy}/>我已另外保存現有資料，了解還原會取代本機資料</label><label className="field">輸入「還原」確認<input value={word} onChange={e=>setWord(e.target.value)} disabled={busy}/></label><div className="row"><button className="danger-btn" disabled={busy||!ack||word!=='還原'} onClick={()=>void act(async()=>{await backupService.restore(raw,word,signature);clearPreview();setMessage('資料已還原')})}>確認還原加密備份</button><button disabled={busy} onClick={clearPreview}>取消預覽</button></div></Card>}
 <Card title="隱私與服務狀態"><ul className="integrity-list"><li>行事曆、任務與提醒保留於目前瀏覽器；原始 IndexedDB 和普通 JSON 並未加密。</li><li>只有您主動操作加密快照才會送至本機服務。無第三方同步、追蹤分析或付款。</li><li>選配 AI API 仍預設停用；若您日後啟用，需明確同意送出特定文字。</li><li>本機版全部核心功能可免費使用。專業版、團隊權限與雲端同步尚未開通，不提供購買按鈕。</li></ul><ActionLink to="/settings/data">原有資料管理及備份</ActionLink></Card></div>
 {message&&<p role="status" className="warning">{message}</p>}<ActionLink to="/settings">返回個人設定</ActionLink></>
}

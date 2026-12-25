import {backupService,parseBackup} from './backup'
import {decryptBackup,encryptBackup} from './secureBackup'
import {memberScope} from '../infrastructure/db/database'

export type CloudSnapshot={revision:number;encrypted:string|null;updated_at:number|null}
export async function memberRequest<T=CloudSnapshot>(path='/api/member/snapshot',method='GET',body?:unknown):Promise<T>{
 const check=await fetch('/api/access/session',{cache:'no-store',signal:AbortSignal.timeout(8000)})
 if(!check.ok||(await check.json()).scope!==memberScope)throw Error('會員登入已失效或變更')
 const r=await fetch(path,{method,cache:'no-store',signal:AbortSignal.timeout(20000),headers:{'X-ALM-Member-Scope':memberScope,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined})
 const data=await r.json().catch(()=>({error:'同步服務暫時無法使用'}))
 if(!r.ok)throw Error(data.error||'同步失敗')
 return data as T
}
// Ignore timestamp and transient drafts/delivery scan records; restore already
// drops drafts and non-dismissed delivery records. Never ignore calendar/tasks.
export function syncFingerprint(raw:string){
 const r=parseBackup(raw).records
 return JSON.stringify({...r,reminderDeliveries:r.reminderDeliveries.filter(x=>x.status==='dismissed'),assistantDrafts:[]})
}
export type SyncDirection='none'|'upload'|'download'|'conflict'
export function syncDirection(base:string,local:string,revision:number,remote:number):SyncDirection{
 const l=local!==base,r=revision!==remote
 return l&&r?'conflict':l?'upload':r?'download':'none'
}
type State={running:boolean;message:string}
let state:State={running:false,message:'尚未啟用本次自動同步'},generation=0,timer:ReturnType<typeof setInterval>|undefined,busy=false
let secret='',baseline='',revision=0
const listeners=new Set<()=>void>()
function publish(running:boolean,message:string){state={running,message};for(const fn of listeners)fn()}
export const syncState=()=>state
export function subscribeSync(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn)}}
export function stopAutoSync(message='已停止自動同步，密語已清除'){generation++;secret='';baseline='';clearInterval(timer);timer=undefined;publish(false,message)}
export async function startAutoSync(pass:string){
 if(busy||state.running)throw Error('請先停止或等待目前同步完成')
 if(pass.length<12||pass.length>128)throw Error('請輸入 12–128 字元同步密語')
 busy=true;const g=++generation
 try{
  const snap=await memberRequest(),raw=await backupService.export(),local=syncFingerprint(raw)
  if(!snap.encrypted)throw Error('請先手動上傳第一份加密快照')
  const cloud=syncFingerprint(await decryptBackup(snap.encrypted,pass))
  if(cloud!==local)throw Error('兩端資料不同。請先手動備份、上傳或還原，確認一致再啟用')
  if(g!==generation)return
  secret=pass;baseline=local;revision=snap.revision
  publish(true,'自動同步已啟用，每 15 秒檢查（網頁開啟時）')
  timer=setInterval(()=>void tick(),15000)
 }finally{busy=false}
}
async function tick(){
 if(busy||!state.running||document.visibilityState==='hidden')return
 busy=true;const g=generation,p=secret
 try{
  const snap=await memberRequest(),raw=await backupService.export(),local=syncFingerprint(raw)
  if(g!==generation)return
  const direction=syncDirection(baseline,local,revision,snap.revision)
  if(direction==='none')return
  if(direction==='conflict')throw Error('手機與電腦皆有修改，已停止自動同步。請先備份，再手動處理差異')
  if(direction==='upload'){
   const encrypted=await encryptBackup(raw,p)
   if(new TextEncoder().encode(encrypted).length>512*1024)throw Error('快照超過 512 KB，請使用本機備份')
   if(g!==generation)return
   const updated=await memberRequest('/api/member/snapshot','POST',{revision,encrypted})
   if(g!==generation)return
   revision=updated.revision;baseline=local
  }else{
   if(!snap.encrypted)throw Error('雲端資料不存在，已停止')
   const pending=JSON.parse(raw).records as {assistantDrafts:{expiresAt?:string}[];reminderDeliveries:{status:string}[]}
   if(pending.assistantDrafts.some(d=>!d.expiresAt||Date.parse(d.expiresAt)>Date.now())||pending.reminderDeliveries.some(d=>d.status==='snoozed'))throw Error('本機尚有助理草稿或已延後提醒，請先處理再手動同步')
   const next=await decryptBackup(snap.encrypted,p)
   // Obtain complete signature, ensure the local business data is unchanged
   // since the initial check, and use transaction-level stale-write guard.
   const sig=await backupService.signature()
   const current=syncFingerprint(await backupService.export())
   if(current!==local)throw Error('同步過程本機已修改，已停止')
   if(g!==generation)return
   await backupService.restore(next,'還原',sig)
   if(g!==generation)return
   baseline=syncFingerprint(next);revision=snap.revision
  }
  publish(true,'已自動同步，雲端版本 '+revision+' · '+new Date().toLocaleTimeString('zh-TW'))
 }catch(e){if(g===generation)stopAutoSync(e instanceof Error?e.message:'同步失敗，已停止')}finally{busy=false}
}
// Never retain passphrase in localStorage, IndexedDB, sessionStorage or URL.
if(typeof window!=='undefined')window.addEventListener('pagehide',()=>stopAutoSync())

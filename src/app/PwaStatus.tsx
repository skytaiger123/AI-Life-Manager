import {useEffect,useState,useRef} from 'react'
interface InstallPrompt extends Event {prompt():Promise<void>;userChoice:Promise<{outcome:string}>}
export function PwaStatus(){
 const [online,setOnline]=useState(navigator.onLine),[ready,setReady]=useState(false),[waiting,setWaiting]=useState<ServiceWorker|null>(null),[prompt,setPrompt]=useState<InstallPrompt|null>(null),[installed,setInstalled]=useState(()=>matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone)),[message,setMessage]=useState(''),[confirmed,setConfirmed]=useState(false),[storage,setStorage]=useState('')
 const registration=useRef<ServiceWorkerRegistration|null>(null),requested=useRef(false),hadController=useRef(Boolean(navigator.serviceWorker?.controller))
 useEffect(()=>{
  const network=()=>setOnline(navigator.onLine)
  const offer=(e:Event)=>{e.preventDefault();setPrompt(e as InstallPrompt)}
  const done=()=>{setInstalled(true);setPrompt(null)}
  const controller=()=>{setReady(Boolean(navigator.serviceWorker.controller));setWaiting(null);if(requested.current)location.reload();else if(hadController.current)setMessage('新版已在其他視窗啟用。請儲存未完成表單後重新整理。');hadController.current=true}
  let alive=true;const cleanups:(()=>void)[]=[]
  window.addEventListener('online',network);window.addEventListener('offline',network);window.addEventListener('beforeinstallprompt',offer);window.addEventListener('appinstalled',done)
  if(import.meta.env.PROD&&'serviceWorker'in navigator){
   navigator.serviceWorker.addEventListener('controllerchange',controller)
   navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
    if(!alive)return
    registration.current=reg;setReady(Boolean(navigator.serviceWorker.controller));setWaiting(reg.waiting)
    const track=()=>{const worker=reg.installing;if(!worker)return;const state=()=>{if(alive&&worker.state==='installed')setWaiting(reg.waiting??(navigator.serviceWorker.controller?worker:null));if(alive&&worker.state==='redundant')setMessage('離線快取或更新未完成，請連線後重試。')};worker.addEventListener('statechange',state);cleanups.push(()=>worker.removeEventListener('statechange',state))}
    reg.addEventListener('updatefound',track);cleanups.push(()=>reg.removeEventListener('updatefound',track));track()
   }).catch(()=>{if(alive)setMessage('離線功能未啟用，請確認安全連線及瀏覽器設定。')})
  }
  return()=>{alive=false;cleanups.forEach(f=>f());window.removeEventListener('online',network);window.removeEventListener('offline',network);window.removeEventListener('beforeinstallprompt',offer);window.removeEventListener('appinstalled',done);navigator.serviceWorker?.removeEventListener('controllerchange',controller)}
 },[])
 async function check(){try{if(!registration.current)throw Error();await registration.current.update();setWaiting(registration.current.waiting);setMessage('已要求檢查更新，若下載完成將顯示更新提示。')}catch{setMessage('無法檢查更新，請確認網路或使用正式預覽版。')}}
 async function keep(){try{const kept=await navigator.storage.persist();const info=await navigator.storage.estimate();setStorage((kept?'已取得持久儲存許可':'瀏覽器未授予持久儲存')+'；目前約 '+Math.round((info.usage??0)/1024)+' KB。仍須定期備份。')}catch{setStorage('瀏覽器不支援或拒絕此功能，請定期備份。')}}
 return <section className="pwa-status" aria-label="App 安裝及離線狀態"><div className="row pwa-heading"><span className={'connection-dot '+(online?'connected':'')}/><strong>{online?'已連線':'離線模式'}</strong><span className="muted">{ready?'離線啟動已就緒':import.meta.env.DEV?'開發模式（未啟用離線快取）':'準備離線啟動中'} · V1.6.0</span>{waiting&&<span className="tag">可更新</span>}</div>
 <details open={waiting?true:undefined}><summary>安裝 App、更新與儲存</summary><p>{installed?'已使用 App 視窗。':'Chrome／Edge：使用網址列安裝圖示或瀏覽器選單；iPhone／iPad：Safari 分享 → 加入主畫面。'}</p><p className="muted">手機需使用 HTTPS 網址；本機 preview 僅限本裝置。首次需連線完成快取。離線仍可使用本機秘書，AI API 須連線。</p><div className="row">{prompt&&!installed&&<button className="primary" onClick={async()=>{try{await prompt.prompt();const choice=await prompt.userChoice;setMessage(choice.outcome==='accepted'?'已接受安裝要求':'已取消安裝');}catch{setMessage('安裝提示無法顯示，請使用瀏覽器選單。')}finally{setPrompt(null)}}}>安裝 App</button>}<button onClick={()=>void check()} disabled={!online||!ready}>檢查 App 更新</button><button onClick={()=>void keep()}>要求持久儲存</button></div>{storage&&<p>{storage}</p>}
 {waiting&&<div className="warning"><p>新版本已下載。更新會重新載入本頁；請先儲存表單，並確認其他 App 視窗已儲存。</p><label className="check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>我已儲存未完成內容</label><button className="primary" disabled={!confirmed} onClick={()=>{requested.current=true;waiting.postMessage({type:'SKIP_WAITING'});setMessage('正在啟用新版…')}}>更新並重新啟動</button></div>}
 </details>{message&&<p aria-live="polite">{message}</p>}</section>
}

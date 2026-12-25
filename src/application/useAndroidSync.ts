import {useEffect,useState,useRef} from 'react'
import {androidBridge,androidStatus,buildAndroidQueue,type AndroidStatus} from './androidAlarms'
import {productivity,type WorkSnapshot} from './productivity'
export function useAndroidSync(){
 const [status,setStatus]=useState<AndroidStatus|null>(()=>androidStatus()),[error,setError]=useState('')
 const snapshot=useRef<WorkSnapshot|null>(null),last=useRef('')
 useEffect(()=>{
  const b=androidBridge();if(!b)return
  let live=true,sub:{unsubscribe:()=>void}|undefined
  function sync(force=false){
   if(!live)return
   const current=androidStatus();setStatus(current)
   if(!current?.enabled||!snapshot.current)return
   try{
    const queue=buildAndroidQueue(snapshot.current),fingerprint=JSON.stringify([queue.entries,queue.omitted])
    if(force||last.current!==fingerprint||current.error||current.until<Date.now()+89*86400000){
     const next=JSON.parse(b!.replace(JSON.stringify(queue))) as AndroidStatus
     setStatus(next);setError(next.error||'');if(!next.error)last.current=fingerprint
    }
   }catch{setError('原生提醒同步失敗；舊排程可能仍存在。請重試或關閉原生鬧鐘。')}
  }
  void productivity.initialize().then(()=>{if(live)sub=productivity.subscribe(s=>{snapshot.current=s;sync()},()=>setError('資料庫讀取失敗；原生排程未更新'))}).catch(()=>setError('資料庫無法初始化'))
  const refresh=()=>sync(true),timer=window.setInterval(()=>sync(),30000)
  window.addEventListener('alm-android-resume',refresh);window.addEventListener('alm-android-change',refresh)
  document.addEventListener('visibilitychange',refresh)
  return()=>{live=false;sub?.unsubscribe();clearInterval(timer);window.removeEventListener('alm-android-resume',refresh);window.removeEventListener('alm-android-change',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[])
 return {status,error}
}

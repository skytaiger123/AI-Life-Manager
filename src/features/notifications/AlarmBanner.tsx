import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {useProductivity} from '../../application/useProductivity'
import {androidReady} from '../../application/androidAlarms'
import {enableAlarmAudio,ringAlarm,useAlarmAudio} from '../../application/alarmAudio'
export function AlarmBanner(){
 const {snapshot}=useProductivity(),seen=useRef(new Set<string>()),status=useAlarmAudio(),[error,setError]=useState('')
 const due=snapshot?.deliveries.filter(x=>x.status==='delivered')??[],native=androidReady()
 const hasRules=Boolean(snapshot?.rules.some(r=>r.enabled))
 useEffect(()=>{
  if(!snapshot)return
  const ids=new Set(snapshot.deliveries.filter(x=>x.status==='delivered').map(x=>x.id))
  seen.current=new Set([...seen.current].filter(id=>ids.has(id)))
  if([...ids].some(id=>!seen.current.has(id))&&(native||ringAlarm()))seen.current=ids
 },[snapshot,status,native])
 if(!due.length&&(!hasRules||status==='ready'||native))return null
 return <div className="alarm-banner" role="status">
  <div><strong>{due.length?'⏰ '+due.length+' 項到期提醒':'鬧鐘聲音尚未啟用'}</strong>{!native&&status!=='ready'&&<small style={{display:'block'}}>{status==='muted'?'目前靜音':'瀏覽器需要點擊才允許響鈴'}{error?' · '+error:''}</small>}</div>
  <div className="row">{!native&&status!=='ready'&&<button className="primary" onClick={()=>{setError('');void enableAlarmAudio().catch(e=>setError(String(e)))}}>開啟鬧鐘聲音</button>}{due.length>0&&<Link to="/notices">查看到期提醒</Link>}</div>
 </div>
}

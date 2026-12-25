import {useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {useProductivity} from '../../application/useProductivity'
import {androidReady} from '../../application/androidAlarms'
import {ringAlarm} from '../../application/alarmAudio'
export function AlarmBanner(){
 const {snapshot}=useProductivity(),seen=useRef(new Set<string>())
 const due=snapshot?.deliveries.filter(x=>x.status==='delivered')??[]
 useEffect(()=>{if(!snapshot)return;const ids=new Set(snapshot.deliveries.filter(x=>x.status==='delivered').map(x=>x.id));if(!androidReady()&&[...ids].some(id=>!seen.current.has(id)))ringAlarm();seen.current=ids},[snapshot])
 return due.length?<div className="alarm-banner"><strong>⏰ {due.length} 項到期提醒</strong><Link to="/notices">查看到期提醒</Link></div>:null
}

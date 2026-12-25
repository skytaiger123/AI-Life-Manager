import {useState} from 'react'
import {AlarmClock, Volume2} from 'lucide-react'
import {Card} from '../../components/Ui'
import {alarms,isAlarm,type AlarmInput} from '../../application/alarms'
import {calendarService} from '../../application/calendarService'
import {productivity,type WorkSnapshot} from '../../application/productivity'
import {audioReady,enableAlarmAudio,muteAlarmAudio,ringAlarm,type AlarmTone} from '../../application/alarmAudio'
import {androidBridge} from '../../application/androidAlarms'
import {toLocal} from '../../domain/calendar/engine'
const labels={once:'單次指定時間',daily:'每天',weekdays:'每週一至五',weekly:'每週同一天',timer:'倒數計時'} as const
export function AlarmPanel({s}:{s:WorkSnapshot|null}){
 const [title,setTitle]=useState(''),[kind,setKind]=useState<AlarmInput['kind']>('once'),[local,setLocal]=useState(''),[minutes,setMinutes]=useState(25),[tone,setTone]=useState<AlarmTone>('standard'),[sound,setSound]=useState(audioReady()),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[remove,setRemove]=useState('')
 const zone=s?.settings.timeZone??'Asia/Taipei',defaultLocal=toLocal(new Date(Date.now()+600000).toISOString(),zone),chosenTime=local||defaultLocal,rows=s?.events.filter(isAlarm)??[]
 async function act(fn:()=>Promise<unknown>,msg:string){setBusy(true);try{await fn();setMessage(msg)}catch(e){setMessage(String(e))}finally{setBusy(false)}}
 return <Card title="快速設定鬧鐘" className="alarm-panel">
 <form className="stack" onSubmit={e=>{e.preventDefault();void act(async()=>{await alarms.create({title:title.trim()||'提醒',zone,kind,local:chosenTime,minutes});setTitle('');setLocal('');await productivity.scan()},'鬧鐘已新增')}}>
 <label className="field">鬧鐘名稱<input maxLength={200} placeholder="例如：開會（可留空）" value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <div className="form-grid"><label className="field">鬧鐘類型<select value={kind} onChange={e=>setKind(e.target.value as AlarmInput['kind'])}>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 {kind==='timer'?<label className="field">倒數分鐘<input type="number" min={1} max={1440} required value={minutes} onChange={e=>setMinutes(+e.target.value)}/></label>:<label className="field">響鈴時間<input type="datetime-local" required value={chosenTime} onChange={e=>setLocal(e.target.value)}/></label>}</div>
 {kind==='timer'&&<div className="row">{[5,10,15,25,50,60].map(n=><button type="button" key={n} onClick={()=>setMinutes(n)} aria-pressed={minutes===n}>{n} 分鐘</button>)}</div>}
 <button className="primary" disabled={busy||!s}><AlarmClock size={19}/>新增鬧鐘</button>
 </form>
 <details className="alarm-sound" open={!androidBridge()||undefined}><summary>App 內響鈴音效</summary><label className="field">響鈴音效<select value={tone} onChange={e=>setTone(e.target.value as AlarmTone)}><option value="soft">柔和雙聲</option><option value="standard">標準三聲</option><option value="urgent">重要急促聲</option></select></label><div className="row"><button onClick={()=>void act(async()=>{await enableAlarmAudio(tone);setSound(true);ringAlarm()},'本次使用已開啟音效，已試播') }><Volume2 size={17}/>{sound?'套用並試聽':'啟用並試聽音效'}</button>{sound&&<button onClick={()=>void act(async()=>{await muteAlarmAudio();setSound(false)},'音效已關閉')}>靜音</button>}</div><small>音效須由您點擊啟用；重新開啟 App 後可能需再次啟用。App 關閉、瀏覽器休眠或手機鎖屏不保證響鈴。</small></details>
 <h3>我的鬧鐘</h3>{!rows.length&&<p className="muted">還沒有鬧鐘。</p>}
 {rows.map(e=>{const rules=s?.rules.filter(r=>r.ownerType==='event'&&r.ownerId===e.id)??[],enabled=rules.some(r=>r.enabled);return <div className="work-row alarm-item" key={e.id}><div className="work-content"><strong>{e.title}</strong><small className="alarm-date">{e.timing.kind==='timed'?toLocal(e.timing.startUtc,e.timeZone).replace('T',' '):e.timing.startDate} · {e.recurrence?.freq==='daily'?'每天':e.recurrence?.freq==='weekly'?(e.recurrence.byWeekday?.length===5?'平日':'每週'):'單次'} · {enabled?'已啟用':'暫停'}</small></div><button className={enabled?'alarm-toggle enabled':'alarm-toggle'} aria-label={(enabled?'暫停 ':'啟用 ')+e.title} disabled={busy||!rules.length} onClick={()=>void act(()=>alarms.toggle(e.id,!enabled),enabled?'鬧鐘已暫停':'鬧鐘已啟用')}>{enabled?'暫停':'啟用'}</button><button aria-label={'刪除 '+e.title} onClick={()=>setRemove(e.id)}>刪除</button>{remove===e.id&&<div className="row"><button className="danger-btn" disabled={busy} onClick={()=>void act(async()=>{await calendarService.remove(e.id,e.revision);setRemove('')},'鬧鐘已刪除')}>確認刪除鬧鐘</button><button onClick={()=>setRemove('')}>取消</button></div>}</div>})}
 {message&&<p role="status">{message}</p>}</Card>
}

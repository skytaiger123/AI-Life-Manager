import {useEffect,useRef,useState} from 'react'
import {AlarmClock, Volume2} from 'lucide-react'
import {Card} from '../../components/Ui'
import {BulkDeleteEvents} from '../../components/BulkDeleteEvents'
import {alarms,isAlarm,type AlarmInput} from '../../application/alarms'
import {calendarService} from '../../application/calendarService'
import {productivity,type WorkSnapshot} from '../../application/productivity'
import {audioStatus,enableAlarmAudio,muteAlarmAudio,ringAlarm,useAlarmAudio,getAlarmTone,selectAlarmTone,type AlarmTone} from '../../application/alarmAudio'
import {BUILTIN_TONES,SAMPLE_TONES} from '../../application/alarmTones'
import {androidReady} from '../../application/androidAlarms'
import {defaultAlarmTime} from '../../domain/calendar/homeCalendar'
import {toLocal} from '../../domain/calendar/engine'
const labels={once:'單次指定時間',daily:'每天',weekdays:'每週一至五',weekly:'每週同一天',timer:'倒數計時'} as const
export function AlarmPanel({s,selectedDate=null}:{s:WorkSnapshot|null;selectedDate?:string|null}){
 const [title,setTitle]=useState(''),[kind,setKind]=useState<AlarmInput['kind']>('once'),[local,setLocal]=useState(''),[minutes,setMinutes]=useState(25),[tone,setTone]=useState<AlarmTone>(getAlarmTone),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[remove,setRemove]=useState('')
 const sound=useAlarmAudio(),[testing,setTesting]=useState(false),timer=useRef<number|undefined>(undefined)
 useEffect(()=>()=>window.clearTimeout(timer.current),[])
 const changeTone=(next:AlarmTone)=>{
  const wasReady=audioStatus()==='ready'
  window.clearTimeout(timer.current);setTesting(false);setTone(next);selectAlarmTone(next)
  if(wasReady)void enableAlarmAudio(next).then(()=>setMessage('已選擇鈴聲，供後續到期提醒使用')).catch(e=>setMessage(String(e)))
  else setMessage('已選擇鈴聲，請試聽啟用')
 }
 const test=async(delayed:boolean)=>{
  await enableAlarmAudio(tone)
  window.clearTimeout(timer.current)
  if(!delayed){setTesting(false);if(!ringAlarm())throw Error('音效尚未啟用');setMessage('已送出試聽聲音；請確認喇叭或手機音量');return}
  setTesting(true);setMessage('5 秒後響鈴，請留在此頁')
  timer.current=window.setTimeout(()=>{setTesting(false);setMessage(ringAlarm()?'測試音效已觸發，您是否聽到聲音？':'測試未能播放，請重新啟用音效')},5000)
 }
 const zone=s?.settings.timeZone??'Asia/Taipei',defaultLocal=defaultAlarmTime(selectedDate,zone),chosenTime=local||defaultLocal,rows=s?.events.filter(isAlarm)??[]
 async function act(fn:()=>Promise<unknown>,msg:string){setBusy(true);try{await fn();setMessage(msg)}catch(e){setMessage(String(e))}finally{setBusy(false)}}
 return <Card title="快速設定鬧鐘" className="alarm-panel">
 <form className="stack" onSubmit={e=>{e.preventDefault();const unlock=!androidReady()&&audioStatus()==='locked'?enableAlarmAudio(tone).then(()=>true,()=>false):Promise.resolve(true);void act(async()=>{await alarms.create({title:title.trim()||'提醒',zone,kind,local:chosenTime,minutes});setTitle('');setLocal('');await productivity.scan();if(!await unlock)throw Error('鬧鐘已儲存，但聲音未啟用；請點擊啟用並試聽')},'鬧鐘已新增')}}>
 {selectedDate&&<p className="muted">已選日期：{selectedDate}。請選擇未來的響鈴時間。</p>}
 <label className="field">鬧鐘名稱<input maxLength={200} placeholder="例如：開會（可留空）" value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <div className="form-grid"><label className="field">鬧鐘類型<select value={kind} onChange={e=>setKind(e.target.value as AlarmInput['kind'])}>{Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
 {kind==='timer'?<label className="field">倒數分鐘<input type="number" min={1} max={1440} required value={minutes} onChange={e=>setMinutes(+e.target.value)}/></label>:<label className="field">響鈴時間<input type="datetime-local" required value={chosenTime} onChange={e=>setLocal(e.target.value)}/></label>}</div>
 {kind==='timer'&&<div className="row">{[5,10,15,25,50,60].map(n=><button type="button" key={n} onClick={()=>setMinutes(n)} aria-pressed={minutes===n}>{n} 分鐘</button>)}</div>}
 <button className="primary" disabled={busy||!s}><AlarmClock size={19}/>新增鬧鐘</button>
 </form>
 <section className="alarm-sound" aria-label="App 內響鈴音效"><h3>鬧鐘聲音</h3><p role="status" className="sound-state"><strong>{sound==='ready'?'聲音已就緒':sound==='muted'?'目前靜音':'聲音尚未啟用'}</strong> · {sound==='ready'?'請試聽確認裝置音量':'點擊試聽即可開啟'}</p><label className="field">響鈴音效<select value={tone} disabled={testing} onChange={e=>changeTone(e.target.value as AlarmTone)}><optgroup label="原有音效">{BUILTIN_TONES.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</optgroup>{['流行音樂','動物音效'].map(group=><optgroup key={group} label={group}>{SAMPLE_TONES.filter(t=>t.group===group).map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</optgroup>)}</select></label><div className="row"><button className="primary" type="button" onClick={()=>void test(false).catch(e=>setMessage(String(e)))}><Volume2 size={17}/>立即試聽</button><button type="button" disabled={testing} onClick={()=>void test(true).catch(e=>setMessage(String(e)))}>{testing?'等待響鈴中…':'5 秒後試響'}</button>{sound==='ready'&&<button type="button" onClick={()=>{window.clearTimeout(timer.current);setTesting(false);void act(muteAlarmAudio,'音效已關閉')}}>靜音</button>}</div><small>所選音效適用此裝置的所有網站提醒。網站需保持開啟，手機鎖屏或瀏覽器休眠不保證響鈴；重新登入可能需再次開啟音效。系統音量、靜音及藍牙輸出須由裝置確認。</small></section>
 <div className="delete-heading"><h3>我的鬧鐘（{rows.length}）</h3><BulkDeleteEvents kind="alarm" count={rows.length} disabled={busy||!s} onDeleted={msg=>{setRemove('');setMessage(msg)}}/></div>{!rows.length&&<p className="muted">還沒有鬧鐘。</p>}
 {rows.map(e=>{const rules=s?.rules.filter(r=>r.ownerType==='event'&&r.ownerId===e.id)??[],enabled=rules.some(r=>r.enabled);return <div className="work-row alarm-item" key={e.id}><div className="work-content"><strong>{e.title}</strong><small className="alarm-date">{e.timing.kind==='timed'?toLocal(e.timing.startUtc,e.timeZone).replace('T',' '):e.timing.startDate} · {e.recurrence?.freq==='daily'?'每天':e.recurrence?.freq==='weekly'?(e.recurrence.byWeekday?.length===5?'平日':'每週'):'單次'} · {enabled?'已啟用':'暫停'}</small></div><button className={enabled?'alarm-toggle enabled':'alarm-toggle'} aria-label={(enabled?'暫停 ':'啟用 ')+e.title} disabled={busy||!rules.length} onClick={()=>void act(()=>alarms.toggle(e.id,!enabled),enabled?'鬧鐘已暫停':'鬧鐘已啟用')}>{enabled?'暫停':'啟用'}</button><button className="bulk-delete-button" disabled={busy} aria-label={'刪除 '+e.title} onClick={()=>setRemove(e.id)}>刪除</button>{remove===e.id&&<div className="row"><button className="danger-btn" disabled={busy} onClick={()=>void act(async()=>{await calendarService.remove(e.id,e.revision);setRemove('')},'鬧鐘已刪除')}>確認刪除鬧鐘</button><button onClick={()=>setRemove('')}>取消</button></div>}</div>})}
 {message&&<p role="status">{message}</p>}</Card>
}

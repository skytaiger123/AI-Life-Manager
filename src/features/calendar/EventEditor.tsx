import {useEffect,useRef,useState} from 'react'
import type { CalendarEvent, RecurrenceRule, Timing } from '../../domain/models'
import { calendarService,newEvent,type Mutation,type Preview,type Snapshot } from '../../application/calendarService'
import {localInstant,toLocal,intervals} from '../../domain/calendar/engine'
import {addDays} from '../../shared/time/date'
const warningLabels={hard_conflict:'時間重疊',buffer_warning:'緩衝時間不足',duplicate_warning:'疑似重複'}
const days=['一','二','三','四','五','六','日']
function timingFields(t:Timing,zone:string){return t.kind==='allDay'?{allDay:true,start:t.startDate,end:addDays(t.endDateExclusive,-1)}:{allDay:false,start:toLocal(t.startUtc,zone),end:toLocal(t.endUtc,zone)}}
function formatTiming(t:Timing,zone:string){return t.kind==='allDay'?t.startDate+' 至 '+addDays(t.endDateExclusive,-1)+'（全天）':toLocal(t.startUtc,zone).replace('T',' ')+' ～ '+toLocal(t.endUtc,zone).replace('T',' ')}
export function EventEditor({mutation,snapshot,onClose,onSaved,dropNote}:{mutation:Mutation;snapshot:Snapshot;onClose:()=>void;onSaved:(label:string)=>void;dropNote?:string}){
 const ref=useRef<HTMLDialogElement>(null),initial=mutation.event
 const [event,setEvent]=useState(initial),[fields,setFields]=useState(()=>timingFields(initial.timing,initial.timeZone)),[preview,setPreview]=useState<Preview|null>(null),[checked,setChecked]=useState(false),[clearExceptions,setClearExceptions]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[deleteConfirm,setDeleteConfirm]=useState(false),[seriesConfirm,setSeriesConfirm]=useState(false)
 const [offsets,setOffsets]=useState<number[]>([])
 const hit=useRef(false)
 useEffect(()=>{ref.current?.showModal();const el=ref.current;return()=>{el?.close()}},[])
 const change=(patch:Partial<CalendarEvent>)=>{setEvent(e=>({...e,...patch}));setPreview(null)}
 const setTime=(patch:Partial<typeof fields>)=>{setFields(f=>({...f,...patch}));setPreview(null)}
 const setRule=(patch:Partial<RecurrenceRule>)=>{if(event.recurrence)change({recurrence:{...event.recurrence,...patch}})}
 function build():Mutation{
  const timing:Timing=fields.allDay?{kind:'allDay',startDate:fields.start,endDateExclusive:addDays(fields.end,1)}:{kind:'timed',startUtc:localInstant(fields.start,event.timeZone),endUtc:localInstant(fields.end,event.timeZone)}
  return {...mutation,event:{...event,timing},clearExceptions}
 }
 async function inspect(quick=false){if(hit.current)return;hit.current=true;setBusy(true);setError('');setChecked(false);setSeriesConfirm(false);try{const m=build(),p=await calendarService.preview(m);if(quick&&!p.warnings.length&&!(mutation.mode==='series'&&initial.recurrence)){await calendarService.save(m,p.token,false,offsets);onSaved('行程已儲存')}else setPreview(p)}catch(e){setPreview(null);setError(e instanceof Error?e.message:String(e))}finally{hit.current=false;setBusy(false)}}
 async function save(){if(!preview||hit.current)return;hit.current=true;setBusy(true);setError('');try{await calendarService.save(build(),preview.token,checked,offsets);onSaved('行程已儲存')}catch(e){setPreview(null);setError(e instanceof Error?e.message:String(e))}finally{hit.current=false;setBusy(false)}}
 async function remove(){if(hit.current)return;hit.current=true;setBusy(true);try{await calendarService.remove(initial.id,initial.revision,mutation.mode==='single'?mutation.key:undefined,mutation.exceptionRevision);onSaved('行程已刪除')}catch(e){setError(String(e))}finally{hit.current=false;setBusy(false)}}
 function copy(){try{const draft=build().event;const copied={...newEvent(draft.timing,draft.timeZone),title:draft.title+'（複製）',description:draft.description,location:draft.location,categoryId:draft.categoryId,availability:draft.availability};onSaved('');window.dispatchEvent(new CustomEvent('calendar-copy',{detail:copied}))}catch(e){setError(String(e))}}
 const series=event.recurrence&&mutation.mode!=='single'
 const hasExceptions=snapshot.exceptions.some(x=>x.masterId===initial.id)
 return <dialog ref={ref} aria-labelledby="event-title" className="event-dialog" onCancel={e=>{e.preventDefault();if(!busy)onClose()}}>
  <form onSubmit={e=>{e.preventDefault();void inspect()}}>
   <div className="editor-head"><h2 id="event-title">{mutation.mode==='create'?'新增行程':mutation.mode==='single'?'編輯單次行程':'編輯行程／系列'}</h2><button type="button" onClick={onClose} disabled={busy}>關閉</button></div>
   {dropNote&&<p className="notice">{dropNote}（尚未儲存）</p>}
   <label className="field">行程名稱<input required maxLength={200} value={event.title} onChange={e=>change({title:e.target.value})}/></label>
   <div className="form-grid">
    <label className="field">分類<select aria-label="分類" value={event.categoryId??''} onChange={e=>change({categoryId:e.target.value||null})}><option value="">未分類</option>{snapshot.categories.map(c=><option key={c.id} value={c.id}>{c.name}{c.hidden?'（隱藏）':''}</option>)}</select></label>
    <label className="check"><input type="checkbox" checked={fields.allDay} onChange={e=>{const allDay=e.target.checked;setTime({allDay,start:allDay?fields.start.slice(0,10):fields.start+'T09:00',end:allDay?fields.end.slice(0,10):fields.end+'T10:00'})}}/>全天行程</label>
    <label className="field">開始時間<input required type={fields.allDay?'date':'datetime-local'} value={fields.start} onChange={e=>setTime({start:e.target.value})}/></label>
    <label className="field">{fields.allDay?'結束日期（含當天）':'結束時間'}<input required type={fields.allDay?'date':'datetime-local'} value={fields.end} onChange={e=>setTime({end:e.target.value})}/></label>
    {mutation.mode!=='single'&&<label className="field">重複規則<select value={event.recurrence?.freq??''} onChange={e=>{const freq=e.target.value as RecurrenceRule['freq']|'';change({recurrence:freq?{freq,interval:1,endMode:'never',...(freq==='weekly'?{byWeekday:[(new Date(fields.start.slice(0,10)+'T00:00Z').getUTCDay()+6)%7]}:{})}:null})}}><option value="">不重複</option><option value="daily">每日</option><option value="weekly">每週</option><option value="monthly">每月</option><option value="yearly">每年</option></select></label>}
   </div>
   {series&&event.recurrence&&<div className="panel recurrence-panel"><h3>系列設定</h3><div className="form-grid"><label className="field">重複間隔<input type="number" min={1} max={365} value={event.recurrence.interval} onChange={e=>setRule({interval:+e.target.value})}/></label><label className="field">結束方式<select value={event.recurrence.endMode} onChange={e=>{const endMode=e.target.value as RecurrenceRule['endMode'];setRule({endMode,untilDate:endMode==='until'?fields.start.slice(0,10):undefined,count:endMode==='count'?10:undefined})}}><option value="never">不結束</option><option value="until">指定日期</option><option value="count">指定次數</option></select></label></div>
    {event.recurrence.freq==='weekly'&&<fieldset><legend>每週日期</legend><div className="row">{days.map((d,i)=><label key={d} className="check"><input type="checkbox" checked={event.recurrence?.byWeekday?.includes(i)??false} onChange={e=>setRule({byWeekday:e.target.checked?[...(event.recurrence?.byWeekday??[]),i]:(event.recurrence?.byWeekday??[]).filter(x=>x!==i)})}/>{d}</label>)}</div></fieldset>}
    {event.recurrence.endMode==='until'&&<label className="field">重複至<input type="date" required value={event.recurrence.untilDate??''} onChange={e=>setRule({untilDate:e.target.value})}/></label>}
    {event.recurrence.endMode==='count'&&<label className="field">總次數<input type="number" min={1} max={10000} required value={event.recurrence.count??1} onChange={e=>setRule({count:+e.target.value})}/></label>}
    <small>遇不存在的月日期或閏日會跳過；夏令時間空缺依規則順延。</small>
   </div>}
   {mutation.mode==='create'&&<fieldset className="quick-reminders"><legend>提早鬧鐘（可多選）</legend><div className="row">{[0,5,15,30,60,1440].map(n=><button type="button" key={n} aria-pressed={offsets.includes(n)} className={offsets.includes(n)?'selected':''} onClick={()=>setOffsets(old=>old.includes(n)?old.filter(x=>x!==n):[...old,n])}>{n===0?'準時':n===1440?'前1天':n===60?'前1小時':'前'+n+'分鐘'}</button>)}</div></fieldset>}
   <details className="advanced-fields"><summary>更多設定（地點、備註、時區）</summary><div className="form-grid">    <label className="field">時區<input required list="zones" value={event.timeZone} onChange={e=>change({timeZone:e.target.value})}/><datalist id="zones">{['Asia/Taipei','Asia/Tokyo','America/New_York','Europe/London','UTC'].map(z=><option key={z} value={z}/>)}</datalist></label>
    <label className="field">忙碌狀態<select value={event.availability} onChange={e=>change({availability:e.target.value==='free'?'free':'busy'})}><option value="busy">忙碌（阻擋時段）</option><option value="free">空閒（不阻擋）</option></select></label>
    <label className="field">地點<input maxLength={500} value={event.location} onChange={e=>change({location:e.target.value})}/></label>
</div>   <label className="field">備註<textarea maxLength={5000} rows={3} value={event.description} onChange={e=>change({description:e.target.value})}/></label></details>
   {mutation.mode==='series'&&hasExceptions&&<label className="check"><input type="checkbox" checked={clearExceptions} onChange={e=>{setClearExceptions(e.target.checked);setPreview(null)}}/>明確清除既有單次修改及取消紀錄（變更系列規則時才需要）</label>}
   {error&&<div role="alert" className="warning">{error}</div>}
   {preview&&<section className="preview-box" aria-label="儲存預覽"><h3>確認行程資料</h3><p><strong>{event.title}</strong> {fields.start} ～ {fields.end}</p><small>{preview.note}</small>
    {preview.warnings.length?<><div role="alert" className="warning">{preview.warnings.map((w,i)=><p key={i}>{warningLabels[w.kind]}：{w.title}</p>)}</div>
     {!series&&<><strong>建議替代時段（起始日起7天）</strong>{preview.alternatives.length?preview.alternatives.map((t,i)=><button type="button" className="alternative" key={i} onClick={()=>{setFields(timingFields(t,event.timeZone));setPreview(null)}}>{formatTiming(t,event.timeZone)}</button>):<p>目前找不到可用時段，請調整日期或時長。</p>}</>}
     <label className="check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/>已了解警告，仍保留此行程</label></>:<p className="ok">檢查範圍內沒有衝突</p>}
    {mutation.mode==='series'&&initial.recurrence&&<label className="check"><input type="checkbox" checked={seriesConfirm} onChange={e=>setSeriesConfirm(e.target.checked)}/>我確認修改整個系列（包括過往日期），而非只改本次</label>}
    <button type="button" className="primary" disabled={busy||(preview.warnings.length>0&&!checked)||(mutation.mode==='series'&&!!initial.recurrence&&!seriesConfirm)} onClick={()=>void save()}>確認儲存</button>
   </section>}
   <div className="editor-actions">{mutation.mode!=='create'&&<><button type="button" disabled={busy} onClick={copy}>複製為新行程</button><button type="button" className="danger-btn" disabled={busy} onClick={()=>setDeleteConfirm(true)}>刪除{mutation.mode==='single'?'本次':initial.recurrence?'整個系列':''}</button></>}<button type="submit" disabled={busy}>{busy?'處理中…':'檢查並預覽'}</button><button type="button" className="primary" disabled={busy} onClick={()=>void inspect(true)}>快速儲存</button></div>
   {deleteConfirm&&<div className="warning" role="alert"><p>確定刪除{mutation.mode==='single'?'此單次行程':initial.recurrence?'整個重複系列（包含歷史及例外）':'此行程'}？</p><div className="row"><button type="button" onClick={()=>setDeleteConfirm(false)}>取消刪除</button><button type="button" className="danger-btn" disabled={busy} onClick={()=>void remove()}>確認刪除</button></div></div>}
  </form>
 </dialog>
}
export function defaultEvent(date:string,zone:string){return newEvent({kind:'timed',startUtc:localInstant(date+'T09:00',zone),endUtc:localInstant(date+'T10:00',zone)},zone)}
export function shiftToDate(event:CalendarEvent,target:string,displayZone:string):CalendarEvent{
 if(event.timing.kind==='allDay'){const diff=Math.round((Date.parse(event.timing.endDateExclusive)-Date.parse(event.timing.startDate))/86400000);return {...event,timing:{kind:'allDay',startDate:target,endDateExclusive:addDays(target,diff)}}}
 const [start,end]=intervals(event.timing,event.timeZone),clock=toLocal(event.timing.startUtc,displayZone).slice(10)
 const startUtc=localInstant(target+clock,displayZone);return {...event,timing:{kind:'timed',startUtc,endUtc:new Date(Date.parse(startUtc)+end-start).toISOString()}}
}

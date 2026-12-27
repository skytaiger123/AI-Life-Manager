import {useEffect,useMemo,useState} from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { Card, PageHeader } from '../../components/Ui'
import {BulkDeleteEvents} from '../../components/BulkDeleteEvents'
import {isAlarm} from '../../domain/calendar/alarmMarker'
import { addDays, getCalendarQuery, isDateOnly, monthCells, movePeriod, startOfWeek, views, type CalendarView } from '../../shared/time/date'
import { useCalendar } from '../../application/useCalendar'
import { calendarService,draftFromOccurrence,type Mutation } from '../../application/calendarService'
import { expand,dayRange,overlaps,toLocal,dateInZone,compare,type Occurrence } from '../../domain/calendar/engine'
import { defaultEvent,EventEditor,shiftToDate } from './EventEditor'
import type {CalendarEvent} from '../../domain/models'
const labels:Record<CalendarView,string>={day:'日',week:'週',month:'月',year:'年'}
const weekdays=['一','二','三','四','五','六','日']
function range(view:CalendarView,date:string):[string,string]{
 if(view==='day')return [date,addDays(date,1)]
 if(view==='week'){const d=startOfWeek(date);return [d,addDays(d,7)]}
 if(view==='month'){const days=monthCells(date);return [days[0],addDays(days.at(-1)!,1)]}
 return [date.slice(0,4)+'-01-01',movePeriod(date,'year',1)]
}
function eventTime(o:Occurrence,zone:string){return o.event.timing.kind==='allDay'?'全天':toLocal(new Date(o.start).toISOString(),zone).replace('T',' ')+'–'+toLocal(new Date(o.end).toISOString(),zone).replace('T',' ')}
export function Calendar(){
 const {snapshot,error,retry}=useCalendar()
 const [params,setParams]=useSearchParams()
 const zone=snapshot?.settings.timeZone??'Asia/Taipei'
 const today=dateInZone(new Date().toISOString(),zone)
 const {view}=getCalendarQuery(params)
 const date=isDateOnly(params.get('date')??'')?params.get('date')!:today
 const [editor,setEditor]=useState<Mutation|null>(null),[choice,setChoice]=useState<Occurrence|null>(null),[message,setMessage]=useState(''),[search,setSearch]=useState(''),[category,setCategory]=useState('all'),[dropNote,setDropNote]=useState('')
 useEffect(()=>{if(snapshot&&params.get("new")==="1"){setEditor({mode:"create",event:{...defaultEvent(date,zone),categoryId:snapshot.categories.find(c=>!c.hidden&&c.name===params.get('category'))?.id??null}});setParams({view,date},{replace:true})}},[snapshot,params,date,zone,view,setParams])
 function update(v:CalendarView,d:string){setParams({view:v,date:d})}
 useEffect(()=>{const handle=(e:Event)=>{setDropNote('');setEditor({mode:'create',event:(e as CustomEvent<CalendarEvent>).detail})};window.addEventListener('calendar-copy',handle);return()=>window.removeEventListener('calendar-copy',handle)},[])
 function edit(m:Mutation,note=''){setChoice(null);setDropNote(note);setEditor(m)}
 const calculation=useMemo(()=>{try{if(!snapshot)return {all:[] as Occurrence[],issue:''};const [a,b]=range(view,date);return {all:expand(snapshot.events,snapshot.exceptions,a,b,zone),issue:''}}catch(e){return {all:[] as Occurrence[],issue:String(e)}}},[snapshot,view,date,zone])
 const {all,issue}=calculation
 const shown=all.filter(o=>{
  const c=snapshot?.categories.find(x=>x.id===o.event.categoryId)
  return (category==='all'?!c?.hidden:category==='none'?!o.event.categoryId:o.event.categoryId===category)&&(!search.trim()||[o.event.title,o.event.location,o.event.description].some(s=>s.toLowerCase().includes(search.trim().toLowerCase())))
 })
 const conflictKeys=useMemo(()=>{const keys=new Set<string>();for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){if(all[j].start>all[i].end+(snapshot?.settings.bufferMinutes??0)*60000)break;if(compare(all[i],all[j],snapshot?.settings.bufferMinutes??0).length){keys.add(all[i].master.id+'|'+all[i].key);keys.add(all[j].master.id+'|'+all[j].key)}}return keys},[all,snapshot])
 const daily=(d:string)=>shown.filter(o=>overlaps([o.start,o.end],dayRange(d,addDays(d,1),zone)))
 const title=view==='year'?date.slice(0,4)+' 年':view==='month'?date.slice(0,7).replace('-',' 年 ')+' 月':view==='week'?startOfWeek(date)+' – '+addDays(startOfWeek(date),6):date
 function open(o:Occurrence){if(!snapshot)return;if(o.master.recurrence)setChoice(o);else edit(draftFromOccurrence(o,'series',snapshot))}
 function dragDrop(e:React.DragEvent,day:string){e.preventDefault();if(!snapshot)return;const id=e.dataTransfer.getData('text/plain');const o=all.find(x=>x.master.id+'|'+x.key===id);if(!o)return;try{const m=draftFromOccurrence(o,o.master.recurrence?'single':'series',snapshot);edit({...m,event:shiftToDate(m.event,day,zone)},'原定：'+eventTime(o,zone)+'；新日期：'+day)}catch(err){setMessage(String(err))}}
 function card(o:Occurrence,compact=false){
  const c=snapshot?.categories.find(x=>x.id===o.event.categoryId)
  const key=o.master.id+'|'+o.key
  return <button key={key} type="button" className={'event-chip '+(compact?'compact':'')} style={{borderLeftColor:c?.color??'#596b82'}} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',key)} onClick={()=>open(o)} aria-label={'編輯 '+o.event.title+' '+eventTime(o,zone)}><span className="event-time">{compact?o.event.timing.kind==='allDay'?'全天':toLocal(new Date(o.start).toISOString(),zone).slice(11):eventTime(o,zone)}</span><strong>{o.event.title}</strong>{!compact&&<small>{c?.name??'未分類'}{o.event.location?' · '+o.event.location:''}</small>}<span className="event-flags">{o.master.recurrence?'↻ 重複 ':''}{conflictKeys.has(key)?'⚠ 衝突／提醒 ':''}{o.shifted?'時區順延':''}</span></button>
 }
 const create=(d=date)=>edit({mode:'create',event:defaultEvent(d,zone)})
 return <><PageHeader title="智慧行事曆" description={''+zone}><button className="primary" onClick={()=>create()} disabled={!snapshot}><Plus size={18}/>新增行程</button></PageHeader>
  <div className="calendar-delete-bar"><span className="muted">點選行程即可編輯或刪除。</span><BulkDeleteEvents kind="calendar" count={snapshot?.events.filter(e=>!isAlarm(e)).length??0} disabled={!snapshot} onDeleted={setMessage}/></div>

  {error&&<div className="warning" role="alert">資料庫無法使用：{error} <button onClick={retry}>重試</button></div>}{message&&<div className="ok" role="status">{message}</div>}
  <Card className="calendar-panel"><div className="cal-toolbar"><div className="row"><button aria-label="上一期間" onClick={()=>update(view,movePeriod(date,view,-1))}><ChevronLeft size={20}/></button><button onClick={()=>update(view,today)}>今天</button><button aria-label="下一期間" onClick={()=>update(view,movePeriod(date,view,1))}><ChevronRight size={20}/></button></div><strong>{title}</strong><label className="date-picker"><span className="sr-only">定位日期</span><input type="date" value={date} onChange={e=>{if(isDateOnly(e.target.value))update(view,e.target.value)}}/></label><div className="segments" aria-label="行事曆視圖">{views.map(v=><button key={v} aria-pressed={v===view} className={view===v?'selected':''} onClick={()=>update(v,date)}>{labels[v]}</button>)}</div></div>
  <div className="calendar-filters"><label className="search-field"><Search size={17}/><input aria-label="搜尋行程" placeholder="搜尋標題、地點或備註" value={search} onChange={e=>setSearch(e.target.value)}/></label><label className="filter-field">分類 <select aria-label="分類" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">所有顯示中分類</option><option value="none">未分類</option>{snapshot?.categories.map(c=><option value={c.id} key={c.id}>{c.name}{c.hidden?'（隱藏）':''}</option>)}</select></label></div>
  {issue&&<p role="alert" className="warning">{issue}</p>}{!snapshot&&!error&&<p className="empty">載入本機資料…</p>}
  {snapshot&&!issue&&<>
   {view==='month'&&<><div className="month-grid">{weekdays.map(w=><div className="day-heading" key={w}>週{w}</div>)}{monthCells(date).map(d=><div key={d} className={'month-cell month-events '+(d.slice(0,7)!==date.slice(0,7)?'outside ':'')} onDragOver={e=>e.preventDefault()} onDrop={e=>dragDrop(e,d)}><button aria-label={d} aria-current={d===today?'date':undefined} className={d===date?'selected date-num':'date-num'} onClick={()=>update('day',d)}>{+d.slice(-2)}</button><div className="month-chips">{daily(d).slice(0,3).map(o=>card(o,true))}{daily(d).length>3&&<button className="more" onClick={()=>update('day',d)}>另 {daily(d).length-3} 項</button>}</div><div className="mobile-count">{daily(d).length>0?daily(d).length+' 項':''}</div></div>)}</div><div className="month-agenda"><h3>所選日期 {date}</h3>{daily(date).map(o=>card(o))}{!daily(date).length&&<p className="muted">沒有符合條件的行程</p>}</div></>}
   {view==='week'&&<div className="week-grid">{weekdays.map((w,i)=>{const d=addDays(startOfWeek(date),i);return <div className="week-cell week-events" key={d} onDragOver={e=>e.preventDefault()} onDrop={e=>dragDrop(e,d)}><button className={d===date?'selected':''} onClick={()=>update('day',d)}>週{w} {d.slice(5)}</button>{daily(d).map(o=>card(o,true))}{!daily(d).length&&<span className="muted">無行程</span>}<button className="day-add" aria-label={'新增 '+d+' 行程'} onClick={()=>create(d)}>＋</button></div>})}</div>}
   {view==='day'&&<div className="agenda"><h3>當日行程</h3>{daily(date).length?daily(date).map(o=>card(o)):<p className="empty">當天沒有符合條件的行程</p>}<button onClick={()=>create()}>＋ 新增當日行程</button></div>}
   {view==='year'&&<div className="year-grid">{Array.from({length:12},(_,i)=>i+1).map(m=>{const first=date.slice(0,4)+'-'+String(m).padStart(2,'0')+'-01',r=dayRange(first,movePeriod(first,'month',1),zone);return <button key={m} onClick={()=>update('month',first)}><strong>{m} 月</strong><small>{shown.filter(o=>overlaps([o.start,o.end],r)).length} 筆行程</small></button>})}</div>}
   <p className="calendar-footer">目前檢視共 {shown.length} 筆行程（跨日只計一次）。</p>
  </>}</Card>
  {choice&&snapshot&&<div className="choice-overlay" role="alertdialog" aria-label="選擇修改範圍"><div className="panel"><h2>{choice.event.title}</h2><p>這是重複行程，請選擇修改範圍。</p><div className="row"><button onClick={()=>edit(draftFromOccurrence(choice,'single',snapshot))}>僅本次</button><button onClick={()=>edit(draftFromOccurrence(choice,'series',snapshot))}>整個系列</button><button onClick={()=>setChoice(null)}>取消</button></div></div></div>}
  {editor&&snapshot&&<EventEditor key={editor.event.id+editor.mode+(editor.key??'')} mutation={editor} snapshot={snapshot} dropNote={dropNote} onClose={()=>setEditor(null)} onSaved={msg=>{setEditor(null);setMessage(msg)}}/>}
 </>
}
export function CalendarActivity(){const [items,setItems]=useState<Awaited<ReturnType<typeof calendarService.activity>>>([]),[error,setError]=useState('');useEffect(()=>{calendarService.activity().then(setItems).catch(e=>setError(String(e)))},[]);return <div>{error&&<p role="alert">{error}</p>}{items.length?items.map(x=><p key={x.id}>{new Date(x.timestamp).toLocaleString('zh-TW')} {x.action} {x.entityType==='event'?'行程':'分類'}</p>):<p>尚無異動紀錄。</p>}</div>}

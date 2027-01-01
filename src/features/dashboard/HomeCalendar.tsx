import {useEffect,useMemo,useState} from 'react'
import {Link,useSearchParams} from 'react-router-dom'
import {AlarmClock,CalendarPlus,ChevronLeft,ChevronRight,ListTodo} from 'lucide-react'
import type {WorkSnapshot} from '../../application/productivity'
import {homeCalendar} from '../../domain/calendar/homeCalendar'
import {dateInZone,toLocal} from '../../domain/calendar/engine'
import {isDateOnly,movePeriod} from '../../shared/time/date'

export function useTodayInZone(zone:string){
 const [now,setNow]=useState(()=>Date.now())
 useEffect(()=>{
  const refresh=()=>setNow(Date.now())
  const timer=window.setInterval(refresh,30000)
  window.addEventListener('focus',refresh)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}
 },[])
 return dateInZone(new Date(now).toISOString(),zone)
}
export function HomeCalendar({s,today,zone}:{s:WorkSnapshot|null;today:string;zone:string}){
 const [params,setParams]=useSearchParams()
 const date=params.get('date')??'',selected=isDateOnly(date)?date:today
 const choose=(value:string|null)=>{const next=new URLSearchParams(params);if(value)next.set('date',value);else next.delete('date');setParams(next,{replace:true})}
 const month=selected.slice(0,7)+'-01'
 const result=useMemo(()=>{try{return {days:homeCalendar(s,month,zone),error:''}}catch(e){return {days:homeCalendar(null,month,zone),error:String(e)}}},[s,month,zone])
 const agenda=result.days.find(d=>d.date===selected)
 const enabled=useMemo(()=>new Set(s?.rules.filter(r=>r.ownerType==='event'&&r.enabled).map(r=>r.ownerId)),[s])
 const dateLabel=new Intl.DateTimeFormat('zh-TW',{dateStyle:'full',timeZone:'UTC'}).format(new Date(selected+'T00:00Z'))
 const time=(ms:number)=>toLocal(new Date(ms).toISOString(),zone).slice(-5)
 return <section className="panel home-calendar" aria-label="首頁智慧月曆">
  <div className="home-calendar-head"><div><h2>智慧月曆</h2><p className="muted">點選日期，即可查看或安排事務。</p></div><button type="button" onClick={()=>choose(null)}>回到今天</button></div>
  <div className="home-calendar-layout"><div className="home-month">
   <div className="home-month-nav"><button type="button" aria-label="上一個月" onClick={()=>choose(movePeriod(selected,'month',-1))}><ChevronLeft size={20}/></button><strong aria-live="polite">{month.slice(0,4)} 年 {Number(month.slice(5,7))} 月</strong><button type="button" aria-label="下一個月" onClick={()=>choose(movePeriod(selected,'month',1))}><ChevronRight size={20}/></button></div>
   <div className="home-month-grid">{['一','二','三','四','五','六','日'].map(d=><span className="home-weekday" key={d}>{d}</span>)}{result.days.map(d=><button type="button" key={d.date} className={'home-day'+(d.date.slice(0,7)!==month.slice(0,7)?' outside':'')+(d.date===today?' current':'')} aria-label={d.date+'：'+d.events.length+' 行程、'+d.alarms.length+' 鬧鐘、'+d.tasks.length+' 待辦'} aria-pressed={d.date===selected} aria-current={d.date===today?'date':undefined} onClick={()=>choose(d.date)}><span>{Number(d.date.slice(-2))}</span><span className="home-day-marks" aria-hidden="true">{d.events.length>0&&<i className="mark-event">{d.events.length}</i>}{d.alarms.length>0&&<i className="mark-alarm">{d.alarms.length}</i>}{d.tasks.length>0&&<i className="mark-task">{d.tasks.length}</i>}</span></button>)}</div>
   <div className="home-calendar-legend"><span><i className="mark-event"/>行程</span><span><i className="mark-alarm"/>鬧鐘</span><span><i className="mark-task"/>待辦</span></div>
  </div><div className="home-agenda" aria-label="選定日期事務">
   <h3>{dateLabel}{selected===today&&<small>今天</small>}</h3>
   <div className="home-agenda-actions"><Link to={'/notices?date='+selected+'#new-alarm'}><AlarmClock size={19}/>設定該日鬧鐘</Link><Link to={'/tasks?filter=all&new=1&date='+selected}><ListTodo size={19}/>新增該日待辦</Link><Link to={'/calendar?view=day&date='+selected+'&new=1'}><CalendarPlus size={19}/>新增該日行程</Link></div>
   {result.error?<p role="alert">月曆資料無法載入：{result.error}</p>:!s?<p>載入中…</p>:<>
    <p className="home-agenda-summary">{agenda?.events.length??0} 筆行程 · {agenda?.alarms.length??0} 個鬧鐘 · {agenda?.tasks.length??0} 項待辦</p>
    {!agenda?.events.length&&!agenda?.alarms.length&&!agenda?.tasks.length?<p className="muted">這天尚無事務，選擇上方按鈕開始安排。</p>:<ul className="home-agenda-list">
     {agenda.events.slice(0,4).map(o=><li key={o.master.id+o.key}><i className="mark-event"/><span>{o.event.title}<small>{o.event.timing.kind==='allDay'?'全天':time(o.start)+' – '+time(o.end)}</small></span></li>)}
     {agenda.alarms.slice(0,4).map(o=><li key={o.master.id+o.key}><i className="mark-alarm"/><span>{o.event.title}<small>{time(o.start)} · {enabled.has(o.master.id)?'已啟用':'暫停'}</small></span></li>)}
     {agenda.tasks.slice(0,4).map(t=><li key={t.id}><i className="mark-task"/><span>{t.title}<small>{t.status==='done'?'已完成':t.status==='in_progress'?'進行中':'待辦'}</small></span></li>)}
    </ul>}
    {agenda&&(agenda.events.length>4||agenda.alarms.length>4||agenda.tasks.length>4)&&<small className="muted">每類最多顯示 4 筆。</small>}
   </>}
   <Link className="action-link" to={'/calendar?view=day&date='+selected}>查看完整當日行事曆</Link>
  </div></div>
 </section>
}

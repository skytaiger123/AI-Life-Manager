import {Link} from 'react-router-dom'
import {BriefcaseBusiness,GraduationCap,CalendarDays,CalendarPlus,ListTodo,AlarmClock,Sparkles,Clock3,Flag,BookOpen,ChartNoAxesCombined,Check,ChevronRight,CalendarClock} from 'lucide-react'
import {Card} from '../../components/Ui'
import {workspaceTasks,type WorkspaceMode} from '../../domain/personal/workspace'
import {expand,toLocal,dateInZone} from '../../domain/calendar/engine'
import {priority,taskDate} from '../../domain/productivity/logic'
import {addDays} from '../../shared/time/date'
import type {WorkSnapshot} from '../../application/productivity'
import type {Task} from '../../domain/models'

export function WorkspaceChooser({mode,busy,onChange}:{mode:WorkspaceMode;busy:boolean;onChange:(m:WorkspaceMode)=>void}){
 return <div className="workspace-switch" role="group" aria-label="工作台模式">
  {([{id:'general',label:'日常',icon:CalendarDays},{id:'business',label:'公司經營',icon:BriefcaseBusiness},{id:'student',label:'大學生',icon:GraduationCap}] as const).map(m=><button key={m.id} type="button" aria-pressed={m.id===mode} disabled={busy} onClick={()=>onChange(m.id)}><m.icon size={19} aria-hidden="true"/>{m.label}</button>)}
 </div>
}
export function RoleWorkspace({mode,s,day,complete,message}:{mode:'business'|'student';s:WorkSnapshot|null;day:string;complete:(t:Task)=>void;message:string}){
 const student=mode==='student',zone=s?.settings.timeZone??'Asia/Taipei',now=Date.now(),list=workspaceTasks(s?.tasks??[],day,zone,now)
 const occurrences=s?expand(s.events,s.exceptions,day,addDays(day,7),zone):[]
 const today=occurrences.filter(o=>dateInZone(new Date(o.start).toISOString(),zone)<=day&&dateInZone(new Date(o.end-1).toISOString(),zone)>=day)
 const next=occurrences.find(o=>o.end>now),fmt=(n:number)=>toLocal(new Date(n).toISOString(),zone).slice(11,16)
 const focus:Task[]=[],seen=new Set<string>();for(const group of student?[list.overdue,list.due,list.important]:[list.overdue,list.important,list.due]){for(const t of group){if(focus.length>=5)break;if(!seen.has(t.id)){seen.add(t.id);focus.push(t)}}}
 const cal='/calendar?view=day&date='+day,category=student?'學習':'會議',taskCategory=student?'學習':'工作'
 const metrics=[{label:student?'今日課程與行程':'今日會議與行程',value:today.length,icon:CalendarDays,to:cal},{label:student?'7天內到期':'重要待辦',value:student?list.due.length:list.important.length,icon:student?BookOpen:Flag,to:'/tasks?filter=all'},{label:'逾期未完成',value:list.overdue.length,icon:Clock3,to:'/tasks?filter=overdue'},{label:'待處理提醒',value:s?.deliveries.filter(d=>d.status==='delivered').length??0,icon:AlarmClock,to:'/notices#due-reminders'}]
 return <div className={'role-workspace '+mode}>
  <section className="role-hero"><div className="role-hero-copy"><div className="role-kicker">{student?<GraduationCap size={19}/>:<BriefcaseBusiness size={19}/>} {student?'學習工作台':'經營工作台'}</div><h2>{student?'掌握課業與生活':'把時間留給重要決策'}</h2><div className="role-next"><Clock3 size={17}/><div><small>{next?'下一個行程':'下一個行程尚未安排'}</small><strong>{next?.event.title??(s?'目前沒有後續行程':'載入中…')}</strong>{next&&<span>{dateInZone(new Date(next.start).toISOString(),zone)} · {next.event.timing.kind==='allDay'?'全天':fmt(next.start)+'–'+fmt(next.end)}</span>}</div></div></div><Link className="role-hero-link" to={cal}>查看今日行程<ChevronRight size={20}/></Link></section>
  <div className="role-actions">{[{icon:CalendarPlus,label:student?'新增課程':'新增會議',to:cal+'&new=1&category='+encodeURIComponent(category)},{icon:ListTodo,label:student?'新增作業':'新增工作',to:'/tasks?filter=all&new=1&category='+encodeURIComponent(taskCategory)},{icon:AlarmClock,label:'設定鬧鐘',to:'/notices#new-alarm'},{icon:Sparkles,label:student?'AI 學習規劃':'AI 工作規劃',to:'/assistant/planning'}].map(x=><Link key={x.label} to={x.to}><x.icon size={23}/><span>{x.label}</span></Link>)}</div>
  <div className="role-metrics">{metrics.map((m,i)=><Link key={m.label} to={m.to} className={'role-metric '+(i===2?'role-overdue':'')}><span><m.icon size={18}/>{m.label}</span><strong>{s?m.value:'—'}</strong></Link>)}</div>
  <div className="role-grid">
   <Card title={student?'作業與期限':'優先決策與待辦'} className="role-card"><div className="role-card-head"><small>{student?'依逾期、最近期限及重要性排序':'依逾期與重要性排序'}</small><Link to="/tasks?filter=all">全部待辦 <ChevronRight size={16}/></Link></div>{focus.length?focus.map(t=><div className="role-task" key={t.id}><div><span className={'priority-label '+priority(t)}>{priority(t)}</span><strong>{t.title}</strong><small>{taskDate(t,zone)??'未設定期限'}{list.overdue.includes(t)?' · 已逾期':''}</small></div><button aria-label={'完成 '+t.title} onClick={()=>complete(t)}><Check size={19}/></button></div>):<p className="role-empty">{s?'沒有待處理項目，可新增一項。':'載入中…'}</p>}{message&&<p role="status">{message}</p>}</Card>
   <Card title={student?'未來 7 天課表與行程':'未來 7 天行程'} className="role-card"><div className="role-card-head"><small>所有分類，不漏掉私人安排</small><Link to={'/calendar?view=week&date='+day}>完整行事曆 <ChevronRight size={16}/></Link></div>{occurrences.filter(o=>o.end>now).slice(0,6).map(o=><Link key={o.master.id+o.key} className="role-event" to={'/calendar?view=day&date='+(dateInZone(new Date(o.start).toISOString(),zone)<day?day:dateInZone(new Date(o.start).toISOString(),zone))}><span className="role-event-time">{dateInZone(new Date(o.start).toISOString(),zone).slice(5)}<small>{o.event.timing.kind==='allDay'?'全天':fmt(o.start)}</small></span><strong>{o.event.title}</strong><ChevronRight size={16}/></Link>)}{!occurrences.some(o=>o.end>now)&&<p className="role-empty">{s?'未來七天目前沒有行程。':'載入中…'}</p>}</Card>
  </div>
  <div className="role-tools"><Link to="/efficiency"><ChartNoAxesCombined size={23}/><span>{student?'學習效率與目標':'工作效率與目標'}</span><ChevronRight size={17}/></Link><Link to="/reports"><CalendarClock size={23}/><span>{student?'週學習回顧':'週事務報告'}</span><ChevronRight size={17}/></Link><Link to="/assistant"><Sparkles size={23}/><span>一句話新增行程／待辦</span><ChevronRight size={17}/></Link></div>
 </div>
}

import {HomeCalendar,useTodayInZone} from './HomeCalendar'
import {WorkspaceChooser,RoleWorkspace} from './RoleWorkspace'
import {readWorkspace,type WorkspaceMode} from '../../domain/personal/workspace'
import {personalService} from '../../application/personalService'
import type {Task} from '../../domain/models'
import {Link} from 'react-router-dom'
import {CalendarPlus,ListTodo,AlarmClock,Sparkles,CalendarDays,ArrowRight,Check,Clock3,Flag,CloudSun} from 'lucide-react'
import {readGuide} from '../../domain/release/onboarding'
import {PageHeader,Card,ActionLink} from '../../components/Ui'
import {useProductivity} from '../../application/useProductivity'
import {productivity} from '../../application/productivity'
import {toLocal} from '../../domain/calendar/engine'
import {filterTasks,priority,report} from '../../domain/productivity/logic'
import {useState,type ReactNode} from 'react'
import {readProfile,defaults,modeLabels,type Profile} from '../../domain/personal/profile'
import {contextInsight} from '../../domain/personal/insights'
export function Dashboard(){
 const {snapshot:s,error}=useProductivity(),[message,setMessage]=useState(''),zone=s?.settings.timeZone??'Asia/Taipei',day=useTodayInZone(zone);let stats:ReturnType<typeof report>|null=null,issue='',p=defaults,context:ReturnType<typeof contextInsight>|null=null
 try{if(s){stats=report(s.events,s.exceptions,s.tasks,s.settings,day,'day');p=readProfile(s.settings.reportPreferences);context=contextInsight(s)}}catch(e){issue=String(e)}
 const mode=readWorkspace(s?.settings.reportPreferences??{}),[switching,setSwitching]=useState(false)
 const changeMode=async(m:WorkspaceMode)=>{if(!s||switching)return;setSwitching(true);setMessage('');try{await personalService.saveWorkspace(m)}catch(e){setMessage(String(e))}finally{setSwitching(false)}}
 const complete=async(t:Task)=>{try{await productivity.saveTask({...t,status:'done'},false);setMessage('已完成任務')}catch(e){setMessage(String(e)+'，請至任務管理確認。')}}
 const guide=s?readGuide(s.settings.reportPreferences):null
 const tasks=s?filterTasks(s.tasks,'today',day,zone):[]
 const configured=Boolean(s?.settings.reportPreferences.personalV1),primary=['timeline','tasks','reminders'] as const
 const order=configured?p.home:primary.filter(x=>p.home.includes(x))
 const now=Date.now(),upcoming=stats?.occurrences.find(o=>o.end>now&&o.event.timing.kind==='timed'),fmt=(ms:number)=>toLocal(new Date(ms).toISOString(),zone).slice(-5),weekday=new Intl.DateTimeFormat('zh-TW',{weekday:'long',timeZone:zone}).format(new Date())
 const due=s?.deliveries.filter(d=>d.status==='delivered').length
 const panels:Record<Profile['home'][number],ReactNode>={
 context:<Card title="情境建議"><p>{context?.state??'載入中…'} · {modeLabels[p.mode]}</p><p>{context?.suggestion}</p>{context?.active.length?<p>進行中：{context.active.join('、')}</p>:null}<p>下一個行程：{context?.next?context.next.title+' · '+context.next.when:'未來兩日無後續行程'}</p>{context?.task&&<p>優先任務：{context.task.priority} · {context.task.title}</p>}<p>偏好專注時間：{p.focusMinutes} 分鐘</p><ActionLink to="/personal">個人化管理</ActionLink></Card>,
 timeline:<Card title="今日時間軸">{stats?.occurrences.length?stats.occurrences.slice(0,5).map(o=><div className="dashboard-event" key={o.master.id+o.key}><small>{o.event.timing.kind==='allDay'?'全天':fmt(o.start)+' – '+fmt(o.end)}</small><strong>{o.event.title}</strong></div>):<p>{s?'尚無今日行程。':'載入中…'}</p>}{(stats?.occurrences.length??0)>5&&<p>顯示前5筆，完整行程請至日曆。</p>}<ActionLink to={'/calendar?view=day&date='+day}>查看／新增今日行程</ActionLink></Card>,
 tasks:<Card title="優先處理">{tasks.slice(0,3).map(t=><div className="work-row" key={t.id}><div className="work-content"><small className={'priority-label '+priority(t)}>{({P1:'重要急件',P2:'重要',P3:'急件',P4:'一般'})[priority(t)]}</small><strong>{t.title}</strong></div><button aria-label={'完成 '+t.title} onClick={async()=>{try{await productivity.saveTask({...t,status:'done'},false);setMessage('已完成任務')}catch(e){setMessage(String(e)+'，請至任務管理確認。')}}}><Check size={17}/>完成</button></div>)}{!tasks.length&&<p>{s?'尚無今日待辦。':'載入中…'}</p>}{message&&<p role="status">{message}</p>}<ActionLink to="/tasks">查看任務頁</ActionLink></Card>,
 reminders:<Card title="到期提醒"><p>{s?s.deliveries.filter(d=>d.status==='delivered').length:'—'} 項待處理</p><ActionLink to="/notices">通知中心</ActionLink></Card>,
 summary:<Card title="今日事務摘要"><p>逾期 {stats?.overdue??'—'} 項 · 衝突 {stats?.conflicts??'—'} 對</p><ActionLink to="/reports">查看報告頁</ActionLink><ActionLink to="/efficiency">效率管理與週月規劃</ActionLink></Card>,
 assistant:<Card title="AI 私人秘書"><p>本機規則解析已啟用，AI API 選配。</p><ActionLink to="/assistant">進入管家頁</ActionLink><ActionLink to="/assistant/planning">智慧規劃與查詢修改</ActionLink></Card>
 }
 return <div className="today-screen">
 <PageHeader title="今日總覽" description={day.replaceAll('-',' / ')+'　'+weekday}><ActionLink to="/calendar">開啟行事曆</ActionLink></PageHeader>
 <WorkspaceChooser mode={mode} busy={!s||switching} onChange={m=>void changeMode(m)}/>
 {p.displayName&&<h2 className="personal-greeting">{p.displayName}，您好</h2>}
 {message&&mode==='general'&&<p role="status">{message}</p>}
 {(error||issue)&&<p role="alert">{error||issue}</p>}
 <HomeCalendar s={s} today={day} zone={zone}/>
 {mode!=='general'?<RoleWorkspace mode={mode} s={s} day={day} complete={t=>void complete(t)} message={message}/>:<>
 {p.home.includes('timeline')&&<section className="next-event"><div><span className="next-label"><Clock3 size={17}/>{upcoming&&upcoming.start<=now?'正在進行':'接下來'}</span><h2>{!stats?'正在載入…':upcoming?upcoming.event.title:'今天沒有接下來的行程'}</h2><p>{upcoming?fmt(upcoming.start)+' – '+fmt(upcoming.end):'可安排新的行程或專注處理待辦。'}</p></div><Link to={'/calendar?view=day&date='+day} aria-label="查看今日行程"><ArrowRight size={24}/></Link></section>}
 <div className="quick-actions"><Link to={"/calendar?view=day&date="+day+"&new=1"}><CalendarPlus/>新增行程</Link><Link to="/tasks?filter=today&new=1"><ListTodo/>新增待辦</Link><Link to="/notices#new-alarm"><AlarmClock/>設定鬧鐘</Link><Link to="/assistant"><Sparkles/>一句話交辦</Link></div>
 <div className="metrics today-metrics">{[{label:'今日行程',v:stats?.occurrences.length,to:'/calendar?view=day&date='+day,icon:CalendarDays,theme:'schedule'},{label:'今日待辦',v:s?tasks.length:null,to:'/tasks?filter=today',icon:ListTodo,theme:'tasks'},{label:'重要急件',v:s?tasks.filter(t=>priority(t)==='P1').length:null,to:'/tasks?filter=today&priority=P1',icon:Flag,theme:'urgent'},{label:'到期提醒',v:due,to:'/notices#due-reminders',icon:AlarmClock,theme:'reminder'}].map(m=><Link key={m.label} to={m.to} className={'panel metric metric-link '+m.theme}><span><m.icon size={16}/>{m.label}</span><strong>{m.v??'—'}</strong><ArrowRight className="metric-arrow" size={17}/></Link>)}</div>
 <Link className="life-entry" to="/life"><CloudSun size={20}/><span>生活資訊 <small>天氣・放假日・換算</small></span><ArrowRight size={18}/></Link>
 <div className="personal-grid">{order.map(k=><div className="personal-panel" key={k}>{panels[k]}</div>)}</div>
 {guide&&(guide.status==='new'||guide.status==='in_progress')&&<section className="welcome-guide panel"><div><h2>第一次使用？</h2><p>四步完成基本設定與資料保護。</p></div><ActionLink to="/guide">開始使用導引</ActionLink></section>}
 {!configured&&<details className="advanced-fields"><summary>更多今日資訊</summary><div className="personal-grid">{p.home.filter(k=>!primary.some(x=>x===k)).map(k=><div className="personal-panel" key={k}>{panels[k]}</div>)}</div><ActionLink to="/personal">設定個人化首頁</ActionLink></details>}</>}</div>
}

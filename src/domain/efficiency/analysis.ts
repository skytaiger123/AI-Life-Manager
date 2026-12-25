import type {PlanInput,PlanRow,Slot} from '../planning/planner'
import {buildDayPlan,marker} from '../planning/planner'
import {dateInZone,dayStart,expand,localInstant} from '../calendar/engine'
import {addDays,isDateOnly,movePeriod,startOfWeek} from '../../shared/time/date'
import {deadline,taskDate,ranked} from '../productivity/logic'
import {readTracking} from './tracking'
export type Period='week'|'month'
const minute=60000
export function bounds(day:string,period:Period){
 if(!isDateOnly(day)||!['week','month'].includes(period))throw Error('期間無效')
 const from=period==='week'?startOfWeek(day):day.slice(0,7)+'-01',to=period==='week'?addDays(from,7):movePeriod(from,'month',1)
 return {from,to}
}
function union(xs:Slot[],a:number,b:number){
 let end=a,total=0
 for(const x of xs.map(x=>({start:Math.max(a,x.start),end:Math.min(b,x.end)})).filter(x=>x.start<x.end).sort((x,y)=>x.start-y.start)){
  total+=Math.max(0,x.end-Math.max(end,x.start));end=Math.max(end,x.end)
 }
 return Math.round(total/minute)
}
export function analyze(s:PlanInput,day:string,period:Period,now=Date.now()){
 const {from,to}=bounds(day,period),zone=s.settings.timeZone,today=dateInZone(new Date(now).toISOString(),zone),a=Date.parse(dayStart(from,zone)),b=Date.parse(dayStart(to,zone))
 const occurrences=expand(s.events,s.exceptions,from,to,zone)
 const busy=occurrences.filter(o=>o.event.availability==='busy'),timed=busy.filter(o=>o.event.timing.kind==='timed'),focus=timed.filter(o=>o.event.description.startsWith('ALM_FOCUS_TASK:'))
 const days=[]
 for(let d=from;d<to;d=addDays(d,1)){
  const start=Date.parse(dayStart(d,zone)),end=Date.parse(dayStart(addDays(d,1),zone)),work=s.settings.workDays.includes((new Date(d+'T00:00Z').getUTCDay()+6)%7)
  const ws=Date.parse(localInstant(d+'T'+s.settings.workStartLocal,zone,true)),we=Date.parse(localInstant(d+'T'+s.settings.workEndLocal,zone,true))
  const capacity=work?Math.round((we-ws)/minute):0,occupied=work?union(busy,ws,we):0
  days.push({day:d,capacity,occupied,scheduled:union(timed,start,end),focus:union(focus,start,end),free:capacity-occupied})
 }
 const totals=days.reduce((acc,d)=>({capacity:acc.capacity+d.capacity,occupied:acc.occupied+d.occupied,scheduled:acc.scheduled+d.scheduled,focus:acc.focus+d.focus,free:acc.free+d.free}),{capacity:0,occupied:0,scheduled:0,focus:0,free:0})
 const selected=s.tasks.filter(t=>{const due=taskDate(t,zone),c=t.completedAt?Date.parse(t.completedAt):Infinity;return (!!due&&due>=from&&due<to)||(c>=a&&c<b&&c<=now)})
 const done=selected.filter(t=>t.status==='done'&&t.completedAt&&Date.parse(t.completedAt)<b&&Date.parse(t.completedAt)<=now).length
 const overdue=s.tasks.filter(t=>t.status!=='done'&&deadline(t)<=now).length
 const tracking=readTracking(s.settings.reportPreferences)
 const habits=tracking.habits.map(h=>{let eligible=0,checked=0;const set=new Set(h.days);for(let d=from;d<to&&d<=today;d=addDays(d,1)){if(d<h.start||(h.archivedOn&&d>h.archivedOn))continue;eligible++;if(set.has(d))checked++}return {id:h.id,title:h.title,eligible,checked,rate:eligible?Math.round(checked/eligible*100):null}}).filter(h=>h.eligible)
 const rate=selected.length?Math.round(done/selected.length*100):null,load=totals.capacity?Math.round(totals.occupied/totals.capacity*100):null
 return {from,to,zone,days,totals,rate,load,done,taskCount:selected.length,overdue,eventCount:occurrences.length,habits,goals:tracking.goals.filter(g=>!g.archivedOn),recommendations:[...(load!==null&&load>=85?['工作時段已高度占用，建議保留緩衝及檢查能否調整非緊急事項。']:[]),...(overdue?['目前有逾期任務，先確認期限及優先度。']:[]),...(rate!==null&&rate<50?['檢查任務估時與可用時段，必要時拆小任務。']:[]),...(load===null?['期間無設定工作日，請確認排程偏好。']:[])]}
}
export function buildPeriodPlan(s:PlanInput,day:string,period:Period,now=Date.now(),defaultMinutes=30){
 const {from,to}=bounds(day,period),today=dateInZone(new Date(now).toISOString(),s.settings.timeZone)
 if(to<=today||from>addDays(today,31)||to>addDays(today,63))throw Error('請選本週／本月或未來31天內開始的期間')
 const excluded=new Set<string>(),existing=expand(s.events,s.exceptions,today,to,s.settings.timeZone)
 const markers=new Set(existing.filter(o=>o.end>now).map(o=>o.event.description.split('\n')[0]))
 for(const t of s.tasks)if(t.status!=='done'&&markers.has(marker(t.id)))excluded.add(t.id)
 const simulated=[...s.events]
 const already=excluded.size,rows:PlanRow[]=[],days:{day:string;freeMinutes:number;plannedMinutes:number}[]=[]
 for(let d=from<today?today:from;d<to;d=addDays(d,1)){
  const p=buildDayPlan({...s,events:simulated},d,now,defaultMinutes,62,excluded)
  const picked=p.rows.filter(r=>r.slot).slice(0,100-rows.length)
  for(const r of picked){rows.push(r);excluded.add(r.task.id);simulated.push({id:'preview-'+r.task.id,createdAt:new Date(now).toISOString(),updatedAt:new Date(now).toISOString(),revision:1,title:'專注：'+r.task.title,description:marker(r.task.id),location:'',categoryId:r.task.categoryId,timeZone:s.settings.timeZone,timing:{kind:'timed',startUtc:new Date(r.slot!.start).toISOString(),endUtc:new Date(r.slot!.end).toISOString()},availability:'busy',status:'confirmed',recurrence:null,seriesId:null})}
  days.push({day:d,freeMinutes:p.freeMinutes,plannedMinutes:picked.reduce((n,r)=>n+r.minutes,0)})
 }
 const remaining=ranked(s.tasks.filter(t=>t.status!=='done'&&!excluded.has(t.id)),now)
 return {from,to,zone:s.settings.timeZone,rows,days,already,remaining:remaining.slice(0,100),remainingCount:remaining.length}
}

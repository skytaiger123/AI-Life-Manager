import type {CalendarEvent,RecurrenceException,Settings,Task} from '../models'
import {dateInZone,dayStart,expand,localInstant,compare,toLocal} from '../calendar/engine'
import {addDays,isDateOnly} from '../../shared/time/date'
import {deadline,priority,ranked,reason} from '../productivity/logic'
export type PlanInput={events:CalendarEvent[];exceptions:RecurrenceException[];settings:Settings;tasks:Task[]}
export type Slot={start:number;end:number}
export type PlanRow={task:Task;priority:ReturnType<typeof priority>;reason:string;minutes:number;assumed:boolean;slot:Slot|null;note:string}
export const marker=(id:string)=>'ALM_FOCUS_TASK:'+id
const min=60000
const round=(n:number)=>Math.ceil(n/(5*min))*5*min
export const formatSlot=(s:Slot,zone:string)=>toLocal(new Date(s.start).toISOString(),zone).replace('T',' ')+' ～ '+toLocal(new Date(s.end).toISOString(),zone).replace('T',' ')
function merged(slots:Slot[]){const out:Slot[]=[];for(const v of [...slots].sort((a,b)=>a.start-b.start)){if(v.end<=v.start)continue;const last=out.at(-1);if(last&&v.start<=last.end)last.end=Math.max(last.end,v.end);else out.push({...v})}return out}
function gaps(start:number,end:number,blocked:Slot[]){if(end<=start)return [];let cursor=start;const free:Slot[]=[];for(const b of merged(blocked)){if(b.end<=cursor)continue;if(b.start>=end)break;if(b.start>cursor)free.push({start:cursor,end:Math.min(b.start,end)});cursor=Math.max(cursor,b.end);if(cursor>=end)break}if(cursor<end)free.push({start:cursor,end});return free}
export function buildDayPlan(s:PlanInput,day:string,now=Date.now(),defaultMinutes=30,horizon=30,excluded=new Set<string>()){
 if(!isDateOnly(day)||!Number.isFinite(now)||!Number.isInteger(defaultMinutes)||defaultMinutes<5||defaultMinutes>480)throw Error('日期或預設時長無效（5–480分鐘）')
 const zone=s.settings.timeZone,today=dateInZone(new Date(now).toISOString(),zone)
 if(day<today||day>addDays(today,horizon))throw Error('請選有效的未來規劃日期')
 const dayEvents=expand(s.events,s.exceptions,day,addDays(day,1),zone)
 // Adjacent days are included when enforcing buffers at workday edges.
 const adjacent=expand(s.events,s.exceptions,addDays(day,-1),addDays(day,2),zone)
 const workDay=s.settings.workDays.includes((new Date(day+'T00:00Z').getUTCDay()+6)%7)
 const start=Math.max(round(now),Date.parse(localInstant(day+'T'+s.settings.workStartLocal,zone,true))),end=Date.parse(localInstant(day+'T'+s.settings.workEndLocal,zone,true))
 const buffer=s.settings.bufferMinutes*min
 const blocked=adjacent.filter(o=>o.event.availability==='busy').map(o=>({start:o.start-buffer,end:o.end+buffer}))
 const free=workDay?gaps(start,end,blocked):[]
 const remaining=free.map(x=>({...x}))
 const open=ranked(s.tasks.filter(t=>t.status!=='done'),now)
 const children=new Set(open.filter(t=>t.parentTaskId).map(t=>t.parentTaskId))
 const linked=new Set(dayEvents.filter(o=>o.event.description.startsWith('ALM_FOCUS_TASK:')).map(o=>o.event.description.split('\n')[0]))
 const rows:PlanRow[]=[]
 for(const t of open.filter(t=>!excluded.has(t.id)).slice(0,100)){
  const minutes=t.estimatedMinutes??defaultMinutes,assumed=t.estimatedMinutes===null
  const d=deadline(t),overdue=d<=now
  const notBefore=t.startDate?Date.parse(dayStart(t.startDate,t.timeZone)):-Infinity
  let slot:Slot|null=null,note=''
  if(linked.has(marker(t.id)))note='當天已有此任務的專注時段'
  else if(children.has(t.id))note='先完成尚未完成的子任務'
  else if(t.dependencyNote?.trim())note='有依賴事項，請人工確認解除'
  else if(!workDay)note='非設定工作日'
  else if(notBefore>=end)note='尚未到任務開始日期'
  else if(!remaining.length)note='當天剩餘可用工作時段不足'
  else if(!overdue&&d<=start)note='規劃日時已超過期限，請改選較早日期'
  else{
   for(let i=0;i<remaining.length;i++){
    const gap=remaining[i],a=round(Math.max(gap.start,notBefore)),b=a+minutes*min
    if(b<=gap.end&&(overdue||b<=d)){
     slot={start:a,end:b}
     // Preserve the unused prefix, and reserve buffer on both sides of this new block.
     const next:Slot[]=[];if(gap.start<a-buffer)next.push({start:gap.start,end:a-buffer});if(b+buffer<gap.end)next.push({start:b+buffer,end:gap.end});remaining.splice(i,1,...next)
     break
    }
   }
   note=slot?(overdue?'已逾期：安排補救時段':'符合優先順序及期限'):'找不到符合時長、開始日期及期限的連續空檔'
  }
  rows.push({task:t,priority:priority(t,now),reason:reason(t,now),minutes,assumed,slot,note})
 }
 let conflicts=0
 for(let i=0;i<dayEvents.length;i++)for(let j=i+1;j<dayEvents.length;j++){if(dayEvents[j].start>=dayEvents[i].end)break;if(compare(dayEvents[i],dayEvents[j],0).some(w=>w.kind==='hard_conflict'))conflicts++}
 const freeMinutes=Math.floor(free.reduce((n,x)=>n+(x.end-x.start)/min,0)),planned=rows.filter(r=>r.slot),plannedMinutes=planned.reduce((n,r)=>n+r.minutes,0)
 return {day,zone,workDay,free,freeMinutes,plannedMinutes,rows,occurrences:dayEvents,conflicts,overdue:open.filter(t=>deadline(t)<=now).length,omitted:Math.max(0,open.length-rows.length),generatedAt:now,defaultMinutes}
}
export type DayPlan=ReturnType<typeof buildDayPlan>

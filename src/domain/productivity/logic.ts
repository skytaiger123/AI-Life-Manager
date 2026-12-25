import {z} from 'zod'
import type {Task,Priority,Settings,CalendarEvent,RecurrenceException} from '../models'
import {addDays,isDateOnly,startOfWeek} from '../../shared/time/date'
import {dateInZone,dayStart,dayRange,expand,localInstant,compare} from '../calendar/engine'
export const uuid=z.string().uuid()
export const utc=z.string().refine(s=>s.endsWith('Z')&&Number.isFinite(Date.parse(s)))
export const date=z.string().refine(isDateOnly)
export const zone=z.string().refine(s=>{try{localInstant('2026-01-01T12:00',s);return true}catch{return false}})
export const version=z.object({id:uuid,createdAt:utc,updatedAt:utc,revision:z.number().int().positive()})
export const taskSchema=version.extend({title:z.string().trim().min(1).max(200),description:z.string().max(5000),categoryId:uuid.nullable(),parentTaskId:uuid.nullable(),status:z.enum(['todo','in_progress','done']),startDate:date.nullable(),dueAtUtc:utc.nullable(),dueDate:date.nullable(),timeZone:zone,importance:z.boolean(),urgency:z.boolean(),priorityOverride:z.enum(['P1','P2','P3','P4']).nullable(),estimatedMinutes:z.number().int().positive().max(525600).nullable(),dependencyNote:z.string().max(500).optional(),completedAt:utc.nullable()}).superRefine((t,c)=>{
 if(t.dueAtUtc&&t.dueDate)c.addIssue({code:'custom',message:'日期與時間期限只能擇一'})
 if((t.status==='done')!==!!t.completedAt)c.addIssue({code:'custom',message:'完成狀態與時間不一致'})
 if(t.startDate&&(t.dueDate??(t.dueAtUtc?dateInZone(t.dueAtUtc,t.timeZone):t.startDate))<t.startDate)c.addIssue({code:'custom',message:'期限不可早於開始日期'})
})
export const ruleSchema=z.object({id:uuid,ownerType:z.enum(['event','task']),ownerId:uuid,offsetMinutes:z.number().int().min(0).max(525600),anchor:z.enum(['start','due']),enabled:z.boolean(),revision:z.number().int().positive()})
export const deliverySchema=z.object({id:uuid,reminderRuleId:uuid,occurrenceKey:z.string().min(1).max(500),dueUtc:utc,status:z.enum(['pending','delivered','dismissed','snoozed']),snoozeUntil:utc.nullable(),handledAt:utc.nullable()}).refine(d=>d.status!=='snoozed'||!!d.snoozeUntil)
export function deadline(t:Task){return t.dueAtUtc?Date.parse(t.dueAtUtc):t.dueDate?Date.parse(dayStart(addDays(t.dueDate,1),t.timeZone)):Infinity}
export function priority(t:Task,now=Date.now()):Priority{const urgent=t.urgency||deadline(t)<=now+86400000;return t.priorityOverride??(t.importance?(urgent?'P1':'P2'):urgent?'P3':'P4')}
export const reason=(t:Task,now=Date.now())=>(t.priorityOverride?'人工覆寫':(t.importance?'重要':'非重要')+' · '+(deadline(t)<=now?'已到期':t.urgency?'手動緊急':deadline(t)<=now+86400000?'24小時內到期':'非緊急'))+(t.estimatedMinutes?' · '+t.estimatedMinutes+' 分鐘':'')+(t.dependencyNote?' · 依賴：'+t.dependencyNote:'')
export function ranked(tasks:Task[],now=Date.now()){return tasks.map(t=>{const due=deadline(t),urgent=t.urgency||due<=now+86400000;return {t,due,p:t.priorityOverride??(t.importance?(urgent?'P1':'P2'):urgent?'P3':'P4')}}).sort((a,b)=>Number(a.t.status==='done')-Number(b.t.status==='done')||a.p.localeCompare(b.p)||(a.due-b.due||0)||a.t.createdAt.localeCompare(b.t.createdAt)||a.t.id.localeCompare(b.t.id)).map(x=>x.t)}
export function taskDate(t:Task,displayZone:string){return t.dueDate??(t.dueAtUtc?dateInZone(t.dueAtUtc,displayZone):null)}
export function filterTasks(tasks:Task[],filter:string,day:string,displayZone:string,now=Date.now()){
 const week=startOfWeek(day),end=addDays(week,7)
 return ranked(tasks.filter(t=>{if(filter==='done')return t.status==='done';if(filter==='all')return true;if(t.status==='done')return false;if(filter==='overdue')return deadline(t)<=now;const d=taskDate(t,displayZone)??t.startDate;return filter==='today'?(!d||d===day||deadline(t)<=now):!!d&&d>=week&&d<end}),now)
}
export function report(events:CalendarEvent[],exceptions:RecurrenceException[],tasks:Task[],settings:Settings,day:string,period:'day'|'week',now=Date.now()){
 const from=period==='week'?startOfWeek(day):day,to=addDays(from,period==='week'?7:1),[a,b]=dayRange(from,to,settings.timeZone)
 const occurrences=expand(events,exceptions,from,to,settings.timeZone)
 const selected=tasks.filter(t=>{const d=taskDate(t,settings.timeZone),c=t.completedAt?Date.parse(t.completedAt):Infinity;return (!!d&&d>=from&&d<to)||(c>=a&&c<b)})
 const done=selected.filter(t=>t.completedAt&&Date.parse(t.completedAt)<b).length
 let conflicts=0;for(let i=0;i<occurrences.length;i++)for(let j=i+1;j<occurrences.length;j++){if(occurrences[j].start>=occurrences[i].end)break;if(compare(occurrences[i],occurrences[j],0).some(w=>w.kind==='hard_conflict'))conflicts++}
 const free:{start:number;end:number}[]=[]
 for(let d=from;d<to;d=addDays(d,1)){if(!settings.workDays.includes((new Date(d+'T00:00Z').getUTCDay()+6)%7))continue;let cursor=Date.parse(localInstant(d+'T'+settings.workStartLocal,settings.timeZone,true));const end=Date.parse(localInstant(d+'T'+settings.workEndLocal,settings.timeZone,true));for(const o of occurrences.filter(o=>o.event.availability==='busy'&&o.end>cursor&&o.start<end)){const s=Math.max(cursor,o.start-settings.bufferMinutes*60000);if(s>cursor)free.push({start:cursor,end:Math.min(s,end)});cursor=Math.max(cursor,o.end+settings.bufferMinutes*60000);if(cursor>=end)break}if(cursor<end)free.push({start:cursor,end})}
 return {from,to,occurrences,tasks:selected,done,rate:selected.length?Math.round(done/selected.length*100):null,overdue:tasks.filter(t=>t.status!=='done'&&deadline(t)<=now).length,conflicts,free,historical:b<=now}
}

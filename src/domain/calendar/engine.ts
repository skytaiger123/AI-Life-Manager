import { Temporal } from '@js-temporal/polyfill'
import type { CalendarEvent, RecurrenceException, Settings, Timing } from '../models'
import { addDays, isDateOnly, startOfWeek } from '../../shared/time/date'

export const DEFAULT_ZONE='Asia/Taipei'
export const instantMs=(v:string)=>Temporal.Instant.from(v).epochMilliseconds
export function toLocal(utc:string,zone:string){return Temporal.Instant.from(utc).toZonedDateTimeISO(zone).toPlainDateTime().toString({smallestUnit:'minute'})}
export function dateInZone(utc:string,zone:string){return toLocal(utc,zone).slice(0,10)}
export function localInstant(local:string,zone:string,series=false){
 const plain=Temporal.PlainDateTime.from(local)
 const early=plain.toZonedDateTime(zone,{disambiguation:'earlier'})
 if(early.toPlainDateTime().equals(plain))return early.toInstant().toString()
 if(!series)throw Error('此時區在指定時刻不存在，請選擇其他時間（夏令時間）')
 return plain.toZonedDateTime(zone,{disambiguation:'compatible'}).toInstant().toString()
}
export function dayStart(date:string,zone:string){return localInstant(date+'T00:00',zone,true)}
export function intervals(timing:Timing,zone:string):[number,number]{
 return timing.kind==='timed'?[instantMs(timing.startUtc),instantMs(timing.endUtc)]:[instantMs(dayStart(timing.startDate,zone)),instantMs(dayStart(timing.endDateExclusive,zone))]
}
export function dayRange(start:string,endExclusive:string,zone=DEFAULT_ZONE):[number,number]{return [instantMs(dayStart(start,zone)),instantMs(dayStart(endExclusive,zone))]}
export const overlaps=(a:[number,number],b:[number,number])=>a[0]<b[1]&&b[0]<a[1]
export type Occurrence={event:CalendarEvent;master:CalendarEvent;key:string;start:number;end:number;shifted:boolean}
export function occurrenceKey(e:CalendarEvent){return e.timing.kind==='allDay'?e.timing.startDate:toLocal(e.timing.startUtc,e.timeZone)+'['+e.timeZone+']'}
function anchorDate(e:CalendarEvent){return e.timing.kind==='allDay'?e.timing.startDate:dateInZone(e.timing.startUtc,e.timeZone)}
function dayDiff(a:string,b:string){return Temporal.PlainDate.from(a).until(Temporal.PlainDate.from(b)).days}
function shiftTiming(e:CalendarEvent,date:string):{timing:Timing;shifted:boolean}{
 if(e.timing.kind==='allDay')return {timing:{kind:'allDay',startDate:date,endDateExclusive:addDays(date,dayDiff(e.timing.startDate,e.timing.endDateExclusive))},shifted:false}
 const oldStart=toLocal(e.timing.startUtc,e.timeZone),oldEnd=toLocal(e.timing.endUtc,e.timeZone)
 const localStart=date+oldStart.slice(10),localEnd=addDays(date,dayDiff(oldStart.slice(0,10),oldEnd.slice(0,10)))+oldEnd.slice(10)
 const startUtc=localInstant(localStart,e.timeZone,true)
 let endUtc=localInstant(localEnd,e.timeZone,true)
 // A skipped start may consume the planned wall-clock interval. Preserve actual duration if so.
 if(instantMs(endUtc)<=instantMs(startUtc))endUtc=Temporal.Instant.fromEpochMilliseconds(instantMs(startUtc)+instantMs(e.timing.endUtc)-instantMs(e.timing.startUtc)).toString()
 return {timing:{kind:'timed',startUtc,endUtc},shifted:toLocal(startUtc,e.timeZone)!==localStart||toLocal(endUtc,e.timeZone)!==localEnd}
}
const originalKey=(e:CalendarEvent,d:string)=>e.timing.kind==='allDay'?d:d+toLocal(e.timing.startUtc,e.timeZone).slice(10)+'['+e.timeZone+']'
export function seriesDateMatches(e:CalendarEvent,d:string){
 const r=e.recurrence;if(!r)return d===anchorDate(e)
 const anchor=anchorDate(e),days=dayDiff(anchor,d)
 if(days<0)return false
 const a=Temporal.PlainDate.from(anchor),b=Temporal.PlainDate.from(d)
 const months=(b.year-a.year)*12+b.month-a.month
 if(r.freq==='daily')return days%r.interval===0
 if(r.freq==='weekly')return dayDiff(startOfWeek(anchor),startOfWeek(d))/7%r.interval===0&&(r.byWeekday?.length?r.byWeekday:[a.dayOfWeek-1]).includes(b.dayOfWeek-1)
 if(r.freq==='monthly')return months%r.interval===0&&a.day===b.day
 return (b.year-a.year)%r.interval===0&&a.month===b.month&&a.day===b.day
}
export function expand(events:CalendarEvent[],exceptions:RecurrenceException[],startDate:string,endDateExclusive:string,zone=DEFAULT_ZONE):Occurrence[]{
 if(!isDateOnly(startDate)||!isDateOnly(endDateExclusive)||dayDiff(startDate,endDateExclusive)<=0||dayDiff(startDate,endDateExclusive)>366)throw Error('請縮小查詢區間（最多366天）')
 const window=dayRange(startDate,endDateExclusive,zone), result:Occurrence[]=[]
 const grouped=new Map<string,Map<string,RecurrenceException>>()
 for(const x of exceptions){let m=grouped.get(x.masterId);if(!m){m=new Map();grouped.set(x.masterId,m)}m.set(x.originalOccurrenceKey,x)}
 for(const master of events){
  if(master.status==='cancelled')continue
  const ex=grouped.get(master.id)
  const used=new Set<string>()
  const push=(event:CalendarEvent,key:string,shifted:boolean)=>{
   used.add(key);const exception=ex?.get(key)
   if(exception?.action==='skip')return
   const actual=exception?.action==='override'?{...event,...exception.overrideFields,id:master.id,recurrence:master.recurrence}:event
   const times=intervals(actual.timing,actual.timeZone)
   if(actual.status==='confirmed'&&overlaps(times,window))result.push({event:actual,master,key,start:times[0],end:times[1],shifted})
  }
  if(!master.recurrence){push(master,occurrenceKey(master),false);continue}
  const r=master.recurrence,a=anchorDate(master)
  const last=addDays(dateInZone(Temporal.Instant.fromEpochMilliseconds(window[1]).toString(),master.timeZone),1)
  // Count rules require counting from the anchor. Skip non-count past days when possible.
  const durationDays=Math.ceil((intervals(master.timing,master.timeZone)[1]-intervals(master.timing,master.timeZone)[0])/86400000)+3
  const near=addDays(dateInZone(Temporal.Instant.fromEpochMilliseconds(window[0]).toString(),master.timeZone),-durationDays)
  let d=r.endMode==='count'?a:(a>near?a:near), count=0, candidates=0, scanned=0
  for(;d<=last;d=addDays(d,1)){
   if(++scanned>200000)throw Error('系列跨度過長，請縮小重複規則')
   if(r.endMode==='until'&&d>r.untilDate!)break
   if(!seriesDateMatches(master,d))continue
   if(r.endMode==='count'&&++count>r.count!)break
   if(d<near)continue
   if(++candidates>1000)throw Error('重複候選過多，請縮小查詢區間')
   const {timing,shifted}=shiftTiming(master,d);push({...master,timing},originalKey(master,d),shifted)
  }
  // Moved exceptions can enter a window from well outside the recurring anchor window.
  for(const x of ex?.values()??[]){if(!used.has(x.originalOccurrenceKey)&&x.action==='override'&&x.overrideFields?.timing)push({...master,...x.overrideFields},x.originalOccurrenceKey,false)}
 }
 return result.sort((a,b)=>a.start-b.start||a.end-b.end||a.event.title.localeCompare(b.event.title))
}
export type Warning={kind:'hard_conflict'|'buffer_warning'|'duplicate_warning';title:string;key:string}
export function compare(a:Occurrence,b:Occurrence,bufferMinutes:number):Warning[]{
 const warnings:Warning[]=[];if(a.master.id===b.master.id&&a.key===b.key)return warnings
 const key=b.master.id+'|'+b.key,title=b.event.title
 if(a.event.title.trim().toLocaleLowerCase()===b.event.title.trim().toLocaleLowerCase()&&a.start===b.start&&a.end===b.end&&a.event.timing.kind===b.event.timing.kind)warnings.push({kind:'duplicate_warning',title,key})
 if(a.event.availability==='busy'&&b.event.availability==='busy'){
  if(overlaps([a.start,a.end],[b.start,b.end]))warnings.push({kind:'hard_conflict',title,key})
  else if(bufferMinutes>0&&Math.max(b.start-a.end,a.start-b.end)<bufferMinutes*60000)warnings.push({kind:'buffer_warning',title,key})
 }
 return warnings
}
export function suggestions(draft:CalendarEvent,existing:Occurrence[],settings:Settings):Timing[]{
 const duration=intervals(draft.timing,draft.timeZone)[1]-intervals(draft.timing,draft.timeZone)[0],result:Timing[]=[]
 const startDate=anchorDate(draft),buffer=settings.bufferMinutes*60000
 const busy=existing.filter(o=>o.event.availability==='busy')
 for(let i=0;i<7&&result.length<3;i++){
  const date=addDays(startDate,i)
  if(draft.timing.kind==='allDay'){
   const timing:Timing={kind:'allDay',startDate:date,endDateExclusive:addDays(date,dayDiff(draft.timing.startDate,draft.timing.endDateExclusive))}
   const [a,b]=intervals(timing,draft.timeZone)
   if(!busy.some(o=>overlaps([a,b],[o.start-buffer,o.end+buffer])))result.push(timing)
   continue
  }
  const weekday=Temporal.PlainDate.from(date).dayOfWeek-1
  if(!settings.workDays.includes(weekday))continue
  const workStart=instantMs(localInstant(date+'T'+settings.workStartLocal,settings.timeZone,true)),workEnd=instantMs(localInstant(date+'T'+settings.workEndLocal,settings.timeZone,true))
  let cursor=workStart
  const blocked=busy.map(o=>[o.start-buffer,o.end+buffer] as [number,number]).filter(t=>t[0]<workEnd&&t[1]>workStart).sort((a,b)=>a[0]-b[0])
  for(const [a,b] of [...blocked,[workEnd,workEnd] as [number,number]]){
   if(cursor+duration<=Math.min(a,workEnd)&&result.length<3){result.push({kind:'timed',startUtc:Temporal.Instant.fromEpochMilliseconds(cursor).toString(),endUtc:Temporal.Instant.fromEpochMilliseconds(cursor+duration).toString()})}
   cursor=Math.max(cursor,b)
  }
 }
 return result
}

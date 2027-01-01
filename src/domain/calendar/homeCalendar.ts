import type {WorkSnapshot} from '../../application/productivity'
import {addDays,monthCells} from '../../shared/time/date'
import {dayRange,expand,overlaps,toLocal,type Occurrence} from './engine'
import {isAlarm} from './alarmMarker'
import {taskDate} from '../productivity/logic'
import type {Task} from '../models'

export type DayAgenda={date:string;events:Occurrence[];alarms:Occurrence[];tasks:Task[]}
export function homeCalendar(s:WorkSnapshot|null,date:string,zone:string):DayAgenda[]{
 const days=monthCells(date).map(date=>({date,events:[],alarms:[],tasks:[]} as DayAgenda))
 if(!s)return days
 const byDay=new Map(days.map(d=>[d.date,d]))
 const occurrences=expand(s.events,s.exceptions,days[0].date,addDays(days[days.length-1].date,1),zone)
 for(const d of days){
  const range=dayRange(d.date,addDays(d.date,1),zone)
  for(const o of occurrences){
   // A one-minute alarm crossing midnight belongs only to its ringing date.
   if(isAlarm(o.master)){if(o.start>=range[0]&&o.start<range[1])d.alarms.push(o)}
   else if(overlaps([o.start,o.end],range))d.events.push(o)
  }
 }
 for(const t of s.tasks){const due=taskDate(t,zone);if(due)byDay.get(due)?.tasks.push(t)}
 return days
}
export function defaultAlarmTime(date:string|null,zone:string,now=Date.now()){
 const upcoming=toLocal(new Date(now+600000).toISOString(),zone)
 if(!date||upcoming.slice(0,10)===date)return upcoming
 return date+'T'+(toLocal(new Date(now).toISOString(),zone).slice(0,10)===date?'23:59':'09:00')
}

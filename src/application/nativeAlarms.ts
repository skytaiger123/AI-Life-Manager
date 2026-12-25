import type {WorkSnapshot} from './productivity'
import {dateInZone,expand,localInstant,toLocal} from '../domain/calendar/engine'
import {addDays} from '../shared/time/date'
import {isAlarm} from './alarms'
import {priority} from '../domain/productivity/logic'
import {Temporal} from '@js-temporal/polyfill'
export type NativePlan={ruleId:string;title:string;dueUtc:string;repeat:boolean;important:boolean;kind:'alarm'|'event'|'task'}
export function nativePlan(s:WorkSnapshot,ruleId:string,now=Date.now()):NativePlan|null{
 const r=s.rules.find(x=>x.id===ruleId&&x.enabled);if(!r)return null
 const offset=r.offsetMinutes*60000
 if(r.ownerType==='task'){
  const t=s.tasks.find(x=>x.id===r.ownerId)
  if(!t||t.status==='done'||(!t.dueAtUtc&&!t.dueDate))return null
  const due=Date.parse(t.dueAtUtc??localInstant(t.dueDate+'T'+s.settings.allDayReminderLocal,t.timeZone,true))-offset
  return due>now?{ruleId,title:t.title,dueUtc:new Date(due).toISOString(),repeat:false,important: ['P1','P2'].includes(priority(t,now)),kind:'task'}:null
 }
 const e=s.events.find(x=>x.id===r.ownerId&&x.status==='confirmed');if(!e)return null
 const anchor=(event:typeof e)=>Date.parse(event.timing.kind==='timed'?event.timing.startUtc:localInstant(event.timing.startDate+'T'+s.settings.allDayReminderLocal,event.timeZone,true))-offset
 if(!e.recurrence){const due=anchor(e);return due>now?{ruleId,title:e.title,dueUtc:new Date(due).toISOString(),repeat:false,important:isAlarm(e),kind:isAlarm(e)?'alarm':'event'}:null}
 // Bounded next occurrence search, including overrides and exceptions.
 const from=addDays(dateInZone(new Date(now+offset).toISOString(),s.settings.timeZone),-1)
 const occurrence=expand([e],s.exceptions,from,addDays(from,366),s.settings.timeZone)
  .map(o=>({o,due:anchor(o.event)})).filter(x=>x.due>now).sort((a,b)=>a.due-b.due)[0]
 return occurrence?{ruleId,title:occurrence.o.event.title,dueUtc:new Date(occurrence.due).toISOString(),repeat:true,important:isAlarm(e),kind:isAlarm(e)?'alarm':'event'}:null
}
// Native clock apps normally schedule a wall-clock time only. Never round down or
// silently turn a distant date into today's alarm. Ambiguous DST times are excluded.
export function clockHandoff(plan:NativePlan,deviceZone:string,now=Date.now()){
 const due=Date.parse(plan.dueUtc),rounded=Math.ceil(due/60000)*60000
 const local=toLocal(new Date(rounded).toISOString(),deviceZone),current=toLocal(new Date(now).toISOString(),deviceZone)
 const clock=local.slice(11,16)
 let next=current.slice(0,10)+'T'+clock
 if(next<=current)next=addDays(current.slice(0,10),1)+'T'+clock
 let supported=false
 try{supported=due>now&&rounded>now&&Temporal.PlainDateTime.from(next).toZonedDateTime(deviceZone,{disambiguation:'reject'}).epochMilliseconds===rounded}catch{/* ambiguous/nonexistent clock time */}
 const title=Array.from(plan.title,c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127?' ':c).join('').trim()
 return {supported,local,clock,rounded,title,deviceZone,roundedUp:rounded!==due}
}
export const SHORTCUT_NAME='AI人生事務管家鬧鐘'
export function shortcutUrl(plan:NativePlan,deviceZone:string,now=Date.now()){
 const h=clockHandoff(plan,deviceZone,now);if(!h.supported)return null
 // Fixed shortcut name and only plain text input. No callback claims.
 return 'shortcuts://run-shortcut?name='+encodeURIComponent(SHORTCUT_NAME)+'&input=text&text='+encodeURIComponent(h.clock+'\n'+h.title+'\n'+h.local.replace('T',' ')+' '+deviceZone)
}
export function handoffPayload(plan:NativePlan,deviceZone:string,now=Date.now()){
 const h=clockHandoff(plan,deviceZone,now)
 return JSON.stringify({format:'alm-native-alarm-v1',title:h.title,atUtc:new Date(h.rounded).toISOString(),zone:deviceZone},null,2)
}
export function handoffText(plan:NativePlan,deviceZone:string,now=Date.now()){
 const h=clockHandoff(plan,deviceZone,now)
 return '鬧鐘：'+h.title+'\n日期時間：'+h.local.replace('T',' ')+'（'+deviceZone+'）\n僅本次；請在手機時鐘確認日期、時間及鈴聲。'
}

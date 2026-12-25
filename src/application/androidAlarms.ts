import type {WorkSnapshot} from './productivity'
import {dateInZone,expand,localInstant} from '../domain/calendar/engine'
import {addDays} from '../shared/time/date'
export const MAX_NATIVE_ALARMS=2000
export const NATIVE_DAYS=90
export type AndroidEntry={id:string;title:string;at:number}
export type AndroidQueue={format:'alm-android-queue-v1';until:number;omitted:number;entries:AndroidEntry[]}
export type AndroidStatus={enabled:boolean;exact:boolean;notifications:boolean;channel:boolean;queued:number;scheduledAt:number;until:number;omitted:number;error:string;testAt:number;lastSignal?:string;lastSignalAt?:number}
interface AndroidBridge {status():string;enable(queue:string):string;replace(queue:string):string;disable():string;requestExact():void;requestNotifications():void;openNotificationSettings():void;test():string;stop():void;saveDocument(id:string,name:string,type:string,content:string):void}
export function androidBridge(){return typeof window==='undefined'?undefined:(window as Window&{ALMAndroid?:AndroidBridge}).ALMAndroid}
export function androidStatus():AndroidStatus|null{try{const b=androidBridge();return b?JSON.parse(b.status()) as AndroidStatus:null}catch{return null}}
export function buildAndroidQueue(s:WorkSnapshot,now=Date.now()):AndroidQueue{
 const until=now+NATIVE_DAYS*86400000,earliest=now-120000,entries:AndroidEntry[]=[]
 const events=new Map(s.events.map(e=>[e.id,e])),tasks=new Map(s.tasks.map(t=>[t.id,t])),deliveries=new Map(s.deliveries.map(d=>[d.reminderRuleId+'|'+d.occurrenceKey,d]))
 for(const r of s.rules){
  if(!r.enabled)continue
  const offset=r.offsetMinutes*60000
  const add=(key:string,anchor:number,title:string)=>{
   let at=anchor-offset
   const d=deliveries.get(r.id+'|'+key)
   if(d?.status==='dismissed')return
   if(d?.status==='snoozed'&&d.snoozeUntil)at=Date.parse(d.snoozeUntil)
   if(!Number.isFinite(at)||at<earliest||at>until)return
   const clean=Array.from(title,c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127?' ':c).join('').trim().slice(0,200)
   entries.push({id:r.id+'|'+key+'|'+at,title:clean||'事務提醒',at})
  }
  if(r.ownerType==='task'){
   const t=tasks.get(r.ownerId);if(!t||t.status==='done'||(!t.dueDate&&!t.dueAtUtc))continue
   const at=Date.parse(t.dueAtUtc??localInstant(t.dueDate+'T'+s.settings.allDayReminderLocal,t.timeZone,true))
   add(t.id+'|'+at,at,t.title)
  }else{
   const e=events.get(r.ownerId);if(!e||e.status!=='confirmed')continue
   const anchor=(event:typeof e)=>Date.parse(event.timing.kind==='timed'?event.timing.startUtc:localInstant(event.timing.startDate+'T'+s.settings.allDayReminderLocal,event.timeZone,true))
   if(!e.recurrence){const at=anchor(e);add(e.id+'|'+at,at,e.title)}
   else{
    const from=addDays(dateInZone(new Date(now+offset).toISOString(),s.settings.timeZone),-2)
    const to=addDays(dateInZone(new Date(until+offset).toISOString(),s.settings.timeZone),2)
    for(const o of expand([e],s.exceptions,from,to,s.settings.timeZone)){const at=anchor(o.event);add(o.key+'|'+at,at,o.event.title)}
   }
  }
 }
 const unique=[...new Map(entries.map(e=>[e.id,e])).values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))
 return {format:'alm-android-queue-v1',until,omitted:Math.max(0,unique.length-MAX_NATIVE_ALARMS),entries:unique.slice(0,MAX_NATIVE_ALARMS)}
}
export function androidReady(){const s=androidStatus();return !!(s?.enabled&&s.exact&&s.notifications&&s.channel&&!s.error)}

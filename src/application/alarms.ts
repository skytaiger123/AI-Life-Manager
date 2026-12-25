import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,newEvent,freshId} from './calendarService'
import {validateEvent} from '../shared/validation/calendar'
import {ruleSchema} from '../domain/productivity/logic'
import {localInstant} from '../domain/calendar/engine'
import type {CalendarEvent,RecurrenceRule} from '../domain/models'
export const ALARM_MARKER='[ALM_ALARM_V1]'
export const isAlarm=(e:CalendarEvent)=>e.description===ALARM_MARKER
export type AlarmInput={title:string;zone:string;kind:'once'|'daily'|'weekdays'|'weekly'|'timer';local:string;minutes:number}
export class AlarmService{
 constructor(readonly database:LifeDatabase=db){}
 async create(input:AlarmInput,now=Date.now()){
  if(!['once','daily','weekdays','weekly','timer'].includes(input.kind))throw Error('不支援的鬧鐘類型')
  if(input.kind==='timer'&&(!Number.isInteger(input.minutes)||input.minutes<1||input.minutes>1440))throw Error('倒數需為 1–1440 分鐘')
  const start=input.kind==='timer'?new Date(now+input.minutes*60000).toISOString():localInstant(input.local,input.zone)
  if(Date.parse(start)<=now)throw Error('請設定未來的時間')
  const day=(new Date(input.local.slice(0,10)+'T00:00Z').getUTCDay()+6)%7
  const recurrence:RecurrenceRule|null=input.kind==='daily'?{freq:'daily',interval:1,endMode:'never'}:input.kind==='weekdays'||input.kind==='weekly'?{freq:'weekly',interval:1,endMode:'never',byWeekday:input.kind==='weekdays'?[0,1,2,3,4]:[day]}:null
  const base=newEvent({kind:'timed',startUtc:start,endUtc:new Date(Date.parse(start)+60000).toISOString()},input.zone)
  const event=validateEvent({...base,title:input.title.trim(),description:ALARM_MARKER,availability:'free',recurrence,seriesId:recurrence?base.id:null})
  const d=this.database,c=new CalendarService(d)
  await c.initialize()
  await d.transaction('rw',d.events,d.reminderRules,d.activityLogs,async()=>{
   await d.events.add(event)
   await d.reminderRules.add(ruleSchema.parse({id:freshId(),ownerType:'event',ownerId:event.id,offsetMinutes:0,anchor:'start',enabled:true,revision:1}))
   await c.log('新增鬧鐘','event',event.id)
  })
  return event
 }
 async toggle(id:string,enabled:boolean){
  const d=this.database
  await d.transaction('rw',d.events,d.reminderRules,d.deliveries,async()=>{
   const e=await d.events.get(id);if(!e||!isAlarm(e))throw Error('鬧鐘不存在')
   const rows=await d.reminderRules.where('[ownerType+ownerId]').equals(['event',id]).toArray()
   for(const r of rows){
    await d.reminderRules.put({...r,enabled,revision:r.revision+1})
    if(!enabled)await d.deliveries.where('reminderRuleId').equals(r.id).filter(x=>x.status!=='dismissed').delete()
   }
  })
 }
}
export const alarms=new AlarmService()

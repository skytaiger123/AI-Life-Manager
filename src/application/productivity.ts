import {liveQuery} from 'dexie'
import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,freshId,type Snapshot} from './calendarService'
import {DEFAULT_SETTINGS,type Task,type ReminderRule,type ReminderDelivery} from '../domain/models'
import {taskSchema,ruleSchema} from '../domain/productivity/logic'
import {addDays} from '../shared/time/date'
import {dateInZone,expand,localInstant} from '../domain/calendar/engine'
const stamp=()=>new Date().toISOString()
export function newTask(zone:string):Task{return {id:freshId(),createdAt:stamp(),updatedAt:stamp(),revision:1,title:'',description:'',categoryId:null,parentTaskId:null,status:'todo',startDate:null,dueAtUtc:null,dueDate:null,timeZone:zone,importance:false,urgency:false,priorityOverride:null,estimatedMinutes:null,completedAt:null}}
export interface WorkSnapshot extends Snapshot{tasks:Task[];rules:ReminderRule[];deliveries:ReminderDelivery[]}
export class ProductivityService{
 readonly calendar:CalendarService
 constructor(readonly database:LifeDatabase=db){this.calendar=new CalendarService(database)}
 async initialize(){await this.calendar.initialize()}
 async snapshot():Promise<WorkSnapshot>{const d=this.database;return d.transaction('r',[d.events,d.exceptions,d.categories,d.settings,d.tasks,d.reminderRules,d.deliveries],async()=>({...await this.calendar.snapshot(),tasks:await d.tasks.toArray(),rules:await d.reminderRules.toArray(),deliveries:await d.deliveries.toArray()}))}
 subscribe(next:(s:WorkSnapshot)=>void,error:(e:unknown)=>void){return liveQuery(()=>this.snapshot()).subscribe({next,error})}
 async saveTask(input:Task,create:boolean,confirmChildren=false,reminderOffsets:number[]=[]){const d=this.database;return d.transaction('rw',d.tasks,d.categories,d.activityLogs,d.reminderRules,d.deliveries,async()=>{
  const old=await d.tasks.get(input.id);if(create?!!old:!old||old.revision!==input.revision)throw Error('任務已變更，請重新開啟')
  const t=taskSchema.parse({...input,completedAt:input.status==='done'?(old?.completedAt??stamp()):null,revision:old?old.revision+1:1,updatedAt:stamp()})
  if(t.categoryId&&!await d.categories.get(t.categoryId))throw Error('分類不存在')
  const children=await d.tasks.where('parentTaskId').equals(t.id).toArray()
  if(t.parentTaskId){const p=await d.tasks.get(t.parentTaskId);if(!p||p.id===t.id||p.parentTaskId||children.length)throw Error('子任務只允許一層')}
  if(t.status==='done'&&old?.status!=='done'&&children.some(c=>c.status!=='done')&&!confirmChildren)throw Error('仍有未完成子任務，請勾選確認')
  await d.tasks.put(t)
  if(t.status==='done'||(!t.dueAtUtc&&!t.dueDate)||old&&(old.dueAtUtc!==t.dueAtUtc||old.dueDate!==t.dueDate||old.timeZone!==t.timeZone))await this.clearPending('task',t.id,!t.dueAtUtc&&!t.dueDate)
  if(reminderOffsets.length){if(!create||t.status==='done'||(!t.dueDate&&!t.dueAtUtc))throw Error('設定鬧鐘須有有效任務期限');for(const offset of [...new Set(reminderOffsets)])await d.reminderRules.add(ruleSchema.parse({id:freshId(),ownerType:'task',ownerId:t.id,offsetMinutes:offset,anchor:'due',enabled:true,revision:1}))}
  await this.calendar.log(create?'新增任務':t.status==='done'?'完成任務':old?.status==='done'?'重開任務':'修改任務','task',t.id)
  return t
 })}
 private async clearPending(type:'task'|'event',id:string,removeRules:boolean){const d=this.database;for(const r of await d.reminderRules.where('[ownerType+ownerId]').equals([type,id]).toArray()){if(removeRules){await d.deliveries.where('reminderRuleId').equals(r.id).delete();await d.reminderRules.delete(r.id)}else await d.deliveries.where('reminderRuleId').equals(r.id).filter(x=>x.status!=='dismissed').delete()}}
 async deleteTask(t:Task,confirmed:boolean){const d=this.database;await d.transaction('rw',d.tasks,d.reminderRules,d.deliveries,d.activityLogs,async()=>{if((await d.tasks.get(t.id))?.revision!==t.revision)throw Error('任務已更新');const children=await d.tasks.where('parentTaskId').equals(t.id).toArray();if(children.length&&!confirmed)throw Error('請確認一併刪除子任務');for(const x of [t,...children]){await this.clearPending('task',x.id,true);await d.tasks.delete(x.id);await this.calendar.log('刪除任務','task',x.id)}})}
 async addRule(type:'event'|'task',id:string,offset:number){const d=this.database;await d.transaction('rw',d.tasks,d.events,d.reminderRules,d.activityLogs,async()=>{const owner=type==='task'?await d.tasks.get(id):await d.events.get(id);if(!owner||('dueDate'in owner&&(owner.status==='done'||!owner.dueDate&&!owner.dueAtUtc))||('timing'in owner&&owner.status==='cancelled'))throw Error('須先設定有效期限或行程');const r=ruleSchema.parse({id:freshId(),ownerType:type,ownerId:id,offsetMinutes:offset,anchor:type==='event'?'start':'due',enabled:true,revision:1});if(await d.reminderRules.where('[ownerType+ownerId]').equals([type,id]).filter(x=>x.offsetMinutes===offset).count())throw Error('已存在相同提醒');await d.reminderRules.add(r);await this.calendar.log('新增提醒',type,id)})}
 async removeRule(id:string){const d=this.database;await d.transaction('rw',d.reminderRules,d.deliveries,async()=>{await d.deliveries.where('reminderRuleId').equals(id).delete();await d.reminderRules.delete(id)})}
 async scan(now=Date.now()){const d=this.database;return d.transaction('rw',[d.events,d.tasks,d.exceptions,d.settings,d.reminderRules,d.deliveries],async()=>{
  const s=await d.settings.get('settings')??DEFAULT_SETTINGS, rules=await d.reminderRules.toArray(), events=await d.events.toArray(),tasks=await d.tasks.toArray(),exceptions=await d.exceptions.toArray(),existing=await d.deliveries.toArray()
  const eventById=new Map(events.map(e=>[e.id,e])),taskById=new Map(tasks.map(t=>[t.id,t])),deliveryByRule=new Map<string,ReminderDelivery[]>(),deliveryByKey=new Map<string,ReminderDelivery>()
  for(const x of existing){const group=deliveryByRule.get(x.reminderRuleId)??[];group.push(x);deliveryByRule.set(x.reminderRuleId,group);deliveryByKey.set(x.reminderRuleId+'|'+x.occurrenceKey,x)}
  const result:ReminderDelivery[]=[];const today=dateInZone(new Date(now).toISOString(),s.timeZone)
  for(const r of rules.filter(r=>r.enabled)){
   const anchors:{key:string;at:number}[]=[]
   if(r.ownerType==='task'){const t=taskById.get(r.ownerId);if(t&&t.status!=='done'&&(t.dueAtUtc||t.dueDate)){const at=Date.parse(t.dueAtUtc??localInstant(t.dueDate+'T'+s.allDayReminderLocal,t.timeZone,true));anchors.push({key:t.id+'|'+at,at})}}
   else{const e=eventById.get(r.ownerId);if(e&&e.status==='confirmed'){
    if(!e.recurrence){const at=Date.parse(e.timing.kind==='timed'?e.timing.startUtc:localInstant(e.timing.startDate+'T'+s.allDayReminderLocal,e.timeZone,true));anchors.push({key:e.id+'|'+at,at})}
    else{const future=dateInZone(new Date(now+r.offsetMinutes*60000).toISOString(),s.timeZone);const from=addDays(future,-31);for(const o of expand([e],exceptions,from,addDays(future,2),s.timeZone)){const at=o.event.timing.kind==='allDay'?Date.parse(localInstant(o.event.timing.startDate+'T'+s.allDayReminderLocal,o.event.timeZone,true)):o.start;anchors.push({key:o.key+'|'+at,at})}}}}
   const keys=new Set(anchors.map(a=>a.key))
   for(const x of (deliveryByRule.get(r.id)??[]).filter(x=>x.status!=='dismissed'))if(!keys.has(x.occurrenceKey)&&(!eventById.get(r.ownerId)?.recurrence||Date.parse(x.dueUtc)>=Date.parse(localInstant(addDays(today,-30)+'T00:00',s.timeZone,true))))await d.deliveries.delete(x.id)
   for(const a of anchors){const due=a.at-r.offsetMinutes*60000;if(due>now)continue;const old=deliveryByKey.get(r.id+'|'+a.key);if(old){if(old.status==='snoozed'&&Date.parse(old.snoozeUntil!)<=now){const updated={...old,status:'delivered' as const,snoozeUntil:null};await d.deliveries.put(updated);result.push(updated)}continue}const row:ReminderDelivery={id:freshId(),reminderRuleId:r.id,occurrenceKey:a.key,dueUtc:new Date(due).toISOString(),status:'delivered',snoozeUntil:null,handledAt:null};await d.deliveries.add(row);result.push(row)}
  }return result
 })}
 async handle(id:string,minutes:number|null,now=Date.now()){const d=this.database;await d.transaction('rw',d.deliveries,async()=>{const x=await d.deliveries.get(id);if(!x||x.status==='dismissed')throw Error('提醒已處理');if(minutes!==null&&(!Number.isInteger(minutes)||minutes<1||minutes>1440))throw Error('延後時間無效');await d.deliveries.put({...x,status:minutes===null?'dismissed':'snoozed',snoozeUntil:minutes===null?null:new Date(now+minutes*60000).toISOString(),handledAt:minutes===null?new Date(now).toISOString():null})})}
}
export const productivity=new ProductivityService()

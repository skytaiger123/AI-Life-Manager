import {z} from 'zod'
import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,newEvent,freshId} from './calendarService'
import {ProductivityService,newTask} from './productivity'
import type {AssistantDraft,CalendarEvent,Task} from '../domain/models'
import {itemSchema,validateItems,type Item,type Context} from '../domain/assistant/parser'
import {localInstant,intervals,compare,occurrenceKey,type Occurrence} from '../domain/calendar/engine'
const opSchema=z.strictObject({id:z.string().uuid(),item:itemSchema})
type Op=z.infer<typeof opSchema>
export type Draft=AssistantDraft & {revision:number;timeZone:string;previewSignature:string;warnings:string[]}
function fingerprint(v:unknown){return JSON.stringify(v)}
const order=<T extends {id:string}>(a:T[])=>[...a].sort((x,y)=>x.id.localeCompare(y.id))
export class AssistantService{
 readonly calendar:CalendarService
 readonly productivity:ProductivityService
 constructor(readonly database:LifeDatabase=db){this.calendar=new CalendarService(database);this.productivity=new ProductivityService(database)}
 async context(now=new Date().toISOString()):Promise<Context>{await this.calendar.initialize();const s=await this.calendar.snapshot();return {now,timeZone:s.settings.timeZone,categories:s.categories.map(c=>c.name)}}
 private async inspect(ops:Op[],zone:string){
  const s=await this.productivity.snapshot()
  if(s.settings.timeZone!==zone)throw Error('時區設定已變更，請重新解析')
  validateItems(ops.map(x=>x.item),{now:new Date().toISOString(),timeZone:zone,categories:s.categories.map(c=>c.name)})
  const warnings:string[]=[],events:CalendarEvent[]=[],tasks:Task[]=[]
  for(const {id,item:i} of ops){
   if(s.events.some(x=>x.id===id)||s.tasks.some(x=>x.id===id))throw Error('草稿 ID 已存在')
   const categoryId=s.categories.find(c=>c.name===i.category)?.id??null
   if(i.kind==='event'){
    const timing=i.allDay?{kind:'allDay' as const,startDate:i.date!,endDateExclusive:i.endDate!}:{kind:'timed' as const,startUtc:localInstant(i.date+'T'+i.start,zone),endUtc:localInstant(i.endDate+'T'+i.end,zone)}
    const event={...newEvent(timing,zone),id,title:i.title,categoryId};const p=await this.calendar.preview({mode:'create',event})
    for(const w of p.warnings)warnings.push(i.title+'：'+(w.kind==='hard_conflict'?'時間重疊':w.kind==='buffer_warning'?'緩衝不足':'疑似重複')+'／'+w.title)
    const occ=(e:CalendarEvent):Occurrence=>{const [start,end]=intervals(e.timing,zone);return {event:e,master:e,key:occurrenceKey(e),start,end,shifted:false}}
    for(const b of events)for(const w of compare(occ(event),occ(b),s.settings.bufferMinutes))warnings.push(i.title+'：批次內'+(w.kind==='hard_conflict'?'時間重疊':w.kind==='buffer_warning'?'緩衝不足':'疑似重複')+'／'+b.title)
    events.push(event)
   }else{
    const t={...newTask(zone),id,title:i.title,categoryId,importance:i.important,urgency:i.urgent,dueDate:i.start?null:i.date,dueAtUtc:i.start?localInstant(i.date+'T'+i.start,zone):null}
    if([...s.tasks,...tasks].some(x=>x.status!=='done'&&x.title.trim().toLowerCase()===t.title.trim().toLowerCase()&&x.dueDate===t.dueDate&&x.dueAtUtc===t.dueAtUtc))warnings.push(i.title+'：疑似重複待辦')
    tasks.push(t)
   }
  }
  const signature=fingerprint({ops,zone,settings:s.settings,events:order(s.events).map(x=>[x.id,x.revision]),exceptions:order(s.exceptions).map(x=>[x.id,x.revision]),categories:order(s.categories).map(x=>[x.id,x.revision]),tasks:order(s.tasks).map(x=>[x.id,x.revision]),warnings})
  return {warnings,signature,events,tasks}
 }
 async preview(items:Item[],mode:'local'|'ai',zone:string,oldId?:string,now=Date.now()){
  await this.calendar.initialize()
  const d=this.database
  return d.transaction('rw',d.tables,async()=>{
   const parsed=validateItems(items,await this.context(new Date(now).toISOString()))
   const ops=parsed.map(item=>({id:freshId(),item}))
   const checked=await this.inspect(ops,zone)
   if(oldId){const old=await d.drafts.get(oldId);if(!old||old.status!=='proposed')throw Error('原草稿已變更，請重新解析');await d.drafts.put({...old,status:'cancelled'})}
   const draft:Draft={id:freshId(),requestId:freshId(),createdAt:new Date(now).toISOString(),expiresAt:new Date(now+20*60000).toISOString(),mode,status:'proposed',validatedOperations:ops,expectedRevisions:{},warningCodes:checked.warnings.map(()=>'warning'),resultIds:[],revision:1,timeZone:zone,previewSignature:checked.signature,warnings:checked.warnings}
   await d.drafts.add(draft)
   return draft
  })
 }
 async cancel(id:string){const d=this.database;await d.transaction('rw',d.drafts,async()=>{const old=await d.drafts.get(id);if(old?.status==='proposed')await d.drafts.put({...old,status:'cancelled'})})}
 async commit(id:string,revision:number,acceptWarnings:boolean,now=Date.now()){
  const d=this.database;await this.calendar.initialize()
  return d.transaction('rw',d.tables,async()=>{
   const draft=await d.drafts.get(id) as Draft|undefined
   if(!draft||draft.revision!==revision)throw Error('草稿已失效，請重新預覽')
   if(draft.status==='confirmed')return draft.resultIds // durable idempotent result
   if(draft.status!=='proposed'||Date.parse(draft.expiresAt)<=now)throw Error('草稿已取消或逾期（20分鐘），請重新預覽')
   const ops=z.array(opSchema).min(1).max(20).parse(draft.validatedOperations)
   if(new Set(ops.map(o=>o.id)).size!==ops.length)throw Error('重複草稿 ID')
   const current=await this.inspect(ops,draft.timeZone)
   if(current.signature!==draft.previewSignature)throw Error('資料已變更，請重新預覽')
   if(current.warnings.length&&!acceptWarnings)throw Error('請先確認保留衝突或重複項目')
   for(const e of current.events){const m={mode:'create' as const,event:e};const p=await this.calendar.preview(m);await this.calendar.save(m,p.token,acceptWarnings)}
   for(const t of current.tasks)await this.productivity.saveTask(t,true)
   for(const o of ops)for(const offset of o.item.reminderMinutes)await this.productivity.addRule(o.item.kind,o.id,offset)
   await d.drafts.put({...draft,status:'confirmed',resultIds:ops.map(o=>o.id)})
   return ops.map(o=>o.id)
  })
 }
 async history(){await this.calendar.initialize();const all=await this.database.drafts.orderBy('expiresAt').reverse().limit(20).toArray();return all as Draft[]}
}
export const assistantService=new AssistantService()

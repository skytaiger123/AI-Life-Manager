import { liveQuery } from 'dexie'
import {isAlarm} from '../domain/calendar/alarmMarker'
import type {CalendarEvent, Category, RecurrenceException, Settings, Timing} from '../domain/models'
import {DEFAULT_SETTINGS} from '../domain/models'
import { expand, compare, suggestions, dateInZone, occurrenceKey, intervals, type Occurrence, type Warning } from '../domain/calendar/engine'
import { validateEvent, validateCategory, validateSettings } from '../shared/validation/calendar'
import {ruleSchema} from '../domain/productivity/logic'
import { addDays } from '../shared/time/date'
import { db, LifeDatabase } from '../infrastructure/db/database'

export const freshId=()=>crypto.randomUUID()
const stamp=()=>new Date().toISOString()
const meta=()=>({id:freshId(),createdAt:stamp(),updatedAt:stamp(),revision:1})
export function newEvent(timing:Timing,zone:string):CalendarEvent{return {...meta(),title:'',description:'',location:'',categoryId:null,timeZone:zone,timing,availability:'busy',status:'confirmed',seriesId:null,recurrence:null}}
const DEFAULT_CATEGORIES=[['工作','#326BCA'],['會議','#B33A51'],['私人','#258065'],['家庭','#AA6A24'],['學習','#8055B7'],['健康','#AE4F81'],['財務','#287D86'],['休閒','#64748B']]
export interface Snapshot{events:CalendarEvent[];categories:Category[];exceptions:RecurrenceException[];settings:Settings}
export interface Mutation {event:CalendarEvent;mode:'create'|'series'|'single';key?:string;exceptionRevision?:number;clearExceptions?:boolean}
export type BulkEventKind='alarm'|'calendar'
export interface BulkRemovalPreview{count:number;token:string}
export interface Preview{warnings:Warning[];alternatives:Timing[];token:string;note:string}
export class CalendarService{
 constructor(private readonly database:LifeDatabase=db){}
 async initialize(){const d=this.database;if(!d.isOpen())await d.open();await d.transaction('rw',d.settings,d.categories,async()=>{
  if(await d.settings.get('settings'))return
  await d.settings.add({...DEFAULT_SETTINGS,schemaVersion:2})
  if(!await d.categories.count())await d.categories.bulkAdd(DEFAULT_CATEGORIES.map(([name,color],sortOrder)=>({...meta(),name,color,hidden:false,sortOrder})))
 })}
 async snapshot():Promise<Snapshot>{const d=this.database;return d.transaction('r',d.events,d.categories,d.exceptions,d.settings,async()=>({events:await d.events.toArray(),categories:(await d.categories.toArray()).sort((a,b)=>a.sortOrder-b.sortOrder),exceptions:await d.exceptions.toArray(),settings:await d.settings.get('settings')??DEFAULT_SETTINGS}))}
 subscribe(next:(snap:Snapshot)=>void,error:(err:unknown)=>void){return liveQuery(()=>this.snapshot()).subscribe({next,error})}
 async log(action:string,entityType:string,entityId:string){const d=this.database;await d.activityLogs.add({id:freshId(),action,entityType,entityId,timestamp:stamp(),correlationId:freshId(),summary:action});const keys=await d.activityLogs.orderBy('timestamp').reverse().offset(100).primaryKeys();await d.activityLogs.bulkDelete(keys)}
 private prepare(m:Mutation,s:Snapshot){
  let e=validateEvent(m.event)
  const old=s.events.find(x=>x.id===e.id)
  if(m.mode==='create'){if(old)throw Error('此行程已儲存，請重新整理');e={...e,revision:1,seriesId:e.recurrence?e.id:null}}
  else{
   if(!old||old.revision!==e.revision)throw Error('行程已被其他操作更新，請取消後重新開啟')
   if(m.mode==='single'){if(!old.recurrence||!m.key)throw Error('不是重複行程');const current=s.exceptions.find(x=>x.masterId===e.id&&x.originalOccurrenceKey===m.key);if((current?.revision??0)!==(m.exceptionRevision??0))throw Error('例外行程已更新，請重開');e={...e,recurrence:old.recurrence,seriesId:old.seriesId}}
   if(m.mode==='series'&&s.exceptions.some(x=>x.masterId===e.id)&&JSON.stringify([old.timing,old.timeZone,old.recurrence])!==JSON.stringify([e.timing,e.timeZone,e.recurrence])&&!m.clearExceptions)throw Error('系列包含單次例外。變更時程或規則前請確認清除既有例外，或取消操作。')
  }
  if(e.categoryId&&!s.categories.some(c=>c.id===e.categoryId))throw Error('分類已不存在')
  return e
 }
 private inspect(m:Mutation,s:Snapshot):Preview{
  const e=this.prepare(m,s)
  const zone=s.settings.timeZone,anchor=e.timing.kind==='allDay'?e.timing.startDate:dateInZone(e.timing.startUtc,zone)
  const [start,end]=intervals(e.timing,e.timeZone)
  const span=Math.ceil((end-start)/86400000)+3
  const from=addDays(anchor,-1),to=addDays(from,Math.min(366,e.recurrence&&m.mode!=='single'?366:Math.max(span+1,9)))
  const exceptions=m.clearExceptions?s.exceptions.filter(x=>x.masterId!==e.id):s.exceptions
  const others=s.events.filter(x=>m.mode==='single'||x.id!==e.id)
  let existing=expand(others,exceptions,from,to,zone)
  let proposals:Occurrence[]
  if(m.mode==='single'){existing=existing.filter(x=>!(x.master.id===e.id&&x.key===m.key));proposals=[{event:e,master:e,key:m.key!,start,end,shifted:false}]}
  else proposals=expand([e],exceptions,from,to,zone)
  const map=new Map<string,Warning>()
  for(let i=0;i<proposals.length;i++){
   for(const b of [...existing,...proposals.slice(0,i)])for(const w of compare(proposals[i],b,s.settings.bufferMinutes))map.set(w.kind+'|'+w.key,w)
  }
  const warnings=[...map.values()].sort((a,b)=>(a.kind+a.key).localeCompare(b.kind+b.key))
  const alternatives=warnings.length&&(m.mode==='single'||!e.recurrence)?suggestions(e,existing,s.settings):[]
  const note=e.recurrence&&m.mode!=='single'?'重複行程衝突預覽範圍為起始日前一天起366天；更遠的重複日期會在瀏覽時再檢查。':'衝突檢查包含全天、跨日、重複及緩衝時間。'
  // Detect intervening edits/creates inside the checked window, settings changes and exception changes.
  const token=JSON.stringify({event:e,mode:m.mode,key:m.key,clear:m.clearExceptions,settings:s.settings,events:s.events.map(x=>[x.id,x.revision]),exceptions:s.exceptions.map(x=>[x.id,x.revision]),warnings})
  return {warnings,alternatives,token,note}
 }
 async preview(m:Mutation){return this.inspect(m,await this.snapshot())}
 async save(m:Mutation,token:string,acceptWarnings:boolean,reminderOffsets:number[]=[]){
  const d=this.database
  return d.transaction('rw',[d.events,d.exceptions,d.categories,d.settings,d.activityLogs,d.reminderRules],async()=>{
   const s=await this.snapshot()
   const current=this.inspect(m,s)
   if(token!==current.token)throw Error('資料已變更，請重新檢查後再確認')
   if(current.warnings.length&&!acceptWarnings)throw Error('請先確認保留衝突或調整時間')
   const e=this.prepare(m,s)
   if(m.mode==='single'){
    const old=s.exceptions.find(x=>x.masterId===e.id&&x.originalOccurrenceKey===m.key)
    const exception:RecurrenceException={...(old??meta()),updatedAt:stamp(),revision:old?old.revision+1:1,masterId:e.id,originalOccurrenceKey:m.key!,action:'override',overrideFields:{title:e.title,description:e.description,location:e.location,categoryId:e.categoryId,timeZone:e.timeZone,timing:e.timing,availability:e.availability,status:e.status}}
    await d.exceptions.put(exception)
   }else{
    if(m.clearExceptions)await d.exceptions.where('masterId').equals(e.id).delete()
    await d.events.put({...e,seriesId:e.recurrence?e.id:null,revision:m.mode==='create'?1:e.revision+1,updatedAt:stamp()})
   }
   if(reminderOffsets.length){if(m.mode!=='create')throw Error('快速提醒僅限新行程');for(const offset of [...new Set(reminderOffsets)])await d.reminderRules.add(ruleSchema.parse({id:freshId(),ownerType:'event',ownerId:e.id,offsetMinutes:offset,anchor:'start',enabled:true,revision:1}))}
   await this.log(m.mode==='create'?'新增':'修改','event',e.id)
  })
 }
 async remove(id:string,revision:number,key?:string,exceptionRevision=0){
  const d=this.database;await d.transaction('rw',d.events,d.exceptions,d.activityLogs,d.reminderRules,d.deliveries,async()=>{
   const master=await d.events.get(id);if(!master||master.revision!==revision)throw Error('行程已變更，請重新開啟')
   if(key&&master.recurrence){
    const old=await d.exceptions.where('[masterId+originalOccurrenceKey]').equals([id,key]).first()
    if((old?.revision??0)!==exceptionRevision)throw Error('單次行程已變更，請重開')
    await d.exceptions.put({...old??meta(),masterId:id,originalOccurrenceKey:key,action:'skip',overrideFields:null,updatedAt:stamp(),revision:old?old.revision+1:1})
   }else{
    await d.events.delete(id);await d.exceptions.where('masterId').equals(id).delete()
    const rules=await d.reminderRules.where('[ownerType+ownerId]').equals(['event',id]).toArray()
    for(const rule of rules){await d.deliveries.where('reminderRuleId').equals(rule.id).delete();await d.reminderRules.delete(rule.id)}
   }
   await this.log('刪除','event',id)
  })
 }
 private async bulkTargets(kind:BulkEventKind){
  if(kind!=='alarm'&&kind!=='calendar')throw Error('不支援的刪除類型')
  const d=this.database,events=(await d.events.toArray()).filter(e=>isAlarm(e)===(kind==='alarm')),ids=events.map(e=>e.id)
  const exceptions=ids.length?await d.exceptions.where('masterId').anyOf(ids).toArray():[]
  const rules=ids.length?await d.reminderRules.where('[ownerType+ownerId]').anyOf(ids.map(id=>['event',id])).toArray():[]
  const revisions=(rows:{id:string;revision:number}[])=>rows.map(r=>[r.id,r.revision]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])))
  return {ids,rules,preview:{count:ids.length,token:JSON.stringify([kind,revisions(events),revisions(exceptions),revisions(rules)])}}
 }
 async previewBulkRemoval(kind:BulkEventKind):Promise<BulkRemovalPreview>{
  const d=this.database
  return d.transaction('r',d.events,d.exceptions,d.reminderRules,async()=>(await this.bulkTargets(kind)).preview)
 }
 async removeAll(kind:BulkEventKind,token:string,confirmation:string){
  if(confirmation!==(kind==='alarm'?'確認':'全部刪除'))throw Error(kind==='alarm'?'請按確認刪除鬧鐘':'請輸入「全部刪除」確認')
  const d=this.database
  return d.transaction('rw',d.events,d.exceptions,d.activityLogs,d.reminderRules,d.deliveries,async()=>{
   const {ids,rules,preview}=await this.bulkTargets(kind)
   if(preview.token!==token)throw Error('資料已變更，請取消後重新確認')
   if(!ids.length)return 0
   await d.events.bulkDelete(ids)
   await d.exceptions.where('masterId').anyOf(ids).delete()
   if(rules.length){
    await d.deliveries.where('reminderRuleId').anyOf(rules.map(r=>r.id)).delete()
    await d.reminderRules.bulkDelete(rules.map(r=>r.id))
   }
   await this.log(kind==='alarm'?'全部刪除鬧鐘':'全部刪除行程','event',kind)
   return ids.length
  })
 }
 async saveCategory(input:{name:string;color:string;hidden:boolean;sortOrder:number},old?:Category){
  const d=this.database
  return d.transaction('rw',d.categories,d.activityLogs,async()=>{
   if(old&&(await d.categories.get(old.id))?.revision!==old.revision)throw Error('分類已更新，請重新開啟')
   const c=validateCategory({...old??meta(),...input,updatedAt:stamp(),revision:old?old.revision+1:1})
   if(await d.categories.filter(x=>x.id!==c.id&&x.name.toLocaleLowerCase()===c.name.toLocaleLowerCase()).count())throw Error('分類名稱已存在')
   await d.categories.put(c);await this.log(old?'修改':'新增','category',c.id)
  })
 }
 async removeCategory(old:Category,replacement:string|null){
  const d=this.database
  await d.transaction('rw',[d.categories,d.events,d.exceptions,d.tasks,d.settings,d.activityLogs],async()=>{
   if((await d.categories.get(old.id))?.revision!==old.revision)throw Error('分類已更新，請重新開啟')
   if(replacement&&(replacement===old.id||!await d.categories.get(replacement)))throw Error('目標分類無效')
   for(const e of await d.events.where('categoryId').equals(old.id).toArray())await d.events.put({...e,categoryId:replacement,updatedAt:stamp(),revision:e.revision+1})
   for(const t of await d.tasks.where('categoryId').equals(old.id).toArray())await d.tasks.put({...t,categoryId:replacement,updatedAt:stamp(),revision:t.revision+1})
   for(const x of await d.exceptions.filter(v=>v.overrideFields?.categoryId===old.id).toArray())await d.exceptions.put({...x,overrideFields:{...x.overrideFields,categoryId:replacement},updatedAt:stamp(),revision:x.revision+1})
   const settings=await d.settings.get('settings');if(settings?.defaultCategoryId===old.id)await d.settings.put({...settings,defaultCategoryId:replacement})
   await d.categories.delete(old.id);await this.log('刪除並重新分配','category',old.id)
  })
 }
 async saveSettings(settings:Settings){const d=this.database;await d.transaction('rw',d.settings,async()=>{const current=await d.settings.get('settings');await d.settings.put(validateSettings({...settings,reportPreferences:current?.reportPreferences??settings.reportPreferences,schemaVersion:2}))})}
 async activity(){return this.database.activityLogs.orderBy('timestamp').reverse().limit(100).toArray()}
}
export const calendarService=new CalendarService()
export function draftFromOccurrence(o:Occurrence,mode:'single'|'series',snapshot:Snapshot):Mutation{
 const exception=snapshot.exceptions.find(x=>x.masterId===o.master.id&&x.originalOccurrenceKey===o.key)
 return {event:{...(mode==='series'?o.master:o.event),revision:o.master.revision},mode,key:mode==='single'?o.key:occurrenceKey(o.master),exceptionRevision:exception?.revision??0}
}

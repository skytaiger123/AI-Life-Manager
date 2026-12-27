import {db,LifeDatabase} from '../infrastructure/db/database'
import {DEFAULT_SETTINGS} from '../domain/models'
import {validateEvent,validateCategory,validateSettings} from '../shared/validation/calendar'
import {taskSchema,ruleSchema,deliverySchema} from '../domain/productivity/logic'
import {settingsSchema,exceptionSchema,logSchema,parseBackup} from './backup'
type Action={table:'events'|'tasks'|'settings'|'deliveries';id:string;field:'categoryId'|'parentTaskId'|'defaultCategoryId'|'create'|'remove'}
type Issue={table:string;id:string;message:string;repairable:boolean}
async function records(d:LifeDatabase){return {events:await d.events.toArray(),tasks:await d.tasks.toArray(),categories:await d.categories.toArray(),exceptions:await d.exceptions.toArray(),reminderRules:await d.reminderRules.toArray(),reminderDeliveries:await d.deliveries.toArray(),settings:await d.settings.toArray(),activityLogs:await d.activityLogs.toArray(),assistantDrafts:await d.drafts.toArray()}}
type Records=Awaited<ReturnType<typeof records>>
const valid=(fn:()=>unknown)=>{try{fn();return true}catch{return false}}
function inspect(r:Records){
 const issues:Issue[]=[],actions:Action[]=[]
 const issue=(table:string,id:string,message:string,action?:Action)=>{issues.push({table,id,message,repairable:!!action});if(action)actions.push(action)}
 const cat=new Set(r.categories.map(x=>x.id)),task=new Map(r.tasks.map(x=>[x.id,x])),event=new Map(r.events.map(x=>[x.id,x])),rules=new Set(r.reminderRules.map(x=>x.id))
 for(const c of r.categories)if(!valid(()=>validateCategory(c)))issue('categories',c.id,'分類格式不正確')
 for(const e of r.events){
  if(!valid(()=>validateEvent(e))){issue('events',e.id,'行程格式無效；保留原始資料');continue}
  if(e.categoryId!==null&&!cat.has(e.categoryId))issue('events',e.id,'分類已不存在；可改為未分類',{table:'events',id:e.id,field:'categoryId'})
  if(e.seriesId!==(e.recurrence?e.id:null))issue('events',e.id,'重複系列識別不符，需人工檢核')
 }
 for(const t of r.tasks){
  if(!taskSchema.safeParse(t).success){issue('tasks',t.id,'任務格式無效；保留原始資料');continue}
  if(t.categoryId!==null&&!cat.has(t.categoryId))issue('tasks',t.id,'分類已不存在；可改為未分類',{table:'tasks',id:t.id,field:'categoryId'})
  if(t.parentTaskId&&(!task.has(t.parentTaskId)||t.parentTaskId===t.id))issue('tasks',t.id,'母任務不存在或自我參照；可解除關聯',{table:'tasks',id:t.id,field:'parentTaskId'})
  else if(t.parentTaskId&&task.get(t.parentTaskId)?.parentTaskId)issue('tasks',t.id,'多層或循環母任務關聯，需人工檢核')
 }
 if(!r.settings.length)issue('settings','settings','缺少設定；可建立預設值',{table:'settings',id:'settings',field:'create'})
 for(const s of r.settings){
  if(!valid(()=>validateSettings(settingsSchema.parse(s)))){issue('settings',s.id,'設定格式無效；保留原始資料');continue}
  if(s.defaultCategoryId!==null&&!cat.has(s.defaultCategoryId))issue('settings',s.id,'預設分類不存在；可改為未分類',{table:'settings',id:'settings',field:'defaultCategoryId'})
 }
 for(const e of r.exceptions)if(!exceptionSchema.safeParse(e).success||!event.get(e.masterId)?.recurrence||e.action==='skip'&&e.overrideFields!==null||e.action==='override'&&(!e.overrideFields||Object.keys(e.overrideFields).some(k=>!['title','description','location','categoryId','timeZone','timing','availability','status'].includes(k))||!valid(()=>validateEvent({...event.get(e.masterId)!,...e.overrideFields}))||!!(e.overrideFields.categoryId&&!cat.has(e.overrideFields.categoryId))))issue('exceptions',e.id,'重複例外格式或母事件不符；保留待人工確認')
 for(const rule of r.reminderRules)if(!ruleSchema.safeParse(rule).success||(rule.ownerType==='event'?rule.anchor!=='start'||!event.has(rule.ownerId):rule.anchor!=='due'||!task.has(rule.ownerId)||!(task.get(rule.ownerId)?.dueAtUtc||task.get(rule.ownerId)?.dueDate)))issue('reminderRules',rule.id,'提醒規則格式或所屬資料不符；保留待人工確認')
 for(const delivery of r.reminderDeliveries){
  if(!deliverySchema.safeParse(delivery).success)issue('deliveries',delivery.id,'提醒紀錄格式無效')
  else if(!rules.has(delivery.reminderRuleId))issue('deliveries',delivery.id,'孤立提醒紀錄；可移除無效衍生資料',{table:'deliveries',id:delivery.id,field:'remove'})
 }
 for(const log of r.activityLogs)if(!logSchema.safeParse(log).success)issue('activityLogs',log.id,'活動紀錄格式無效')
 for(const draft of r.assistantDrafts)if(!draft||!['proposed','confirmed','cancelled','expired'].includes(draft.status)||!Array.isArray(draft.validatedOperations)||!Number.isFinite(Date.parse(draft.expiresAt)))issue('drafts',draft.id,'草稿格式異常；保留供檢查')
 const raw=JSON.stringify({format:'ai-life-manager',schemaVersion:2,appVersion:'1.9.0',exportedAt:new Date().toISOString(),records:r},null,2)
 if(!issues.length&&!valid(()=>parseBackup(raw)))issue('database','—','完整備份驗證未通過；需人工檢查')
 return {issues,actions,signature:JSON.stringify(r),rawBackup:raw,counts:Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v.length]))}
}
export type RepairPlan=ReturnType<typeof inspect>
export class IntegrityService{
 constructor(readonly database:LifeDatabase=db){}
 async preview(){const d=this.database;return d.transaction('r',d.tables,async()=>inspect(await records(d)))}
 async repair(plan:RepairPlan,confirmation:string){
  if(confirmation!=='修復')throw Error('請輸入修復確認')
  const d=this.database
  return d.transaction('rw',d.tables,async()=>{
   const actual=inspect(await records(d));if(actual.signature!==plan.signature)throw Error('資料已變動，請重新檢查及下載備份')
   for(const a of actual.actions){
    const now=new Date().toISOString()
    if(a.table==='events'){const e=(await d.events.get(a.id))!;await d.events.put(validateEvent({...e,categoryId:null,updatedAt:now,revision:e.revision+1}))}
    else if(a.table==='tasks'){const t=(await d.tasks.get(a.id))!;await d.tasks.put(taskSchema.parse({...t,[a.field]:null,updatedAt:now,revision:t.revision+1}))}
    else if(a.table==='settings'){if(a.field==='create')await d.settings.add({...DEFAULT_SETTINGS,schemaVersion:2});else await d.settings.put(validateSettings({...((await d.settings.get('settings'))!),defaultCategoryId:null}))}
    else if(a.table==='deliveries')await d.deliveries.delete(a.id)
   }
   return inspect(await records(d))
  })
 }
}
export const integrityService=new IntegrityService()

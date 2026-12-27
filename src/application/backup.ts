import {z} from 'zod'
import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService} from './calendarService'
import {uuid,utc,version,taskSchema,ruleSchema,deliverySchema,zone} from '../domain/productivity/logic'
import {validateEvent,validateCategory,validateSettings} from '../shared/validation/calendar'
import {type CalendarEvent,type Category,type Settings,type RecurrenceException,type ActivityLog} from '../domain/models'
export const settingsSchema=z.object({id:z.literal('settings'),locale:z.string(),timeZone:zone,weekStartsOn:z.literal('Monday'),workDays:z.array(z.number().int().min(0).max(6)).min(1),workStartLocal:z.string(),workEndLocal:z.string(),bufferMinutes:z.number().int(),defaultCategoryId:uuid.nullable(),defaultReminderOffsets:z.array(z.number().int().min(0).max(525600)),allDayReminderLocal:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),offlineMode:z.boolean(),reportPreferences:z.record(z.string(),z.unknown()),schemaVersion:z.literal(2)})
export const exceptionSchema=version.extend({masterId:uuid,originalOccurrenceKey:z.string().min(1).max(300),action:z.enum(['skip','override']),overrideFields:z.record(z.string(),z.unknown()).nullable()})
export const logSchema=z.object({id:uuid,action:z.string(),entityType:z.string(),entityId:z.string(),timestamp:utc,correlationId:uuid,summary:z.string(),undoPayload:z.unknown().optional()})
const envelope=z.object({format:z.literal('ai-life-manager'),schemaVersion:z.literal(2),exportedAt:utc,appVersion:z.string(),records:z.object({events:z.array(z.unknown()).max(20000),tasks:z.array(taskSchema).max(50000),categories:z.array(z.unknown()).max(1000),exceptions:z.array(exceptionSchema).max(50000),reminderRules:z.array(ruleSchema).max(50000),reminderDeliveries:z.array(deliverySchema).max(100000),settings:z.array(settingsSchema).length(1),activityLogs:z.array(logSchema).max(100),assistantDrafts:z.array(z.unknown()).max(1000)})})
export function parseBackup(text:string){
 if(new TextEncoder().encode(text).length>20*1024*1024)throw Error('備份超過20 MB')
 const b=envelope.parse(JSON.parse(text)),r=b.records
 const major=/^(\d+)\./.exec(b.appVersion);if(major&&Number(major[1])>1)throw Error('備份來自較新主要版本；請使用相容版本還原')
 const events=r.events.map(x=>validateEvent(x as CalendarEvent)),categories=r.categories.map(x=>validateCategory(x as Category)),settings=r.settings.map(x=>validateSettings(x as Settings))
 const ids=(rows:{id:string}[])=>{const set=new Set(rows.map(x=>x.id));if(set.size!==rows.length)throw Error('備份包含重複 ID');return set}
 const eids=ids(events),cids=ids(categories),tids=ids(r.tasks),rids=ids(r.reminderRules);ids(r.exceptions);ids(r.reminderDeliveries);ids(r.activityLogs)
 const eventMap=new Map(events.map(e=>[e.id,e])),taskMap=new Map(r.tasks.map(t=>[t.id,t]));
 const category=(id:string|null)=>{if(id&&!cids.has(id))throw Error('分類參照不存在')}
 for(const e of events){category(e.categoryId);if(e.seriesId!==(e.recurrence?e.id:null))throw Error('系列 ID 無效')}
 for(const t of r.tasks){category(t.categoryId);if(t.parentTaskId&&(!tids.has(t.parentTaskId)||t.parentTaskId===t.id||taskMap.get(t.parentTaskId)?.parentTaskId))throw Error('子任務關聯無效')}
 category(settings[0].defaultCategoryId)
 const keys=new Set<string>();const exceptions:RecurrenceException[]=r.exceptions.map(x=>{const master=eventMap.get(x.masterId);if(!master?.recurrence)throw Error('重複例外沒有母事件');const key=x.masterId+'|'+x.originalOccurrenceKey;if(keys.has(key))throw Error('重複例外鍵');keys.add(key);if(x.action==='skip'){if(x.overrideFields!==null)throw Error('跳過例外不可帶修改');return {...x,overrideFields:null}}if(!x.overrideFields||Object.keys(x.overrideFields).some(k=>!['title','description','location','categoryId','timeZone','timing','availability','status'].includes(k)))throw Error('例外欄位無效');const e=validateEvent({...master,...x.overrideFields});category(e.categoryId);return {...x,overrideFields:{title:e.title,description:e.description,location:e.location,categoryId:e.categoryId,timeZone:e.timeZone,timing:e.timing,availability:e.availability,status:e.status}}})
 for(const rule of r.reminderRules){if(rule.ownerType==='event'?!eids.has(rule.ownerId)||rule.anchor!=='start':!tids.has(rule.ownerId)||rule.anchor!=='due'||!(taskMap.get(rule.ownerId)?.dueDate||taskMap.get(rule.ownerId)?.dueAtUtc))throw Error('提醒參照不存在或期限無效')}
 const dk=new Set<string>();for(const d of r.reminderDeliveries){const key=d.reminderRuleId+'|'+d.occurrenceKey;if(!rids.has(d.reminderRuleId)||dk.has(key))throw Error('提醒紀錄關聯無效');dk.add(key)}
 return {...b,records:{...r,events,categories,settings,exceptions,activityLogs:r.activityLogs as ActivityLog[],assistantDrafts:[]}}
}
async function readRecords(d:LifeDatabase){return {events:await d.events.toArray(),tasks:await d.tasks.toArray(),categories:await d.categories.toArray(),exceptions:await d.exceptions.toArray(),reminderRules:await d.reminderRules.toArray(),reminderDeliveries:await d.deliveries.toArray(),settings:await d.settings.toArray(),activityLogs:await d.activityLogs.toArray(),assistantDrafts:await d.drafts.toArray()}}
export class BackupService{
 constructor(readonly database:LifeDatabase=db){}
 async export(){const d=this.database;await new CalendarService(d).initialize();const raw=await d.transaction('r',d.tables,async()=>JSON.stringify({format:'ai-life-manager',schemaVersion:2,exportedAt:new Date().toISOString(),appVersion:'1.9.2',records:await readRecords(d)}));parseBackup(raw);return raw}
 async signature(){const d=this.database;return d.transaction('r',d.tables,async()=>JSON.stringify(await readRecords(d)))}
 async restore(text:string,confirmation:string,expectedSignature?:string){if(confirmation!=='還原')throw Error('請輸入還原確認');const {records:r}=parseBackup(text),d=this.database;await d.transaction('rw',d.tables,async()=>{if(expectedSignature!==undefined&&JSON.stringify(await readRecords(d))!==expectedSignature)throw Error('本機資料已於預覽後變更，請重新預覽再確認');for(const t of d.tables)await t.clear();await d.events.bulkAdd(r.events);await d.tasks.bulkAdd(r.tasks);await d.categories.bulkAdd(r.categories);await d.exceptions.bulkAdd(r.exceptions);await d.reminderRules.bulkAdd(r.reminderRules);await d.deliveries.bulkAdd(r.reminderDeliveries.filter(x=>x.status==='dismissed'));await d.settings.bulkAdd(r.settings);await d.activityLogs.bulkAdd(r.activityLogs)})}
 async reset(confirmation:string,expectedSignature?:string){if(confirmation!=='清除')throw Error('請輸入清除確認');const d=this.database;await d.transaction('rw',d.tables,async()=>{if(expectedSignature!==undefined&&JSON.stringify(await readRecords(d))!==expectedSignature)throw Error('資料已於清除確認後變更，請重新檢查與備份');for(const t of d.tables)await t.clear();await new CalendarService(d).initialize()})}
}
export const backupService=new BackupService()
// eslint-disable-next-line no-control-regex
export function csv(rows:unknown[][]){return '\ufeff'+rows.map(row=>row.map(v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+\-@]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n')}
const esc=(s:string)=>s.replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll(',','\\,').replace(/\r?\n/g,'\\n')
const dateVal=(s:string)=>s.replaceAll('-','')
const stamp=(s:string)=>new Date(s).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z$/,'Z')
export function ics(events:CalendarEvent[],exceptions:RecurrenceException[]){const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AI Life Manager//Export//ZH-TW','CALSCALE:GREGORIAN'];const omitted:string[]=[];for(const e of events){if(e.status==='cancelled')continue;if(e.recurrence||exceptions.some(x=>x.masterId===e.id)){omitted.push(e.title);continue}lines.push('BEGIN:VEVENT','UID:'+e.id,'DTSTAMP:'+stamp(e.updatedAt),'SUMMARY:'+esc(e.title),'DESCRIPTION:'+esc(e.description),'LOCATION:'+esc(e.location),...(e.timing.kind==='allDay'?['DTSTART;VALUE=DATE:'+dateVal(e.timing.startDate),'DTEND;VALUE=DATE:'+dateVal(e.timing.endDateExclusive)]:['DTSTART:'+stamp(e.timing.startUtc),'DTEND:'+stamp(e.timing.endUtc)]),'END:VEVENT')}lines.push('END:VCALENDAR');const encoder=new TextEncoder();const folded=lines.map(l=>{let result='',size=0;for(const ch of l){const n=encoder.encode(ch).length;if(size+n>75){result+='\r\n ';size=1}result+=ch;size+=n}return result}).join('\r\n')+'\r\n';return {text:folded,omitted}}

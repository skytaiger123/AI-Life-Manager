import Dexie,{type Table} from 'dexie'
import type { CalendarEvent, Category, RecurrenceException, Settings, ActivityLog, Task, ReminderRule, ReminderDelivery, AssistantDraft } from '../../domain/models'
export class LifeDatabase extends Dexie{
 events!:Table<CalendarEvent,string>;categories!:Table<Category,string>;exceptions!:Table<RecurrenceException,string>;settings!:Table<Settings,string>;activityLogs!:Table<ActivityLog,string>;tasks!:Table<Task,string>;reminderRules!:Table<ReminderRule,string>;deliveries!:Table<ReminderDelivery,string>;drafts!:Table<AssistantDraft,string>
 constructor(name='ai-life-manager'){
  super(name)
  this.version(1).stores({events:'id,categoryId,status,timing.startUtc,timing.endUtc,timing.startDate,timing.endDateExclusive',categories:'id,hidden,sortOrder',settings:'id'})
  this.version(2).stores({events:'id,categoryId,status,timing.startUtc,timing.endUtc,timing.startDate,timing.endDateExclusive',categories:'id,hidden,sortOrder',settings:'id',exceptions:'id,masterId,&[masterId+originalOccurrenceKey]',activityLogs:'id,timestamp,correlationId',tasks:'id,status,dueAtUtc,dueDate,categoryId,parentTaskId',reminderRules:'id,[ownerType+ownerId]',deliveries:'id,status,dueUtc,snoozeUntil,&[reminderRuleId+occurrenceKey]',drafts:'id,&requestId,expiresAt'})
 }
}
// Hosted member identity is injected by the authenticated Worker, never a
// client query parameter, browser preference, email or shared invite.
export function memberDatabaseName(scope:string){if(!/^[a-f0-9]{64}$/.test(scope))throw Error('會員身分未驗證');return 'ai-life-manager-member-v1-'+scope}
export const memberScope=import.meta.env.VITE_ALM_HOSTED==='true'?(document.querySelector<HTMLMetaElement>('meta[name="alm-member-scope"]')?.content||''):''
export const GUEST_DATABASE_NAME='ai-life-manager-guest-v1'
export const guestMode=import.meta.env.VITE_ALM_HOSTED==='true'&&document.querySelector<HTMLMetaElement>('meta[name="alm-member-mode"]')?.content==='guest'
export const db=new LifeDatabase(import.meta.env.VITE_ALM_HOSTED==='true'?(guestMode?GUEST_DATABASE_NAME:memberDatabaseName(memberScope)):'ai-life-manager')

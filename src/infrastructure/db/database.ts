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
export const db=new LifeDatabase()

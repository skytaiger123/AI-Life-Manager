/** Stage A type contracts only; runtime validation and persistence follow STEP06. */
export type Id = string
export type DateOnly = string
export type Instant = string
export type Priority = 'P1'|'P2'|'P3'|'P4'
export interface Versioned { id:Id; createdAt:Instant; updatedAt:Instant; revision:number }
export type Timing = {kind:'timed';startUtc:Instant;endUtc:Instant}|{kind:'allDay';startDate:DateOnly;endDateExclusive:DateOnly}
export interface RecurrenceRule {freq:'daily'|'weekly'|'monthly'|'yearly';interval:number;byWeekday?:number[];endMode:'never'|'until'|'count';untilDate?:DateOnly;count?:number}
export interface CalendarEvent extends Versioned {title:string;description:string;location:string;categoryId:Id|null;timeZone:string;timing:Timing;availability:'busy'|'free';status:'confirmed'|'cancelled';recurrence:RecurrenceRule|null;seriesId:Id|null}
export interface RecurrenceException extends Versioned {masterId:Id;originalOccurrenceKey:string;action:'skip'|'override';overrideFields:Partial<CalendarEvent>|null}
export interface Task extends Versioned {title:string;description:string;categoryId:Id|null;parentTaskId:Id|null;status:'todo'|'in_progress'|'done';startDate:DateOnly|null;dueAtUtc:Instant|null;dueDate:DateOnly|null;timeZone:string;importance:boolean;urgency:boolean;priorityOverride:Priority|null;estimatedMinutes:number|null;dependencyNote?:string;completedAt:Instant|null}
export interface Category extends Versioned {name:string;color:string;iconKey?:string;hidden:boolean;sortOrder:number}
export interface ReminderRule {id:Id;ownerType:'event'|'task';ownerId:Id;offsetMinutes:number;anchor:'start'|'due';enabled:boolean;revision:number}
export interface ReminderDelivery {id:Id;reminderRuleId:Id;occurrenceKey:string;dueUtc:Instant;status:'pending'|'delivered'|'dismissed'|'snoozed';snoozeUntil:Instant|null;handledAt:Instant|null}
export interface Settings {id:'settings';locale:string;timeZone:string;weekStartsOn:'Monday';workDays:number[];workStartLocal:string;workEndLocal:string;bufferMinutes:number;defaultCategoryId:Id|null;defaultReminderOffsets:number[];allDayReminderLocal:string;offlineMode:boolean;reportPreferences:Record<string,unknown>;schemaVersion:number}
export interface ActivityLog {id:Id;action:string;entityType:string;entityId:Id;timestamp:Instant;correlationId:Id;summary:string;undoPayload?:unknown}
export interface AssistantDraft {id:Id;requestId:Id;createdAt:Instant;expiresAt:Instant;mode:'local'|'ai';status:'proposed'|'confirmed'|'cancelled'|'expired';validatedOperations:unknown[];expectedRevisions:Record<Id,number>;warningCodes:string[];resultIds:Id[]}
export const DEFAULT_SETTINGS:Settings={id:'settings',locale:'zh-Hant',timeZone:'Asia/Taipei',weekStartsOn:'Monday',workDays:[0,1,2,3,4],workStartLocal:'09:00',workEndLocal:'18:00',bufferMinutes:0,defaultCategoryId:null,defaultReminderOffsets:[30],allDayReminderLocal:'09:00',offlineMode:true,reportPreferences:{},schemaVersion:1}

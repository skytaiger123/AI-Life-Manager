import {readGuide} from '../../domain/release/onboarding'
import {readProfile} from '../../domain/personal/profile'
import {readTracking} from '../../domain/efficiency/tracking'
import { z } from 'zod'
import type {CalendarEvent, Category, Settings} from '../../domain/models'
import { intervals, localInstant } from '../../domain/calendar/engine'
import { isDateOnly } from '../time/date'
const date=z.string().refine(isDateOnly,'日期格式無效')
const instant=z.string().refine(s=>{try{return Number.isFinite(Date.parse(s))&&s.endsWith('Z')}catch{return false}},'UTC 時間無效')
const version=z.object({id:z.string().uuid(),createdAt:instant,updatedAt:instant,revision:z.number().int().positive()})
const recurrence=z.object({freq:z.enum(['daily','weekly','monthly','yearly']),interval:z.number().int().min(1).max(365),byWeekday:z.array(z.number().int().min(0).max(6)).optional(),endMode:z.enum(['never','until','count']),untilDate:date.optional(),count:z.number().int().min(1).max(10000).optional()}).superRefine((r,ctx)=>{
 if(r.endMode==='until'?!r.untilDate||r.count!==undefined:r.endMode==='count'?!r.count||r.untilDate!==undefined:r.untilDate!==undefined||r.count!==undefined)ctx.addIssue({code:'custom',message:'重複結束條件不正確'})
 if(r.freq==='weekly'&&!r.byWeekday?.length)ctx.addIssue({code:'custom',message:'每週重複至少選一天'})
})
const schema=version.extend({title:z.string().trim().min(1,'請填寫標題').max(200),description:z.string().max(5000),location:z.string().max(500),categoryId:z.string().nullable(),timeZone:z.string().min(1),timing:z.discriminatedUnion('kind',[z.object({kind:z.literal('timed'),startUtc:instant,endUtc:instant}),z.object({kind:z.literal('allDay'),startDate:date,endDateExclusive:date})]),availability:z.enum(['busy','free']),status:z.enum(['confirmed','cancelled']),recurrence:recurrence.nullable(),seriesId:z.string().nullable()})
export function validateEvent(event:CalendarEvent):CalendarEvent{
 const parsed=schema.parse(event)
 // validate the IANA time zone even for timed events
 localInstant('2026-01-01T12:00',parsed.timeZone)
 const [start,end]=intervals(parsed.timing,parsed.timeZone)
 if(end<=start)throw Error('結束時間必須晚於開始時間')
 if((end-start)/86400000>366)throw Error('單一行程最多366天')
 const anchor=parsed.timing.kind==='allDay'?parsed.timing.startDate: new Intl.DateTimeFormat('en-CA',{timeZone:parsed.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(parsed.timing.startUtc))
 if(parsed.recurrence?.endMode==='until'&&parsed.recurrence.untilDate!<anchor)throw Error('重複結束日期不得早於開始日期')
 return parsed
}
export function validateCategory(c:Category){return version.extend({name:z.string().trim().min(1).max(40),color:z.string().regex(/^#[\da-fA-F]{6}$/),hidden:z.boolean(),sortOrder:z.number().int(),iconKey:z.string().optional()}).parse(c)}
export function validateSettings(s:Settings){const time=/^([01]\d|2[0-3]):[0-5]\d$/;if(!time.test(s.workStartLocal)||!time.test(s.workEndLocal)||s.workStartLocal>=s.workEndLocal||!Number.isInteger(s.bufferMinutes)||s.bufferMinutes<0||s.bufferMinutes>240||!s.workDays.length||s.workDays.some(d=>d<0||d>6||!Number.isInteger(d)))throw Error('工作時間、日期或緩衝分鐘無效');localInstant('2026-01-01T12:00',s.timeZone);readTracking(s.reportPreferences);readProfile(s.reportPreferences);readGuide(s.reportPreferences);return s}

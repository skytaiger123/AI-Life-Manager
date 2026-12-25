import 'fake-indexeddb/auto'
import {afterEach,beforeEach,test,expect} from 'vitest'
import {LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,newEvent} from './calendarService'
import {AlarmService,isAlarm} from './alarms'
import {ProductivityService,newTask} from './productivity'
import {BackupService,parseBackup} from './backup'
import {localInstant} from '../domain/calendar/engine'
let db:LifeDatabase,a:AlarmService,p:ProductivityService,c:CalendarService
const zone='Asia/Taipei',now=Date.parse('2026-12-25T00:00Z')
beforeEach(async()=>{db=new LifeDatabase('alarm-'+crypto.randomUUID());a=new AlarmService(db);p=new ProductivityService(db);c=new CalendarService(db);await p.initialize()})
afterEach(async()=>{await db.delete()})
test('timer fires once, snoozes and can be dismissed; no busy conflict',async()=>{
 const event=await a.create({title:'專注',zone,kind:'timer',local:'',minutes:5},now)
 expect(isAlarm(event)).toBe(true);expect(event.availability).toBe('free')
 expect(await p.scan(now+299999)).toHaveLength(0)
 const [row]=await p.scan(now+300000);expect(row).toBeDefined();expect(await p.scan(now+300001)).toHaveLength(0)
 await p.handle(row.id,5,now+300000);expect(await p.scan(now+599999)).toHaveLength(0);expect(await p.scan(now+600000)).toHaveLength(1)
 await p.handle(row.id,null,now+600000);expect(await p.scan(now+700000)).toHaveLength(0)
})
test('recurring weekdays skip weekend, daily and weekly persist, backup includes alarm rules',async()=>{
 const base={title:'晨會',zone,local:'2026-12-26T09:00',minutes:5}
 const weekday=await a.create({...base,kind:'weekdays'},now);await a.create({...base,title:'每日',kind:'daily'},now);await a.create({...base,title:'每週',kind:'weekly'},now)
 const sat=await p.scan(Date.parse(localInstant('2026-12-26T09:00',zone)))
 expect(sat).toHaveLength(2);const monday=await p.scan(Date.parse(localInstant('2026-12-28T09:00',zone)));expect(monday.some(x=>x.reminderRuleId!==sat[0].reminderRuleId&&x.reminderRuleId!==sat[1].reminderRuleId)).toBe(true)
 const b=new BackupService(db),raw=await b.export();expect(parseBackup(raw).records.events.filter(isAlarm)).toHaveLength(3);await b.restore(raw,'還原');expect((await p.snapshot()).events.find(e=>e.id===weekday.id)?.recurrence?.byWeekday).toEqual([0,1,2,3,4])
})
test('pause, resume and delete preserve referential integrity',async()=>{
 const e=await a.create({title:'回覆',zone,kind:'timer',local:'',minutes:1},now)
 await a.toggle(e.id,false);expect(await p.scan(now+60000)).toHaveLength(0)
 await a.toggle(e.id,true);expect(await p.scan(now+60000)).toHaveLength(1)
 await c.remove(e.id,e.revision);expect(await db.reminderRules.count()).toBe(0);expect(await db.deliveries.count()).toBe(0)
})
test('invalid alarm and invalid reminder transaction do not save partial data',async()=>{
 await expect(a.create({title:'',zone,kind:'timer',local:'',minutes:1},now)).rejects.toThrow()
 await expect(a.create({title:'過去',zone,kind:'once',local:'2026-12-24T09:00',minutes:0},now)).rejects.toThrow()
 const event={...newEvent({kind:'timed',startUtc:new Date(now+3600000).toISOString(),endUtc:new Date(now+7200000).toISOString()},zone),title:'測試'}
 const m={event,mode:'create' as const},preview=await c.preview(m)
 await expect(c.save(m,preview.token,false,[-1])).rejects.toThrow();expect(await db.events.count()).toBe(0)
 await c.save(m,preview.token,false,[0,15,15]);expect(await db.reminderRules.count()).toBe(2)
 const task={...newTask(zone),title:'交付'}
 await expect(p.saveTask(task,true,false,[0])).rejects.toThrow();expect(await db.tasks.count()).toBe(0)
 await p.saveTask({...task,dueDate:'2026-12-26'},true,false,[0,30]);expect(await db.reminderRules.count()).toBe(4)
})

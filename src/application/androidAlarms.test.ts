import 'fake-indexeddb/auto'
import {test,expect,beforeEach,afterEach} from 'vitest'
import {LifeDatabase} from '../infrastructure/db/database'
import {AlarmService} from './alarms'
import {ProductivityService,newTask} from './productivity'
import {CalendarService} from './calendarService'
import {buildAndroidQueue} from './androidAlarms'
const now=Date.parse('2026-12-25T00:00Z'),zone='Asia/Taipei'
let db:LifeDatabase,a:AlarmService,p:ProductivityService,c:CalendarService
beforeEach(async()=>{db=new LifeDatabase('android-'+crypto.randomUUID());a=new AlarmService(db);p=new ProductivityService(db);c=new CalendarService(db);await p.initialize()})
afterEach(async()=>{await db.delete()})
test('90-day weekly queue respects weekdays; pause and deletion remove all occurrences',async()=>{
 const e=await a.create({title:'晨會',zone,kind:'weekdays',local:'2026-12-26T09:00',minutes:0},now)
 const queue=buildAndroidQueue(await p.snapshot(),now);expect(queue.entries).toHaveLength(63)
 expect(queue.entries[0].at).toBe(Date.parse('2026-12-28T01:00:00Z'))
 await a.toggle(e.id,false);expect(buildAndroidQueue(await p.snapshot(),now).entries).toHaveLength(0)
 await a.toggle(e.id,true);await c.remove(e.id,e.revision);expect(buildAndroidQueue(await p.snapshot(),now).entries).toHaveLength(0)
})
test('date change replaces old due key; completed tasks excluded',async()=>{
 const t={...newTask(zone),title:'交付',dueAtUtc:'2026-12-25T02:00:00Z'}
 await p.saveTask(t,true,false,[30]);let s=await p.snapshot()
 const first=buildAndroidQueue(s,now).entries[0];expect(first.at).toBe(Date.parse('2026-12-25T01:30:00Z'))
 await p.saveTask({...s.tasks[0],dueAtUtc:'2026-12-25T03:00:00Z'},false)
 s=await p.snapshot();const updated=buildAndroidQueue(s,now).entries
 expect(updated).toHaveLength(1);expect(updated[0].id).not.toBe(first.id);expect(updated[0].at).toBe(Date.parse('2026-12-25T02:30:00Z'))
 await p.saveTask({...s.tasks[0],status:'done'},false);expect(buildAndroidQueue(await p.snapshot(),now).entries).toEqual([])
})
test('delivered alarm snoozed updates system key, dismissal removes',async()=>{
 await a.create({title:'倒數',zone,kind:'timer',minutes:1,local:''},now)
 const [row]=await p.scan(now+60000);await p.handle(row.id,5,now+60000)
 const queue=buildAndroidQueue(await p.snapshot(),now+60000)
 expect(queue.entries[0].at).toBe(now+360000)
 await p.handle(row.id,null,now+60000);expect(buildAndroidQueue(await p.snapshot(),now+60000).entries).toEqual([])
})
test('bounded earliest 2000 with omitted count',async()=>{
 const t={...newTask(zone),title:'通知',dueAtUtc:'2026-12-25T02:00:00Z'};await p.saveTask(t,true,false,[0]);const s=await p.snapshot()
 const many={...s,rules:Array.from({length:2005},(_,i)=>({...s.rules[0],id:'rule-'+i}))}
 const q=buildAndroidQueue(many,now);expect(q.entries.length).toBe(2000);expect(q.omitted).toBe(5);expect(q.until).toBe(now+90*86400000)
})

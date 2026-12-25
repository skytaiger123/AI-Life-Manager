import 'fake-indexeddb/auto'
import {test,expect,beforeEach,afterEach} from 'vitest'
import {LifeDatabase} from '../infrastructure/db/database'
import {AlarmService} from './alarms'
import {ProductivityService,newTask} from './productivity'
import {clockHandoff,nativePlan,shortcutUrl,handoffPayload,type NativePlan} from './nativeAlarms'
const now=Date.parse('2026-12-25T00:00Z'),zone='Asia/Taipei'
let db:LifeDatabase,a:AlarmService,p:ProductivityService
beforeEach(async()=>{db=new LifeDatabase('native-'+crypto.randomUUID());a=new AlarmService(db);p=new ProductivityService(db);await p.initialize()})
afterEach(async()=>{await db.delete()})
test('weekday series exports only next occurrence, ignores paused rule',async()=>{
 const e=await a.create({title:'晨會',zone,kind:'weekdays',local:'2026-12-26T09:00',minutes:0},now)
 const s=await p.snapshot(),r=s.rules[0],plan=nativePlan(s,r.id,now)!
 expect(plan.dueUtc).toBe('2026-12-28T01:00:00.000Z');expect(plan.repeat).toBe(true);expect(clockHandoff(plan,zone,now).supported).toBe(false)
 await a.toggle(e.id,false);expect(nativePlan(await p.snapshot(),r.id,now)).toBeNull()
})
test('task offset and completed task',async()=>{
 const t={...newTask(zone),title:'交付',dueAtUtc:'2026-12-25T02:00:00Z',importance:true}
 await p.saveTask(t,true,false,[30]);const s=await p.snapshot()
 const plan=nativePlan(s,s.rules[0].id,now)!
 expect(plan.dueUtc).toBe('2026-12-25T01:30:00.000Z');expect(plan.important).toBe(true)
 expect(nativePlan({...s,tasks:s.tasks.map(x=>({...x,status:'done'}))},s.rules[0].id,now)).toBeNull()
})
const plan:NativePlan={ruleId:'x',title:'開會 & 客戶\nA',dueUtc:'2026-12-25T01:00:22.000Z',repeat:false,important:true,kind:'alarm'}
test('clock uses actual device timezone, rounds up, rejects wrong date or past',()=>{
 const h=clockHandoff(plan,zone,now);expect(h.clock).toBe('09:01');expect(h.supported).toBe(true);expect(h.roundedUp).toBe(true)
 expect(clockHandoff(plan,'UTC',now).clock).toBe('01:01')
 expect(clockHandoff({...plan,dueUtc:'2026-12-26T01:00:00Z'},zone,now).supported).toBe(false)
 expect(clockHandoff(plan,zone,Date.parse(plan.dueUtc)).supported).toBe(false)
 expect(clockHandoff({...plan,dueUtc:'2026-11-01T05:30:00Z'},'America/New_York',Date.parse('2026-11-01T04:00:00Z')).supported).toBe(false)
})
test('shortcut URL encodes only safe single text payload and rejects distant dates',()=>{
 const u=new URL(shortcutUrl(plan,zone,now)!);expect(u.protocol).toBe('shortcuts:');expect(u.searchParams.get('text')).toBe('09:01\n開會 & 客戶 A\n2026-12-25 09:01 Asia/Taipei')
 expect(shortcutUrl({...plan,dueUtc:'2026-12-28T01:00:00Z'},zone,now)).toBeNull()
 const payload=JSON.parse(handoffPayload(plan,zone,now));expect(payload).toEqual({format:'alm-native-alarm-v1',title:'開會 & 客戶 A',atUtc:'2026-12-25T01:01:00.000Z',zone})
})

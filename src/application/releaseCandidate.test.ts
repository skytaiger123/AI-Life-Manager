import 'fake-indexeddb/auto'
import {afterEach,beforeEach,expect,test} from 'vitest'
import {LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,newEvent} from './calendarService'
import {BackupService,parseBackup} from './backup'
import {GuideService} from './guideService'
import {ProductivityService,newTask} from './productivity'
import {readGuide} from '../domain/release/onboarding'
import {deadline,priority,ranked} from '../domain/productivity/logic'
let d:LifeDatabase,b:BackupService,p:ProductivityService,g:GuideService
const zone='Asia/Taipei',now=Date.parse('2026-12-25T00:00Z')
beforeEach(async()=>{d=new LifeDatabase('rc-'+crypto.randomUUID());b=new BackupService(d);p=new ProductivityService(d);g=new GuideService(d);await new CalendarService(d).initialize()})
afterEach(async()=>{await d.delete()})
test('guide defaults, saves and roundtrips without losing other preferences',async()=>{
 const s=(await d.settings.get('settings'))!
 expect(readGuide(s.reportPreferences)).toEqual({step:0,status:'new'})
 await d.settings.put({...s,reportPreferences:{...s.reportPreferences,custom:'kept'}})
 await g.save({step:2,status:'in_progress'});expect(readGuide((await d.settings.get('settings'))!.reportPreferences).step).toBe(2)
 const backup=await b.export();await g.save({step:3,status:'done'});await b.restore(backup,'還原')
 expect((await d.settings.get('settings'))!.reportPreferences).toMatchObject({custom:'kept',onboardingV1:{step:2,status:'in_progress'}})
 await expect(g.save({step:4,status:'done'})).rejects.toThrow()
})
test('v0.9.0 backup and existing IndexedDB schema reopen; rejects future major',async()=>{
 const t=await p.saveTask({...newTask(zone),title:'原資料'},true)
 const original=JSON.parse(await b.export());original.appVersion='0.9.0'
 const name=d.name;d.close();d=new LifeDatabase(name);await d.open();b=new BackupService(d)
 expect(d.verno).toBe(2);expect(await d.tasks.get(t.id)).toEqual(t)
 await b.restore(JSON.stringify(original),'還原');expect(await d.tasks.get(t.id)).toEqual(t)
 original.appVersion='2.0.0';await expect(b.restore(JSON.stringify(original),'還原')).rejects.toThrow('較新主要版本')
 expect(await d.tasks.get(t.id)).toEqual(t)
})
test('stale preview cannot overwrite concurrent task, restore or reset',async()=>{
 const raw=await b.export(),sig=await b.signature()
 const t=await p.saveTask({...newTask(zone),title:'新資料'},true)
 await expect(b.restore(raw,'還原',sig)).rejects.toThrow('變更')
 await expect(b.reset('清除',sig)).rejects.toThrow('變更')
 expect(await d.tasks.get(t.id)).toEqual(t)
})
test('bad guide metadata is refused before modifying data',async()=>{
 const raw=JSON.parse(await b.export());raw.records.settings[0].reportPreferences.onboardingV1={step:9,status:'done'}
 const t=await p.saveTask({...newTask(zone),title:'保留'},true)
 await expect(b.restore(JSON.stringify(raw),'還原')).rejects.toThrow()
 expect(await d.tasks.get(t.id)).toEqual(t)
})
test('optimized ordering matches original comparison',()=>{
 const rows=Array.from({length:150},(_,i)=>({...newTask(zone),title:'T'+i,importance:i%2===0,urgency:i%3===0,dueDate:i%5===0?'2026-12-24':null}))
 const ref=[...rows].sort((a,b)=>Number(a.status==='done')-Number(b.status==='done')||priority(a,now).localeCompare(priority(b,now))||(deadline(a)-deadline(b)||0)||a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))
 expect(ranked(rows,now)).toEqual(ref)
})
test('synthetic load: 5000 tasks, 1000 events, 2000 reminders, dedup and backup roundtrip',async()=>{
 const start=performance.now(),raw=JSON.parse(await b.export())
 const tasks=Array.from({length:5000},(_,i)=>({...newTask(zone),title:'壓測任務 '+i,dueDate:'2026-12-24'}))
 raw.records.tasks=tasks
 raw.records.events=Array.from({length:1000},(_,i)=>({...newEvent({kind:'allDay',startDate:'2026-12-24',endDateExclusive:'2026-12-25'},zone),title:'壓測行程 '+i}))
 raw.records.reminderRules=tasks.slice(0,2000).map(t=>({id:crypto.randomUUID(),ownerType:'task',ownerId:t.id,offsetMinutes:5,anchor:'due',enabled:true,revision:1}))
 await b.restore(JSON.stringify(raw),'還原');const restored=performance.now()
 expect(ranked((await p.snapshot()).tasks,now)).toHaveLength(5000)
 expect(await p.scan(now)).toHaveLength(2000);const scanned=performance.now()
 expect(await p.scan(now)).toHaveLength(0)
 const data=await b.export(),out=parseBackup(data).records
 expect([out.tasks.length,out.events.length,out.reminderRules.length,out.reminderDeliveries.length]).toEqual([5000,1000,2000,2000])
 await b.restore(data,'還原');expect(await d.tasks.count()).toBe(5000);expect(await d.deliveries.count()).toBe(0);expect(await p.scan(now)).toHaveLength(2000)
 console.log('RC synthetic load ms:',{restore:Math.round(restored-start),rankAndScan:Math.round(scanned-restored),total:Math.round(performance.now()-start),backupBytes:new TextEncoder().encode(data).length})
},90000)

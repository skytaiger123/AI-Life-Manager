import 'fake-indexeddb/auto'
import {test,expect,beforeEach,afterEach} from 'vitest'
import {LifeDatabase} from '../infrastructure/db/database'
import {PersonalService} from './personalService'
import {ProductivityService,newTask} from './productivity'
import {TrackingService} from './trackingService'
import {BackupService,parseBackup} from './backup'
import {newEvent} from './calendarService'
import {readProfile,defaults,categoryRole} from '../domain/personal/profile'
import {balance,contextInsight,searchLocal} from '../domain/personal/insights'
import {localInstant} from '../domain/calendar/engine'
const zone='Asia/Taipei',day='2026-12-21',now=Date.parse('2026-12-21T00:00Z')
let d:LifeDatabase,p:PersonalService,w:ProductivityService,t:TrackingService,b:BackupService
beforeEach(async()=>{d=new LifeDatabase('step13-'+crypto.randomUUID());p=new PersonalService(d);w=new ProductivityService(d);t=new TrackingService(d);b=new BackupService(d);await p.calendar.initialize()})
afterEach(async()=>{await d.delete()})
const row=(title:string,start='09:00',end='10:00')=>({title,start,end,categoryId:null})
const event=(title:string,start:string,end:string,categoryId:string|null=null)=>({...newEvent({kind:'timed',startUtc:localInstant(day+'T'+start,zone),endUtc:localInstant(day+'T'+end,zone)},zone),title,categoryId})
test('old profile defaults, preferences persist and preserve tracking plus work settings',async()=>{const stale=(await w.snapshot()).settings;expect(readProfile(stale.reportPreferences)).toEqual(defaults);await t.addHabit('日課',now);await p.savePreferences({mode:'teacher',displayName:'測試老師',focusMinutes:45,home:['tasks','context']});await p.calendar.saveSettings({...stale,bufferMinutes:15});const s=await w.snapshot();expect(readProfile(s.settings.reportPreferences)).toMatchObject({mode:'teacher',focusMinutes:45,home:['tasks','context']});expect(s.settings.reportPreferences.efficiencyV1).toBeTruthy();expect(s.settings.bufferMinutes).toBe(15)})
test('role mapping explicit, automatic and unassigned with invalid ID rejected',async()=>{const s=await w.snapshot(),c=s.categories.find(x=>x.name==='工作')!;expect(categoryRole(readProfile(s.settings.reportPreferences),c)?.id).toBe('work');await p.addRole('教學','work');const pr=readProfile((await w.snapshot()).settings.reportPreferences),id=pr.roles.find(r=>r.name==='教學')!.id;await p.assignCategory(c.id,id);expect(categoryRole(readProfile((await w.snapshot()).settings.reportPreferences),c)?.id).toBe(id);await expect(p.assignCategory(c.id,'missing')).rejects.toThrow();await p.assignCategory(c.id,'unassigned');expect(categoryRole(readProfile((await w.snapshot()).settings.reportPreferences),c)).toBeUndefined();await p.assignCategory(c.id,'auto');expect(categoryRole(readProfile((await w.snapshot()).settings.reportPreferences),c)?.id).toBe('work')})
test('balance disjoint union across overlaps, same-role duplicates, unknown and free',async()=>{const s=await w.snapshot(),work=s.categories.find(c=>c.name==='工作')!.id,life=s.categories.find(c=>c.name==='私人')!.id;s.events=[event('A','09:00','11:00',work),event('B','09:30','10:30',work),event('C','10:00','12:00',life),event('D','12:00','13:00'),{...event('免費','13:00','14:00'),availability:'free'}];const r=balance(s,day);expect(r.totals).toEqual({work:60,life:60,unknown:60,overlap:60});expect(r.total).toBe(240);expect(r.roles.find(x=>x.id==='work')?.minutes).toBe(120)})
test('context distinguishes work time, active busy, next, role recommendation',async()=>{await p.savePreferences({mode:'teacher',displayName:'',focusMinutes:50,home:[]});const s=await w.snapshot();s.events=[event('課程','09:00','10:00'),event('會議','11:00','12:00')];let r=contextInsight(s,Date.parse(localInstant(day+'T09:30',zone)));expect(r.state).toBe('忙碌行程中');expect(r.next?.title).toBe('會議');r=contextInsight(s,Date.parse(localInstant(day+'T10:30',zone)));expect(r.suggestion).toContain('備課');expect(r.focusMinutes).toBe(50);expect(contextInsight(s,Date.parse(localInstant(day+'T20:00',zone))).state).toBe('非設定工作時段')})
test('search across all types, normalization, date range, scope and AND',async()=>{await w.saveTask({...newTask(zone),title:'ＡＢＣ 報告'},true);await t.addGoal('ABC 目標',10,'次',null,now);await t.addHabit('ABC 習慣',now);await p.saveTemplate('ABC 範本',[row('備課')]);await d.events.add(event('ABC 行程','09:00','10:00'));const s=await w.snapshot();expect(searchLocal(s,'abc','all',day).total).toBe(5);expect(searchLocal(s,'ＡＢＣ 報告','task',day).rows[0].kind).toBe('task');expect(searchLocal(s,'abc','event','2026-12-22').total).toBe(0);expect(()=>searchLocal(s,' ','all',day)).toThrow()})
test('template preview read-only, commit all, reject repeated commit and conflict',async()=>{const v=await p.preview(day,[row('早會'),row('回顧','11:00','12:00')],now);expect(v.warnings).toEqual([]);expect(await d.events.count()).toBe(0);expect(await p.commit(v.id,now)).toHaveLength(2);expect(await d.events.count()).toBe(2);await expect(p.commit(v.id,now)).rejects.toThrow();const overlap=await p.preview(day,[row('重疊')],now);expect(overlap.warnings.length).toBeGreaterThan(0);await expect(p.commit(overlap.id,now)).rejects.toThrow();expect(await d.events.count()).toBe(2)})
test('template internal conflicts, stale changes, cancellation and past rejected',async()=>{const c=await p.preview(day,[row('A'),row('B','09:30','10:30')],now);expect(c.warnings.length).toBeGreaterThan(0);await expect(p.commit(c.id,now)).rejects.toThrow();const v=await p.preview(day,[row('C')],now);await p.addRole('自訂','life');await expect(p.commit(v.id,now)).rejects.toThrow();const v2=await p.preview(day,[row('D')],now);p.cancel(v2.id);await expect(p.commit(v2.id,now)).rejects.toThrow();await expect(p.preview('2026-12-20',[row('E')],now)).rejects.toThrow();expect(await d.events.count()).toBe(0)})
test('template atomic rollback if second insert fails',async()=>{const v=await p.preview(day,[row('A'),row('B','11:00','12:00')],now);let n=0;const hook=()=>{if(++n===2)throw Error('simulated error')};d.events.hook('creating',hook);try{await expect(p.commit(v.id,now)).rejects.toThrow();expect(await d.events.count()).toBe(0)}finally{d.events.hook('creating').unsubscribe(hook)}})
test('new profile and templates backup restore, invalid profile rejected, old backup accepted',async()=>{const old=await b.export();expect(parseBackup(old).records.settings[0].reportPreferences).toEqual({});await p.savePreferences({mode:'owner',displayName:'測試',focusMinutes:60,home:['context']});await p.saveTemplate('工作',[row('檢查')]);const text=await b.export(),expected=readProfile((await w.snapshot()).settings.reportPreferences);await b.reset('清除');await b.restore(text,'還原');expect(readProfile((await w.snapshot()).settings.reportPreferences)).toEqual(expected);const bad=JSON.parse(text);bad.records.settings[0].reportPreferences.personalV1.focusMinutes=0;expect(()=>parseBackup(JSON.stringify(bad))).toThrow()})
test('workspace choice persists and does not mutate events, tasks, existing profile or unrelated preferences',async()=>{
 const {readWorkspace,workspaceTasks}=await import('../domain/personal/workspace')
 const before=await w.snapshot();expect(readWorkspace(before.settings.reportPreferences)).toBe('general')
 await p.savePreferences({mode:'owner',displayName:'測試',focusMinutes:25,home:['tasks']})
 expect(readWorkspace((await w.snapshot()).settings.reportPreferences)).toBe('business')
 const task={...newTask(zone),title:'學期報告',dueDate:'2026-12-23'}
 await w.saveTask(task,true)
 await p.saveWorkspace('student')
 let s=await w.snapshot()
 expect(readWorkspace(s.settings.reportPreferences)).toBe('student')
 expect(readProfile(s.settings.reportPreferences)).toMatchObject({mode:'owner',displayName:'測試',focusMinutes:25,home:['tasks']})
 expect(s.tasks.map(t=>t.title)).toEqual(['學期報告'])
 expect(workspaceTasks(s.tasks,day,zone,now).due.map(t=>t.title)).toEqual(['學期報告'])
 await p.saveWorkspace('general');s=await w.snapshot();expect(readWorkspace(s.settings.reportPreferences)).toBe('general')
 expect(s.tasks).toHaveLength(1)
})

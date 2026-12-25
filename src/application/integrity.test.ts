import 'fake-indexeddb/auto'
import {beforeEach,afterEach,it,expect} from 'vitest'
import {LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,newEvent} from './calendarService'
import {newTask} from './productivity'
import {IntegrityService} from './integrity'
let d:LifeDatabase,s:IntegrityService
beforeEach(async()=>{d=new LifeDatabase('step09-'+crypto.randomUUID());s=new IntegrityService(d);await new CalendarService(d).initialize()})
afterEach(async()=>{await d.delete()})
const invalidTask=()=>({...newTask('Asia/Taipei'),title:'任務',categoryId:crypto.randomUUID(),parentTaskId:crypto.randomUUID()})
it('healthy empty initialized DB passes and remains unchanged',async()=>{const p=await s.preview();expect(p.issues).toHaveLength(0);expect(p.actions).toHaveLength(0)})
it('repairs dangling associations and orphan derived delivery without deleting tasks or events',async()=>{
 const t=invalidTask(),e={...newEvent({kind:'allDay',startDate:'2026-12-24',endDateExclusive:'2026-12-25'},'Asia/Taipei'),title:'行程',categoryId:crypto.randomUUID()}
 await d.tasks.add(t);await d.events.add(e)
 await d.deliveries.add({id:crypto.randomUUID(),reminderRuleId:crypto.randomUUID(),occurrenceKey:'test',dueUtc:'2026-12-24T00:00:00Z',status:'pending',snoozeUntil:null,handledAt:null})
 const p=await s.preview();expect(p.actions).toHaveLength(4);expect(JSON.parse(p.rawBackup).records.tasks[0].categoryId).toBe(t.categoryId)
 await expect(s.repair(p,'')).rejects.toThrow();const result=await s.repair(p,'修復')
 expect(result.issues).toHaveLength(0);expect(await d.tasks.get(t.id)).toMatchObject({title:'任務',categoryId:null,parentTaskId:null,revision:t.revision+2});expect(await d.events.get(e.id)).toMatchObject({title:'行程',categoryId:null});expect(await d.deliveries.count()).toBe(0)
})
it('rejects stale preview rather than overwriting concurrent changes',async()=>{const t=invalidTask();await d.tasks.add(t);const p=await s.preview();await d.tasks.update(t.id,{title:'新資料'});await expect(s.repair(p,'修復')).rejects.toThrow('資料已變動');expect(await d.tasks.get(t.id)).toMatchObject({title:'新資料',categoryId:t.categoryId})})
it('rolls back every repair if later write fails',async()=>{const t=invalidTask();await d.tasks.add(t);const p=await s.preview();let count=0;const fail=()=>{if(++count===2)throw Error('mock failure')};d.tasks.hook('updating',fail);try{await expect(s.repair(p,'修復')).rejects.toThrow();expect(await d.tasks.get(t.id)).toEqual(t)}finally{d.tasks.hook('updating').unsubscribe(fail)}})
it('leaves invalid rows and ambiguous nested parent relationships for manual review',async()=>{const t={...invalidTask(),title:''};await d.tasks.add(t);const p=await s.preview();expect(p.issues[0].repairable).toBe(false);expect(p.actions).toHaveLength(0);await s.repair(p,'修復');expect(await d.tasks.get(t.id)).toEqual(t)})
it('can restore missing settings without replacing categories',async()=>{const categories=await d.categories.toArray();await d.settings.clear();const p=await s.preview();expect(p.actions).toHaveLength(1);await s.repair(p,'修復');expect(await d.categories.toArray()).toEqual(categories);expect(await d.settings.get('settings')).toMatchObject({schemaVersion:2})})

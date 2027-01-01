import {describe,it,expect} from 'vitest'
import {homeCalendar,defaultAlarmTime} from './homeCalendar'
import {newEvent} from '../../application/calendarService'
import {newTask,type WorkSnapshot} from '../../application/productivity'
import {DEFAULT_SETTINGS} from '../models'
import {ALARM_MARKER} from './alarmMarker'
import {localInstant} from './engine'
const zone='Asia/Taipei'
const timed=(start:string,end:string)=>({...newEvent({kind:'timed',startUtc:localInstant(start,zone),endUtc:localInstant(end,zone)},zone),title:'測試'})
describe('home month calendar',()=>{
 it('groups cross-midnight events, recurring alarms, and dated tasks without double counting alarms',()=>{
  const event=timed('2028-02-28T22:00','2028-02-29T01:00')
  const alarm={...timed('2028-02-28T23:59','2028-02-29T00:00'),description:ALARM_MARKER,recurrence:{freq:'daily' as const,interval:1,endMode:'count' as const,count:2}}
  const task={...newTask(zone),dueDate:'2028-02-29'}
  const s:WorkSnapshot={events:[event,alarm],exceptions:[],tasks:[task],categories:[],settings:DEFAULT_SETTINGS,rules:[],deliveries:[]}
  const days=homeCalendar(s,'2028-02-01',zone)
  expect(days.length%7).toBe(0)
  const a=days.find(d=>d.date==='2028-02-28')!,b=days.find(d=>d.date==='2028-02-29')!
  expect([a.events.length,a.alarms.length,a.tasks.length]).toEqual([1,1,0])
  expect([b.events.length,b.alarms.length,b.tasks.length]).toEqual([1,1,1])
  expect(days.find(d=>d.date==='2028-03-01')?.alarms).toHaveLength(0)
 })
 it('preserves selected date even if the ten-minute default crosses midnight',()=>{
  const now=Date.parse('2028-02-28T15:55:00Z')
  expect(defaultAlarmTime(null,zone,now)).toBe('2028-02-29T00:05')
  expect(defaultAlarmTime('2028-02-28',zone,now)).toBe('2028-02-28T23:59')
  expect(defaultAlarmTime('2028-03-02',zone,now)).toBe('2028-03-02T09:00')
 })
})

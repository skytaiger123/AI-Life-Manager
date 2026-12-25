import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService} from './calendarService'
import {readTracking,trackingKey,trackingSchema,type Tracking} from '../domain/efficiency/tracking'
import {dateInZone} from '../domain/calendar/engine'
import {isDateOnly} from '../shared/time/date'
export class TrackingService{
 constructor(readonly database:LifeDatabase=db){}
 private async update(fn:(t:Tracking,today:string)=>void,now=Date.now()){
  const d=this.database;await new CalendarService(d).initialize()
  return d.transaction('rw',d.settings,async()=>{const s=(await d.settings.get('settings'))!;const t=readTracking(s.reportPreferences),today=dateInZone(new Date(now).toISOString(),s.timeZone);fn(t,today);await d.settings.put({...s,reportPreferences:{...s.reportPreferences,[trackingKey]:trackingSchema.parse(t)}})})
 }
 addGoal(title:string,target:number,unit:string,due:string|null,now=Date.now()){return this.update((t,start)=>{t.goals.push({id:crypto.randomUUID(),title,target,unit,start,due,progress:0,archivedOn:null})},now)}
 setProgress(id:string,value:number,now=Date.now()){return this.update(t=>{const g=t.goals.find(x=>x.id===id&&!x.archivedOn);if(!g)throw Error('找不到使用中的目標');g.progress=value},now)}
 addHabit(title:string,now=Date.now()){return this.update((t,start)=>{t.habits.push({id:crypto.randomUUID(),title,start,archivedOn:null,days:[]})},now)}
 checkHabit(id:string,day:string,checked:boolean,now=Date.now()){return this.update((t,today)=>{const h=t.habits.find(x=>x.id===id&&!x.archivedOn);if(!h||!isDateOnly(day)||day<h.start||day>today)throw Error('打卡日期或習慣無效');h.days=[...new Set(checked?[...h.days,day]:h.days.filter(x=>x!==day))].sort()},now)}
 archive(kind:'goal'|'habit',id:string,now=Date.now()){return this.update((t,today)=>{const x=(kind==='goal'?t.goals:t.habits).find(x=>x.id===id&&!x.archivedOn);if(!x)throw Error('找不到使用中的項目');x.archivedOn=today},now)}
}
export const trackingService=new TrackingService()

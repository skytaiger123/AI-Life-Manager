/** Date-only navigation is UTC-based; no interpretation as event instants. */
export type CalendarView = 'day' | 'week' | 'month' | 'year'
export const views: readonly CalendarView[] = ['day','week','month','year']
export function isDateOnly(value:string):boolean{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date=new Date(value+'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10)===value
}
export function todayInTaipei(now=new Date()):string{
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now)
  const part=(type:string)=>parts.find(p=>p.type===type)?.value ?? ''
  return [part('year'),part('month'),part('day')].join('-')
}
export function addDays(value:string,days:number):string {
  if(!isDateOnly(value)) throw new RangeError('Invalid date')
  const d=new Date(value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)
}
export function startOfWeek(value:string):string{
  const d=new Date(value+'T00:00:00Z');return addDays(value,-((d.getUTCDay()+6)%7))
}
export function movePeriod(value:string,view:CalendarView,direction:-1|1):string{
  if(view==='day'||view==='week')return addDays(value,direction*(view==='week'?7:1))
  const d=new Date(value+'T00:00:00Z');d.setUTCDate(1)
  if(view==='month') d.setUTCMonth(d.getUTCMonth()+direction)
  else {d.setUTCMonth(0);d.setUTCFullYear(d.getUTCFullYear()+direction)}
  return d.toISOString().slice(0,10)
}
export function monthCells(value:string):string[]{
  const first=value.slice(0,7)+'-01'
  const next=movePeriod(first,'month',1)
  const start=startOfWeek(first)
  const cells:string[]=[]
  for(let d=start;d<next||cells.length%7!==0;d=addDays(d,1))cells.push(d)
  return cells
}
export function getCalendarQuery(params:URLSearchParams,now=new Date()):{view:CalendarView;date:string}{
  const view=params.get('view')??''
  const date=params.get('date')??''
  return {view:views.includes(view as CalendarView)?view as CalendarView:'week',date:isDateOnly(date)?date:todayInTaipei(now)}
}

import {buildPeriodPlan,type Period} from '../domain/efficiency/analysis'
import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,draftFromOccurrence,newEvent,type Mutation} from './calendarService'
import {ProductivityService,type WorkSnapshot} from './productivity'
import {buildDayPlan,marker,type DayPlan} from '../domain/planning/planner'
import {parseCommand,type Change,type Query} from '../domain/planning/commands'
import {dateInZone,expand,localInstant,intervals,toLocal} from '../domain/calendar/engine'
import {deadline,priority,ranked,taskDate,taskSchema} from '../domain/productivity/logic'
import {addDays} from '../shared/time/date'
import type {Context} from '../domain/assistant/parser'
import type {CalendarEvent,Task,Timing} from '../domain/models'
import {validateEvent} from '../shared/validation/calendar'
const life=20*60000
const signature=(s:WorkSnapshot)=>JSON.stringify({events:s.events,exceptions:s.exceptions,tasks:s.tasks,categories:s.categories,settings:s.settings,rules:s.rules})
const context=(s:WorkSnapshot,now:number):Context=>({now:new Date(now).toISOString(),timeZone:s.settings.timeZone,categories:s.categories.map(c=>c.name)})
const exact=(s:string,t:string)=>s.trim().normalize('NFKC')===t.trim().normalize('NFKC')
export type QueryResult={kind:'query';zone:string;description:string;events:{title:string;when:string;series:boolean}[];tasks:{title:string;status:string;due:string;priority:string}[];eventCount:number;taskCount:number}
export type ChangeView={kind:'change';id:string;title:string;before:string;after:string;warnings:string[];alternatives:{timing:Timing;label:string}[];expiresAt:number}
type ChangeData={event?:Mutation;task?:Task;view:ChangeView;signature:string;expires:number;checkedToken?:string;zone:string}
type PlanData={plan:Pick<DayPlan,'rows'|'zone'>;signature:string;expires:number}
function display(t:Timing,zone:string){return t.kind==='allDay'?t.startDate+' ～ '+t.endDateExclusive+'（不含末日）全天':toLocal(t.startUtc,zone).replace('T',' ')+' ～ '+toLocal(t.endUtc,zone).replace('T',' ')}
const taskSummary=(t:Task,zone:string)=>'期限：'+(t.dueAtUtc?toLocal(t.dueAtUtc,zone).replace('T',' '):t.dueDate??'無')+'｜狀態：'+({todo:'待辦',in_progress:'進行中',done:'完成'}[t.status])+'｜人工優先度：'+(t.priorityOverride??'自動')
const clone=<T>(v:T):T=>structuredClone(v)
export class PlanningService{
 readonly productivity:ProductivityService
 readonly calendar:CalendarService
 private plans=new Map<string,PlanData>()
 private changes=new Map<string,ChangeData>()
 constructor(readonly database:LifeDatabase=db){this.productivity=new ProductivityService(database);this.calendar=this.productivity.calendar}
 private remember<T extends {expires:number}>(map:Map<string,T>,id:string,data:T,now:number){for(const [k,v] of map)if(v.expires<=now)map.delete(k);while(map.size>=10)map.delete(map.keys().next().value!);map.set(id,data)}
 async today(now=Date.now()){await this.calendar.initialize();const s=await this.calendar.snapshot();return dateInZone(new Date(now).toISOString(),s.settings.timeZone)}
 async plan(day:string,defaultMinutes=30,now=Date.now()){
  await this.calendar.initialize();const s=await this.productivity.snapshot(),plan=buildDayPlan(s,day,now,defaultMinutes),id=crypto.randomUUID()
  this.remember(this.plans,id,{plan,signature:signature(s),expires:now+life},now)
  return {id,plan:clone(plan),expiresAt:now+life}
 }
 async periodPlan(day:string,period:Period,defaultMinutes=30,now=Date.now()){
  await this.calendar.initialize();const s=await this.productivity.snapshot(),plan=buildPeriodPlan(s,day,period,now,defaultMinutes),id=crypto.randomUUID()
  this.remember(this.plans,id,{plan,signature:signature(s),expires:now+life},now)
  return {id,plan:clone(plan),expiresAt:now+life}
 }
 async commitPlan(id:string,taskIds:string[],now=Date.now()){
  const p=this.plans.get(id);if(!p||p.expires<=now)throw Error('規劃已取消或逾期，請重新產生')
  if(!taskIds.length||new Set(taskIds).size!==taskIds.length||taskIds.length>100)throw Error('請選擇有效的規劃項目')
  const picked=p.plan.rows.filter(r=>taskIds.includes(r.task.id)&&r.slot)
  if(picked.length!==taskIds.length)throw Error('所選任務未有可用時段')
  const d=this.database
  const result=await d.transaction('rw',d.tables,async()=>{
   const s=await this.productivity.snapshot();if(signature(s)!==p.signature)throw Error('資料在規劃後已變更，請重新產生')
   if(picked.some(r=>r.slot!.start<now))throw Error('規劃時段已開始或過去，請重新產生')
   const ids:string[]=[]
   for(const row of picked){
    const t=row.task,slot=row.slot!
    const e:CalendarEvent={...newEvent({kind:'timed',startUtc:new Date(slot.start).toISOString(),endUtc:new Date(slot.end).toISOString()},p.plan.zone),title:('專注：'+t.title).slice(0,200),description:marker(t.id)+'\n智慧規劃專注時段；不代表已完成任務。'+(row.assumed?'\n使用預設時長 '+row.minutes+' 分鐘。':''),categoryId:t.categoryId}
    const mutation:Mutation={mode:'create',event:e},check=await this.calendar.preview(mutation)
    if(check.warnings.length)throw Error('專注時段出現衝突或重複警告；未寫入任何時段，請重新規劃')
    await this.calendar.save(mutation,check.token,false);ids.push(e.id)
   }
   return ids
  })
  this.plans.delete(id);return result
 }
 private query(c:Query,s:WorkSnapshot,now:number):QueryResult{
  const zone=s.settings.timeZone,match=(v:string)=>!c.keyword||v.normalize('NFKC').includes(c.keyword.normalize('NFKC'))
  const events=c.target==='task'?[]:expand(s.events,s.exceptions,c.from,c.to,zone).filter(o=>match(o.event.title))
  const tasks=c.target==='event'?[]:ranked(s.tasks.filter(t=>{
   if(!match(t.title))return false
   if(c.scope==='all-open')return t.status!=='done'
   if(c.scope==='overdue')return t.status!=='done'&&deadline(t)<=now
   const day=taskDate(t,zone)??t.startDate
   return !!day&&day>=c.from&&day<c.to
  }),now)
  const description=c.scope==='all-open'?'全部未完成任務':c.scope==='overdue'?'逾期未完成任務':c.from+' ～ '+addDays(c.to,-1)+'（含起訖日）'
  return {kind:'query',zone,description,events:events.slice(0,50).map(o=>({title:o.event.title,when:display(o.event.timing,zone),series:!!o.master.recurrence})),tasks:tasks.slice(0,50).map(t=>({title:t.title,status:({todo:'待辦',in_progress:'進行中',done:'完成'}[t.status]),due:t.dueAtUtc?toLocal(t.dueAtUtc,zone):t.dueDate??'無期限',priority:priority(t,now)})),eventCount:events.length,taskCount:tasks.length}
 }
 private resolve(c:Change,s:WorkSnapshot,now:number):{event?:Mutation;task?:Task;before:string;after:string;title:string}{
  const zone=s.settings.timeZone
  if(c.kind==='move-event'){
   let mutation:Mutation
   if(c.sourceDate){
    const matches=expand(s.events,s.exceptions,c.sourceDate,addDays(c.sourceDate,1),zone).filter(o=>exact(o.event.title,c.title))
    if(matches.length!==1)throw Error(matches.length?'有多筆同名行程，無法唯一辨識；請至行事曆選定。':'指定日期沒有符合的行程')
    const o=matches[0];mutation=draftFromOccurrence(o,o.master.recurrence?'single':'series',s)
   }else{
    const matches=s.events.filter(e=>e.status==='confirmed'&&exact(e.title,c.title))
    if(matches.length!==1)throw Error(matches.length?'有多筆同名行程，請在指令中加入原日期。':'找不到同名行程')
    const e=matches[0];if(e.recurrence)throw Error('重複系列必須指定原日期；只支援修改單次行程')
    mutation={mode:'series',event:e}
   }
   const old=mutation.event,t=old.timing
   let timing:Timing
   if(t.kind==='allDay'){
    if(c.when.time)throw Error('全天行程只能指定新日期；若需改成定時請使用行事曆表單')
    const days=(Date.parse(t.endDateExclusive)-Date.parse(t.startDate))/86400000
    timing={kind:'allDay',startDate:c.when.date,endDateExclusive:addDays(c.when.date,days)}
   }else{
    if(!c.when.time)throw Error('定時行程需指定新日期與開始時刻')
    const startUtc=localInstant(c.when.date+'T'+c.when.time,zone),[a,b]=intervals(t,old.timeZone)
    timing={kind:'timed',startUtc,endUtc:new Date(Date.parse(startUtc)+b-a).toISOString()}
   }
   const event=validateEvent({...old,timing});return {event:{...mutation,event},title:old.title+(mutation.mode==='single'?'（本次重複行程）':''),before:display(t,zone),after:display(timing,zone)}
  }
  const matches=s.tasks.filter(t=>exact(t.title,c.title))
  if(matches.length!==1)throw Error(matches.length?'有多筆同名任務，請至任務管理選定。':'找不到同名任務')
  const old=matches[0];let next:Task
  if(c.kind==='task-due')next={...old,dueDate:c.when.time?null:c.when.date,dueAtUtc:c.when.time?localInstant(c.when.date+'T'+c.when.time,zone):null,timeZone:c.when.time?old.timeZone:zone}
  else if(c.kind==='task-priority')next={...old,priorityOverride:c.priority}
  else{
   if(old.status===c.status)throw Error('任務已是該狀態')
   if(c.status==='done'&&s.tasks.some(t=>t.parentTaskId===old.id&&t.status!=='done'))throw Error('仍有未完成子任務，請至任務管理處理')
   next={...old,status:c.status,completedAt:c.status==='done'?new Date(now).toISOString():null}
  }
  const task=taskSchema.parse(next)
  return {task,title:old.title,before:taskSummary(old,zone),after:taskSummary(task,zone)}
 }
 private async checkedView(res:ReturnType<PlanningService['resolve']>,s:WorkSnapshot,now:number){
  const zone=s.settings.timeZone,id=crypto.randomUUID(),warnings:string[]=[],alternatives:ChangeView['alternatives']=[]
  let token:string|undefined
  if(res.event){const checked=await this.calendar.preview(res.event);token=checked.token
   for(const w of checked.warnings)warnings.push((w.kind==='hard_conflict'?'時間重疊':w.kind==='buffer_warning'?'緩衝不足':'疑似重複')+'：'+w.title)
   for(const timing of checked.alternatives){
    if(intervals(timing,res.event.event.timeZone)[0]<now)continue
    const candidate={...res.event,event:{...res.event.event,timing}}
    try{if(!(await this.calendar.preview(candidate)).warnings.length)alternatives.push({timing,label:display(timing,zone)})}catch{/* unsupported alternative */}
   }
  }
  const view:ChangeView={kind:'change',id,title:res.title,before:res.before,after:res.after,warnings,alternatives,expiresAt:now+life}
  this.remember(this.changes,id,{event:res.event,task:res.task,view,signature:signature(s),expires:now+life,checkedToken:token,zone},now)
  return clone(view)
 }
 async execute(text:string,now=Date.now()):Promise<QueryResult|ChangeView>{
  await this.calendar.initialize();const d=this.database
  return d.transaction('r',d.tables,async()=>{const s=await this.productivity.snapshot(),c=parseCommand(text,context(s,now));if(c.kind==='query')return this.query(c,s,now);return this.checkedView(this.resolve(c,s,now),s,now)})
 }
 async alternative(id:string,index:number,now=Date.now()){
  const old=this.changes.get(id);if(!old||!old.event||old.expires<=now||!Number.isInteger(index)||index<0||index>=old.view.alternatives.length)throw Error('建議已逾期或失效')
  const d=this.database
  const result=await d.transaction('r',d.tables,async()=>{const s=await this.productivity.snapshot();if(signature(s)!==old.signature)throw Error('資料已變更，請重新解析');const timing=old.view.alternatives[index].timing;const event={...old.event!,event:{...old.event!.event,timing}};return this.checkedView({event,title:old.view.title,before:old.view.before,after:display(timing,old.zone)},s,now)})
  this.changes.delete(id);return result
 }
 async commitChange(id:string,acceptWarnings:boolean,now=Date.now()){
  const change=this.changes.get(id);if(!change||change.expires<=now)throw Error('修改預覽已取消或逾期，請重新解析')
  const d=this.database
  await d.transaction('rw',d.tables,async()=>{
   const s=await this.productivity.snapshot();if(signature(s)!==change.signature)throw Error('資料在預覽後已變更，請重新解析')
   if(change.event){
    await this.calendar.save(change.event,change.checkedToken!,acceptWarnings)
    // Keep rules and dismissed history; remove unhandled old alerts for the moved occurrence.
    for(const rule of s.rules.filter(r=>r.ownerType==='event'&&r.ownerId===change.event!.event.id)){
     await d.deliveries.where('reminderRuleId').equals(rule.id).filter(x=>x.status!=='dismissed'&&(change.event!.mode!=='single'||x.occurrenceKey.startsWith(change.event!.key+'|'))).delete()
    }
   }else if(change.task)await this.productivity.saveTask(change.task,false)
   else throw Error('無有效修改')
  })
  this.changes.delete(id)
 }
 cancel(id:string){this.plans.delete(id);this.changes.delete(id)}
}
export const planningService=new PlanningService()

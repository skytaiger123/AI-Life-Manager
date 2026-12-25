import type {WorkSnapshot} from '../../application/productivity'
import {dateInZone,dayStart,expand,toLocal} from '../calendar/engine'
import {addDays,isDateOnly,startOfWeek} from '../../shared/time/date'
import {deadline,priority,ranked,taskDate} from '../productivity/logic'
import {readTracking} from '../efficiency/tracking'
import {categoryRole,readProfile,modeLabels,type Profile} from './profile'
export function contextInsight(s:WorkSnapshot,now=Date.now()){
 const p=readProfile(s.settings.reportPreferences),zone=s.settings.timeZone,day=dateInZone(new Date(now).toISOString(),zone),clock=toLocal(new Date(now).toISOString(),zone).slice(11,16)
 const isWork=s.settings.workDays.includes((new Date(day+'T00:00Z').getUTCDay()+6)%7)&&clock>=s.settings.workStartLocal&&clock<s.settings.workEndLocal
 const occurrences=expand(s.events,s.exceptions,day,addDays(day,2),zone)
 const active=occurrences.filter(o=>o.start<=now&&o.end>now&&o.event.availability==='busy'),next=occurrences.find(o=>o.start>now)
 const tasks=ranked(s.tasks.filter(t=>t.status!=='done'&&(!t.startDate||t.startDate<=dateInZone(new Date(now).toISOString(),t.timeZone))),now)
 const prompt={general:'確認今日最重要的事項。',employee:'先確認交付期限及重要工作。',manager:'檢查待決策事項與團隊協調時間。',owner:'保留策略與營運檢視時段。',teacher:'檢查備課、教學與行政待辦。',freelancer:'檢查專案交付與專注工作空檔。'}[p.mode]
 return {mode:modeLabels[p.mode],state:active.length?'忙碌行程中':isWork?'設定工作時段':'非設定工作時段',active:active.map(o=>o.event.title),next:next?{title:next.event.title,when:toLocal(new Date(next.start).toISOString(),zone)}:null,task:tasks[0]?{title:tasks[0].title,priority:priority(tasks[0],now)}:null,overdue:tasks.filter(t=>deadline(t)<=now).length,suggestion:active.length?'請先查看目前行程，勿直接新增重疊事務。':isWork?prompt:'可檢視私人事項及次日安排；不必自動延長工作。',focusMinutes:p.focusMinutes}
}
export function balance(s:WorkSnapshot,day:string){
 if(!isDateOnly(day))throw Error('日期無效')
 const from=startOfWeek(day),to=addDays(from,7),zone=s.settings.timeZone,p=readProfile(s.settings.reportPreferences),a=Date.parse(dayStart(from,zone)),b=Date.parse(dayStart(to,zone))
 const cats=new Map(s.categories.map(c=>[c.id,c])),changes:{at:number;key:string;delta:number}[]=[]
 const roleMinutes:Record<string,number>={},totals={work:0,life:0,unknown:0,overlap:0}
 for(const o of expand(s.events,s.exceptions,from,to,zone)){
  if(o.event.timing.kind!=='timed'||o.event.availability!=='busy')continue
  const start=Math.max(a,o.start),end=Math.min(b,o.end);if(start>=end)continue
  const r=categoryRole(p,cats.get(o.event.categoryId??'')),key=r?.id??'unassigned';changes.push({at:start,key,delta:1},{at:end,key,delta:-1})
 }
 const active=new Map<string,number>(),roles=new Map(p.roles.map(r=>[r.id,r.kind]));let last=a
 for(const change of changes.sort((x,y)=>x.at-y.at)){
  const length=(change.at-last)/60000,keys=[...active].filter(([,n])=>n>0).map(([id])=>id)
  if(length&&keys.length){for(const k of keys)roleMinutes[k]=(roleMinutes[k]??0)+length;const kinds=new Set(keys.map(k=>roles.get(k)??'unknown'));if(kinds.size>1)totals.overlap+=length;else totals[[...kinds][0]]+=length}
  active.set(change.key,(active.get(change.key)??0)+change.delta);last=change.at
 }
 return {from,to,totals,roles:p.roles.map(r=>({...r,minutes:Math.round(roleMinutes[r.id]??0)})),total:Math.round(Object.values(totals).reduce((n,m)=>n+m,0))}
}
export type SearchType='all'|'event'|'task'|'goal'|'habit'|'template'
export type Result={kind:Exclude<SearchType,'all'>;id:string;title:string;detail:string;href:string;score:number}
export function searchLocal(s:WorkSnapshot,query:string,kind:SearchType,day:string){
 if(!isDateOnly(day)||query.trim().length<1||query.length>100)throw Error('請輸入 1–100 字搜尋文字')
 const terms=query.normalize('NFKC').toLowerCase().trim().split(/\s+/),p=readProfile(s.settings.reportPreferences),t=readTracking(s.settings.reportPreferences),rows:Result[]=[],zone=s.settings.timeZone,cats=new Map(s.categories.map(c=>[c.id,c]))
 const put=(r:Omit<Result,'score'>,extra='')=>{if(kind!=='all'&&kind!==r.kind)return;const title=r.title.normalize('NFKC').toLowerCase(),hay=(r.title+' '+r.detail+' '+extra).normalize('NFKC').toLowerCase();if(terms.every(x=>hay.includes(x)))rows.push({...r,score:terms.reduce((n,x)=>n+(title===x?5:title.includes(x)?2:1),0)})}
 if(kind==='all'||kind==='event')for(const o of expand(s.events,s.exceptions,day,addDays(day,31),zone)){const d=dateInZone(new Date(o.start).toISOString(),zone);put({kind:'event',id:o.master.id+o.key,title:o.event.title,detail:d+' '+(o.event.timing.kind==='allDay'?'全天':toLocal(new Date(o.start).toISOString(),zone).slice(11,16)),href:'/calendar?view=day&date='+d},o.event.description+' '+o.event.location+' '+(cats.get(o.event.categoryId??'')?.name??''))}
 if(kind==='all'||kind==='task')for(const x of s.tasks)put({kind:'task',id:x.id,title:x.title,detail:(taskDate(x,zone)??'無期限')+' · '+({todo:'待辦',in_progress:'進行中',done:'完成'}[x.status]),href:'/tasks?filter=all'},x.description+' '+(cats.get(x.categoryId??'')?.name??''))
 for(const x of t.goals)put({kind:'goal',id:x.id,title:x.title,detail:x.progress+'/'+x.target+' '+x.unit+(x.archivedOn?' · 已封存':''),href:'/efficiency'})
 for(const x of t.habits)put({kind:'habit',id:x.id,title:x.title,detail:x.days.length+' 日'+(x.archivedOn?' · 已封存':''),href:'/efficiency'})
 for(const x of p.templates)put({kind:'template',id:x.id,title:x.name,detail:x.rows.length+' 項行程',href:'/personal'},x.rows.map(r=>r.title).join(' '))
 return {total:rows.length,rows:rows.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'zh-Hant')||a.id.localeCompare(b.id)).slice(0,100)}
}
export function orderedSections(p:Profile){return p.home}

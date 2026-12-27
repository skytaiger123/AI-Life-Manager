import {workspaceKey,workspaceModes,type WorkspaceMode} from '../domain/personal/workspace'
import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService,newEvent,type Mutation} from './calendarService'
import {profileKey,profileSchema,readProfile,templateSchema,templateRow,type Profile,type TemplateRow} from '../domain/personal/profile'
import {dateInZone,localInstant,expand,compare} from '../domain/calendar/engine'
import {addDays,isDateOnly} from '../shared/time/date'
import type {CalendarEvent} from '../domain/models'
type Preview={id:string;events:CalendarEvent[];warnings:string[];expiresAt:number}
type Stored={view:Preview;signature:string}
const signature=(s:Awaited<ReturnType<CalendarService['snapshot']>>)=>JSON.stringify(s)
export class PersonalService{
 readonly calendar:CalendarService
 private previews=new Map<string,Stored>()
 constructor(readonly database:LifeDatabase=db){this.calendar=new CalendarService(database)}
 private async update(fn:(p:Profile)=>void|Promise<void>){const d=this.database;await this.calendar.initialize();return d.transaction('rw',d.settings,d.categories,async()=>{const s=(await d.settings.get('settings'))!,p=readProfile(s.reportPreferences);await fn(p);await d.settings.put({...s,reportPreferences:{...s.reportPreferences,[profileKey]:profileSchema.parse(p)}})})}
 async saveWorkspace(mode:WorkspaceMode){
  if(!workspaceModes.includes(mode))throw Error('無效工作台')
  const d=this.database;await this.calendar.initialize();await d.transaction('rw',d.settings,async()=>{const s=(await d.settings.get('settings'))!;await d.settings.put({...s,reportPreferences:{...s.reportPreferences,[workspaceKey]:mode}})})
 }
 savePreferences(value:Pick<Profile,'mode'|'displayName'|'focusMinutes'|'home'>){return this.update(p=>{Object.assign(p,value)})}
 addRole(name:string,kind:'work'|'life'){return this.update(p=>{p.roles.push({id:crypto.randomUUID(),name,kind})})}
 assignCategory(categoryId:string,roleId:string){return this.update(async p=>{if(!await this.database.categories.get(categoryId))throw Error('分類不存在');if(roleId==='auto')delete p.categoryRoles[categoryId];else p.categoryRoles[categoryId]=roleId})}
 saveTemplate(name:string,rows:TemplateRow[]){return this.update(async p=>{for(const r of rows)if(r.categoryId&&!(await this.database.categories.get(r.categoryId)))throw Error('分類不存在');p.templates.push(templateSchema.parse({id:crypto.randomUUID(),name,rows}))})}
 deleteTemplate(id:string){return this.update(p=>{p.templates=p.templates.filter(t=>t.id!==id)})}
 async preview(day:string,rows:TemplateRow[],now=Date.now()){
  await this.calendar.initialize();const s=await this.calendar.snapshot(),zone=s.settings.timeZone,today=dateInZone(new Date(now).toISOString(),zone)
  if(!isDateOnly(day)||day<today||day>addDays(today,90)||rows.length<1||rows.length>8)throw Error('請選今天起90天內日期與1–8項行程')
  const events=rows.map(raw=>{const r=templateRow.parse(raw);if(r.categoryId&&!s.categories.some(c=>c.id===r.categoryId&&!c.hidden))throw Error('範本分類已不存在或隱藏，請重新選擇')
   const startUtc=localInstant(day+'T'+r.start,zone),endUtc=localInstant(day+'T'+r.end,zone);if(Date.parse(startUtc)<=now)throw Error('範本包含已開始或過去的時段')
   return {...newEvent({kind:'timed',startUtc,endUtc},zone),title:r.title,categoryId:r.categoryId,description:'由日程範本建立'}
  })
  const warnings=new Set<string>();for(const e of events){const check=await this.calendar.preview({event:e,mode:'create'});for(const w of check.warnings)warnings.add(e.title+'：'+w.title+'（'+({hard_conflict:'重疊',buffer_warning:'緩衝不足',duplicate_warning:'重複'}[w.kind])+'）')}
  const proposals=expand(events,[],day,addDays(day,1),zone)
  for(let i=0;i<proposals.length;i++)for(let j=0;j<i;j++)for(const w of compare(proposals[i],proposals[j],s.settings.bufferMinutes))warnings.add(proposals[i].event.title+'：'+w.title+'（'+({hard_conflict:'重疊',buffer_warning:'緩衝不足',duplicate_warning:'重複'}[w.kind])+'）')
  const id=crypto.randomUUID(),view={id,events,warnings:[...warnings],expiresAt:now+20*60000}
  for(const [k,v] of this.previews)if(v.view.expiresAt<=now)this.previews.delete(k)
  while(this.previews.size>=10)this.previews.delete(this.previews.keys().next().value!)
  this.previews.set(id,{view,signature:signature(s)});return structuredClone(view)
 }
 cancel(id:string){this.previews.delete(id)}
 async commit(id:string,now=Date.now()){
  const p=this.previews.get(id);if(!p||p.view.expiresAt<=now)throw Error('預覽已取消或逾期')
  if(p.view.warnings.length)throw Error('有衝突或緩衝警告，請調整再確認')
  const d=this.database
  const result=await d.transaction('rw',d.tables,async()=>{if(signature(await this.calendar.snapshot())!==p.signature)throw Error('資料在預覽後已變更，請重新預覽')
   const ids:string[]=[];for(const e of p.view.events){if(e.timing.kind!=='timed'||Date.parse(e.timing.startUtc)<=now)throw Error('時段已過期')
    const m:Mutation={event:e,mode:'create'},c=await this.calendar.preview(m);if(c.warnings.length)throw Error('出現衝突，未寫入任何行程');await this.calendar.save(m,c.token,false);ids.push(e.id)}
   return ids})
  this.previews.delete(id);return result
 }
}
export const personalService=new PersonalService()

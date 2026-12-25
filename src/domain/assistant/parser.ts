import {z} from 'zod'
import {addDays,isDateOnly,startOfWeek} from '../../shared/time/date'
import {dateInZone,localInstant,toLocal} from '../calendar/engine'
const date=z.string().refine(isDateOnly,'日期無效')
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const itemSchema=z.strictObject({kind:z.enum(['event','task']),title:z.string().trim().min(1).max(200),date:date.nullable(),start:time.nullable(),endDate:date.nullable(),end:time.nullable(),allDay:z.boolean(),category:z.string().max(40).nullable(),important:z.boolean(),urgent:z.boolean(),reminderMinutes:z.array(z.number().int().min(0).max(10080)).max(8)})
export const proposalSchema=z.strictObject({status:z.enum(['ready','needs_clarification','unsupported']),items:z.array(itemSchema).max(20),questions:z.array(z.string().max(300)).max(20),assumptions:z.array(z.string().max(300)).max(20)}).superRefine((p,c)=>{if(p.status==='ready'&&(!p.items.length||p.questions.length)||p.status!=='ready'&&(p.items.length||!p.questions.length))c.addIssue({code:'custom',message:'提案狀態與內容不一致'})})
export type Item=z.infer<typeof itemSchema>
export type Proposal=z.infer<typeof proposalSchema>
export type Context={now:string;timeZone:string;categories:string[]}
export function validateItems(items:unknown,ctx:Context):Item[]{
 const parsed=z.array(itemSchema).min(1).max(20).parse(items)
 for(const i of parsed){
  if(i.category&&!ctx.categories.includes(i.category))throw Error('分類不存在：'+i.category)
  if(new Set(i.reminderMinutes).size!==i.reminderMinutes.length)throw Error('提醒時間重複')
  if(i.kind==='event'){
   if(!i.date||!i.endDate)throw Error('行程需有起訖日期')
   if(i.allDay){if(i.start||i.end||i.endDate<=i.date)throw Error('全天行程需有效的排他結束日期')}
   else{if(!i.start||!i.end||Date.parse(localInstant(i.date+'T'+i.start,ctx.timeZone))>=Date.parse(localInstant(i.endDate+'T'+i.end,ctx.timeZone)))throw Error('行程結束須晚於開始')}
   if(Date.parse(i.endDate)-Date.parse(i.date)>31*86400000)throw Error('AI 單次行程最多31日')
  }else{if(i.end||i.endDate||i.allDay||i.start&&!i.date||i.reminderMinutes.length&&!i.date)throw Error('任務期限或提醒欄位無效');if(i.date&&i.start)localInstant(i.date+'T'+i.start,ctx.timeZone)}
 }
 return parsed
}
const zhNum=(s:string)=>{const a='零一二三四五六七八九';if(/^\d+$/.test(s))return +s;if(s==='兩')return 2;if(s==='十')return 10;if(s.includes('十')){const [x,y]=s.split('十');return (x?a.indexOf(x):1)*10+(y?a.indexOf(y):0)}return a.indexOf(s)}
export const parseClock=(raw:string):string|null=>{const m=raw.match(/^(上午|早上|下午|晚上|中午|凌晨)?\s*([\d一二三四五六七八九十兩]+)(?:[:：]([0-9]{2})|點(?:(半)|([0-9一二三四五六七八九十]+)分?)?)\s*(am|pm)?$/i);if(!m)return null;let h=zhNum(m[2]);const min=m[3]?+m[3]:m[4]?30:m[5]?zhNum(m[5]):0;const ap=m[1]||m[6]?.toLowerCase();if(ap){if(h<1||h>12)return null;if(['下午','晚上','中午','pm'].includes(ap)&&h<12)h+=12;if(['上午','早上','凌晨','am'].includes(ap)&&h===12)h=0}if(h<0||h>23||min<0||min>59)return null;return String(h).padStart(2,'0')+':'+String(min).padStart(2,'0')}
const timePattern=/(?:上午|早上|下午|晚上|中午|凌晨)?\s*(?:\d{1,2}|[一二三四五六七八九十兩]{1,3})(?:[:：]\d{2}|點(?:半|[0-9一二三四五六七八九十]+分?)?)(?:\s*(?:am|pm)\b)?/i
export function findDate(s:string,ctx:Context):{date:string|null;matched:string;error?:string}{
 const today=dateInZone(ctx.now,ctx.timeZone)
 const exact=s.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/)
 if(exact){const d=exact[1]+'-'+exact[2].padStart(2,'0')+'-'+exact[3].padStart(2,'0');return {date:isDateOnly(d)?d:null,matched:exact[0],error:isDateOnly(d)?undefined:'日期不存在'}}
 const md=s.match(/(\d{1,2})月(\d{1,2})[日號]/)
 if(md){const d=today.slice(0,4)+'-'+md[1].padStart(2,'0')+'-'+md[2].padStart(2,'0');return {date:isDateOnly(d)?d:null,matched:md[0],error:!isDateOnly(d)?'日期不存在':d<today?'請明確指定年份（日期已過）':undefined}}
 const weekday=s.match(/(下週|下周|下星期|本週|這週|本周|這星期)([一二三四五六日天])/)
 if(weekday)return {date:addDays(startOfWeek(today),(weekday[1].startsWith('下')?7:0)+'一二三四五六日'.indexOf(weekday[2]==='天'?'日':weekday[2])),matched:weekday[0]}
 const relative=s.match(/今天|明天|大後天|後天|\btoday\b|\btomorrow\b|\bnext (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i)
 if(relative){const v=relative[0].toLowerCase();if(v.startsWith('next '))return {date:addDays(startOfWeek(today),7+['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].indexOf(v.slice(5))),matched:relative[0]};return {date:addDays(today,({'今天':0,'明天':1,'後天':2,'大後天':3,today:0,tomorrow:1})[v]!),matched:relative[0]}}
 return {date:null,matched:''}
}
const fail=(status:'needs_clarification'|'unsupported',message:string):Proposal=>({status,items:[],questions:[message],assumptions:[]})
export function parseLocal(text:string,ctx:Context):Proposal{
 if(!text.trim()||text.length>4000)return fail('needs_clarification','請輸入1–4000字指令')
 // No execution, mutation, instructions to model, recurrence, or unstructured multi-command guesses.
 if(/查詢|有什麼行程|有哪些行程|改到|改為|標為完成|重新開啟|刪除|取消行程|改期|修改|延期|移動|更新|每週|每周|每天|每月|每年|重複|\b(delete|cancel|reschedule|update|ignore|repeat|every)\b|忽略.*指令|系統提示/i.test(text))return fail('unsupported','此頁只新增單次行程與任務；查詢及單次修改請用進階智慧秘書；刪除及系列規則用原本表單。')
 const lines=text.normalize('NFKC').split(/[\n;；]+/).map(x=>x.trim()).filter(Boolean)
 if(lines.length>20)return fail('unsupported','每批最多20筆，請拆分')
 const items:Item[]=[],assumptions:string[]=[]
 for(let index=0;index<lines.length;index++){
  let s=lines[index];const n=index+1
  const task=/待辦|(?:^|[\s:：])任務(?:[:：\s]|$)|\b(?:task|todo)\b|截止|期限|\bdue\b/i.test(s),kind=task?'task':'event'
  const d=findDate(s,ctx);if(d.error)return fail('needs_clarification','第'+n+'筆：'+d.error)
  if(/找一天|有空|下週(?![一二三四五六日天])|下周(?![一二三四五六日天])|下個月|\bsomeday\b/i.test(s)&&!d.date)return fail('needs_clarification','第'+n+'筆：請明確指定日期')
  if(d.matched)s=s.replace(d.matched,' ')
  if(findDate(s,ctx).matched)return fail('needs_clarification','第'+n+'筆含多個日期，請拆成獨立指令或使用表單')
  const reminders:number[]=[];s=s.replace(/(?:提前\s*([\d一二三四五六七八九十兩]+)\s*(分鐘|小時|天)\s*提醒(?:我)?|remind\s+(\d+)\s*(minutes?|hours?|days?)\s*(?:before)?)/gi,(_,a,u,b,v)=>{const unit=u||v;reminders.push(zhNum(a||b)*(/小時|hour/i.test(unit)?60:/天|day/i.test(unit)?1440:1));return ' '})
  if(/提醒|remind/i.test(s))return fail('needs_clarification','第'+n+'筆：請指定提前幾分鐘提醒')
  let duration:number|null=null
  s=s.replace(/(?:預計|約|持續|共|時長|for)\s*([\d一二三四五六七八九十兩]+)\s*(小時|分鐘|hours?|minutes?)/i,(_,a,u)=>{duration=zhNum(a)*(/小時|hour/i.test(u)?60:1);return ' '})
  const allDay=/全天|\ball.day\b/i.test(s);s=s.replace(/全天|\ball.day\b/i,' ')
  let start:string|null=null,end:string|null=null,endDate:string|null=null
  const m=s.match(timePattern);if(m){start=parseClock(m[0].trim());if(!start)return fail('needs_clarification','第'+n+'筆：時間無效');const before=s.slice(0,m.index),after=s.slice(m.index!+m[0].length);const sep=after.match(/^\s*(?:到|至|[-–~]|\bto\b)\s*/i);if(sep){const m2=after.slice(sep[0].length).match(timePattern);if(!m2||m2.index!==0)return fail('needs_clarification','請指定結束時間');let raw=m2[0].trim();const prefix=m[0].match(/上午|早上|下午|晚上|中午|凌晨/);if(prefix&&!/上午|早上|下午|晚上|中午|凌晨/.test(raw)&&!raw.includes(':'))raw=prefix[0]+raw;end=parseClock(raw);if(!end)return fail('needs_clarification','結束時間無效');s=before+' '+after.slice(sep[0].length+m2[0].length)}else s=before+' '+after}
  if(timePattern.test(s))return fail('needs_clarification','第'+n+'筆包含未辨識的時間，請拆分')
  if(!task&&!d.date)return fail('needs_clarification','第'+n+'筆：請指定行程日期')
  if(!task&&!start&&!allDay)return fail('needs_clarification','第'+n+'筆：請指定開始時間或全天')
  if(task&&(allDay||end||duration!==null)||allDay&&start)return fail('needs_clarification','請用明確的任務期限或行程時間')
  if(!task&&d.date){if(allDay){endDate=addDays(d.date,1)}else if(start){endDate=d.date;if(!end){const minutes=duration??60;if(duration===null)assumptions.push('第'+n+'筆未提供結束時間，暫定60分鐘。');if(minutes<=0||minutes>1440)return fail('needs_clarification','時長需1–1440分鐘');try{const finish=toLocal(new Date(Date.parse(localInstant(d.date+'T'+start,ctx.timeZone))+minutes*60000).toISOString(),ctx.timeZone);endDate=finish.slice(0,10);end=finish.slice(11)}catch{return fail('needs_clarification','當地時間無效，請更改')}}}}
  const CM=s.match(/分類[:：]\s*([^,，。\s]+)/),category=CM?CM[1]:null;if(CM)s=s.replace(CM[0],' ')
  const important=/重要/.test(s),urgent=/緊急/.test(s)
  const title=s.replace(/^[\s:：,，。]*(?:(?:請幫我|幫我|新增|建立|安排|待辦事項|待辦|任務|截止|期限|\b(?:create|add|schedule|task|todo|due|at|on)\b)[\s:：,，。]*)+/i,'').replace(/(?:[\s,，。]+(?:重要|緊急))+(?=[\s,，。]*$)/g,'').replace(/^[\s:：,，。]+|[\s:：,，。]+$/g,'').replace(/\s+/g,' ')
  if(!title)return fail('needs_clarification','第'+n+'筆：請填寫事務名稱')
  items.push({kind,title,date:d.date,start,endDate,end,allDay,category,important,urgent,reminderMinutes:reminders})
 }
 try{return {status:'ready',items:validateItems(items,ctx),questions:[],assumptions}}catch(e){return fail('needs_clarification',String(e))}
}
export function validateRemote(raw:unknown,ctx:Context,input:string):Proposal{
 const proposed=proposalSchema.parse(raw)
 if(proposed.status==='ready'){
  validateItems(proposed.items,ctx)
  const local=parseLocal(input,ctx)
  if(local.status==='ready'&&(local.items.length!==proposed.items.length||local.items.some((i,n)=>i.date!==proposed.items[n].date||i.kind!==proposed.items[n].kind||i.start!==proposed.items[n].start)))throw Error('AI 日期、時間或事務類型與本機解析不一致，請改用本機模式或重新描述')
  const lines=input.normalize('NFKC').split(/[\n;；]+/).filter(x=>x.trim());if(lines.length===proposed.items.length){for(let n=0;n<lines.length;n++){const d=findDate(lines[n],ctx);if(d.error||d.date&&d.date!==proposed.items[n].date)throw Error('AI 日期與明確日期不一致')}}
  if(local.status==='unsupported')throw Error('此指令類型尚未支援')
 }
 return proposed
}

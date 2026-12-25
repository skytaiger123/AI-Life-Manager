import type {Context} from '../assistant/parser'
import {findDate,parseClock} from '../assistant/parser'
import {dateInZone,localInstant} from '../calendar/engine'
import {addDays,startOfWeek} from '../../shared/time/date'
import type {Priority} from '../models'
export type When={date:string;time:string|null}
export type Query={kind:'query';target:'event'|'task'|'both';from:string;to:string;keyword:string|null;scope:'range'|'all-open'|'overdue'}
export type Change={kind:'move-event';title:string;sourceDate:string|null;when:When}|{kind:'task-due';title:string;when:When}|{kind:'task-status';title:string;status:'done'|'todo'}|{kind:'task-priority';title:string;priority:Priority}
export type Command=Query|Change
const clean=(s:string)=>s.trim().normalize('NFKC').replace(/^[\s]*(?:請幫我|幫我|請)\s*/,'').replace(/[。？！!?]+$/,'').trim()
const quoted='「([^」]{1,200})」'
// Parse ONLY date + optional clock. Never reuse creation parser to guess a title or duration.
function when(s:string,ctx:Context):When{
 const d=findDate(s.trim(),ctx)
 if(!d.date||d.error||!s.trim().startsWith(d.matched))throw Error(d.error??'請明確指定日期，例如明天或2026-12-25')
 const rest=s.trim().slice(d.matched.length).trim()
 const time=rest?parseClock(rest):null
 if(rest&&!time)throw Error('無法辨識時間，請使用下午3點、15:00等完整時刻')
 if(time)localInstant(d.date+'T'+time,ctx.timeZone)
 return {date:d.date,time}
}
function range(s:string,ctx:Context){
 const today=dateInZone(ctx.now,ctx.timeZone)
 if(['本週','本周','這週','這周','下週','下周'].includes(s)){const from=addDays(startOfWeek(today),s.startsWith('下')?7:0);return {from,to:addDays(from,7)}}
 const d=when(s||'今天',ctx);if(d.time)throw Error('查詢請只指定日期或週')
 return {from:d.date,to:addDays(d.date,1)}
}
export function parseCommand(input:string,ctx:Context):Command{
 if(!input.trim()||input.length>500||/[\r\n;；]/.test(input))throw Error('進階指令一次只支援一筆（最多500字）')
 const s=clean(input)
 let m=s.match(new RegExp('^將(.*?)行程'+quoted+'(?:改到|移到|改期到)(.+)$'))
 if(m){const src=m[1].trim();let sourceDate:null|string=null;if(src){const d=when(src,ctx);if(d.time)throw Error('原行程請只指定日期');sourceDate=d.date}return {kind:'move-event',title:m[2].trim(),sourceDate,when:when(m[3],ctx)}}
 m=s.match(new RegExp('^將(?:待辦|任務)'+quoted+'(?:期限改為|期限改到|延到)(.+)$'))
 if(m)return {kind:'task-due',title:m[1].trim(),when:when(m[2],ctx)}
 m=s.match(new RegExp('^將(?:待辦|任務)'+quoted+'(標為完成|重新開啟)$'))
 if(m)return {kind:'task-status',title:m[1].trim(),status:m[2]==='標為完成'?'done':'todo'}
 m=s.match(new RegExp('^將(?:待辦|任務)'+quoted+'優先順序改為(P[1-4])$','i'))
 if(m)return {kind:'task-priority',title:m[1].trim(),priority:m[2].toUpperCase() as Priority}
 const query=s.match(/^查詢(.*?)(行程|待辦|任務|事務)(?:「([^」]{1,200})」)?$/)||s.match(/^(.*?)有(?:什麼|哪些)(行程|待辦|任務|事務)$/)
 if(query){
  const period=query[1].trim(),target=query[2]==='行程'?'event':query[2]==='事務'?'both':'task',keyword=query[3]?.trim()??null
  const scope=target==='task'&&period==='逾期'?'overdue':target==='task'&&(!period||period==='全部未完成')?'all-open':'range'
  const r=range(scope==='range'?period:'今天',ctx)
  return {kind:'query',target,keyword,scope,...r}
 }
 throw Error('不支援或指令不明確。請使用範例格式，名稱加上「」，一次只修改一項；不支援刪除或批次修改。')
}

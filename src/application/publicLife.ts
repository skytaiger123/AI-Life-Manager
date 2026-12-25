import {z} from 'zod'
export const cityLabels={taipei:'台北',newtaipei:'新北',taoyuan:'桃園',taichung:'台中',tainan:'台南',kaohsiung:'高雄'} as const
export const currencyLabels={USD:'美元',JPY:'日圓',EUR:'歐元',KRW:'韓元',GBP:'英鎊',HKD:'港幣'} as const
export type City=keyof typeof cityLabels
export type Currency=keyof typeof currencyLabels
const isoDate=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>{const n=new Date(d+'T00:00:00Z');return !isNaN(n.getTime())&&n.toISOString().slice(0,10)===d})
const envelope=z.object({fetchedAt:z.number().int().positive(),data:z.unknown()})
const holidayRows=z.array(z.object({date:z.string().regex(/^\d{8}$/),year:z.coerce.string(),name:z.string().max(200).nullish(),isholiday:z.enum(['是','否']),holidaycategory:z.string().max(200).nullish(),description:z.string().max(1500).nullish()})).min(1).max(400)
const rate=z.object({date:isoDate,base:z.string().length(3),quote:z.literal('TWD'),rate:z.number().positive().finite()})
const weather=z.object({timezone:z.literal('Asia/Taipei'),daily:z.object({time:z.array(isoDate).length(2),weather_code:z.array(z.number().int().min(0).max(99)).length(2),temperature_2m_max:z.array(z.number().finite().min(-80).max(70)).length(2),temperature_2m_min:z.array(z.number().finite().min(-80).max(70)).length(2),precipitation_probability_max:z.array(z.number().min(0).max(100).nullable()).length(2)})})
export type Holiday={date:string;name:string;description:string}
export type Forecast={date:string;code:number;high:number;low:number;rain:number|null}
export function parseHolidays(raw:unknown,year:number):Holiday[]{
 const rows=holidayRows.parse(raw),seen=new Set<string>()
 const result:Holiday[]=[]
 for(const row of rows){const date=isoDate.parse(row.date.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3'));if(row.year!==String(year)||!date.startsWith(String(year)+'-')||seen.has(date))throw Error('日期不一致');seen.add(date)
 if(row.isholiday==='是'&&row.holidaycategory!=='星期六、星期日'&&(row.name||row.holidaycategory))result.push({date,name:row.name||(row.holidaycategory==='補假'?row.description:null)||row.holidaycategory||'政府機關放假',description:row.description??''})}
 return result.sort((a,b)=>a.date.localeCompare(b.date))
}
export function parseRate(raw:unknown,base:Currency){const value=rate.parse(raw);if(value.base!==base)throw Error('幣別不一致');return value}
export function parseWeather(raw:unknown):Forecast[]{const {daily:d}=weather.parse(raw);return d.time.map((date,i)=>{if(d.temperature_2m_min[i]>d.temperature_2m_max[i]||(i>0&&date<=d.time[i-1]))throw Error('預報資料不一致');return {date,code:d.weather_code[i],high:d.temperature_2m_max[i],low:d.temperature_2m_min[i],rain:d.precipitation_probability_max[i]}})}
export function weatherLabel(code:number){return code===0?'晴朗':code>=1&&code<=3?'多雲':[45,48].includes(code)?'霧':[51,53,55,56,57].includes(code)?'毛毛雨':[61,63,65,66,67].includes(code)?'雨':[71,73,75,77].includes(code)?'雪':[80,81,82].includes(code)?'陣雨':[85,86].includes(code)?'陣雪':[95,96,99].includes(code)?'雷雨':'其他天氣'}
export type PublicResult<T>={data:T;fetchedAt:number;cached:boolean}
const prefix='alm.public-life.v1.'
function fromRaw<T>(raw:unknown,parse:(d:unknown)=>T,cached:boolean):PublicResult<T>{const e=envelope.parse(raw);if(e.fetchedAt>Date.now()+60000)throw Error('時間無效');return {data:parse(e.data),fetchedAt:e.fetchedAt,cached}}
export function readPublic<T>(key:string,parse:(d:unknown)=>T):PublicResult<T>|null{try{const raw=localStorage.getItem(prefix+key);return raw?fromRaw(JSON.parse(raw),parse,true):null}catch{return null}}
export async function fetchPublic<T>(key:string,query:string,parse:(d:unknown)=>T,signal?:AbortSignal):Promise<PublicResult<T>>{
 const response=await fetch('/api/life/'+query,{method:'POST',headers:{'X-ALM-Public':'1'},credentials:import.meta.env.VITE_ALM_HOSTED==='true'?'same-origin':'omit',cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})
 if(response.status===401&&import.meta.env.VITE_ALM_HOSTED==='true')window.location.assign('/access')
 if(!response.ok||!response.headers.get('content-type')?.includes('json'))throw Error('來源暫時無法取得。請使用本機網頁版並稍後再試。')
 const raw:unknown=await response.json(),result=fromRaw(raw,parse,false)
 if(signal?.aborted)throw Error('查詢已取消')
 try{localStorage.setItem(prefix+key,JSON.stringify(raw))}catch{/* storage is optional */}
 return result
}
export function clearPublic(){try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k)}catch{/* inaccessible storage */}}

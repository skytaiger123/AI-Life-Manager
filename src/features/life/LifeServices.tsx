import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Link} from 'react-router-dom'
import {CloudSun,CalendarDays,Coins,RefreshCw,Trash2} from 'lucide-react'
import {Card,PageHeader} from '../../components/Ui'
import {androidBridge} from '../../application/androidAlarms'
import {cityLabels,currencyLabels,parseHolidays,parseRate,parseWeather,weatherLabel,readPublic,fetchPublic,clearPublic,type City,type Currency,type PublicResult} from '../../application/publicLife'
const taiwanToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
function Query<T>({cacheKey,query,parse,disabled=false,children}:{cacheKey:string;query:string;parse:(raw:unknown)=>T;disabled?:boolean;children:(data:T)=>ReactNode}){
 const [result,setResult]=useState<PublicResult<T>|null>(()=>readPublic(cacheKey,parse)),[loading,setLoading]=useState(false),[error,setError]=useState('')
 const controller=useRef<AbortController|null>(null)
 useEffect(()=>()=>controller.current?.abort(),[])
 async function refresh(){if(controller.current||disabled)return;const c=new AbortController();controller.current=c;setLoading(true);setError('')
 try{const data=await fetchPublic(cacheKey,query,parse,c.signal);if(!c.signal.aborted)setResult(data)}
 catch{if(!c.signal.aborted)setError('目前無法取得來源資料。請確認網路並稍後再試。')}
 finally{if(!c.signal.aborted){setLoading(false);controller.current=null}}}
 return <div className="life-query"><button className="primary" onClick={()=>void refresh()} disabled={loading||disabled}><RefreshCw size={16}/>{loading?'查詢中…':'查詢／更新'}</button>
 {error&&<p role="alert" className="warning">{error}{result?'；下方保留先前資料，並非即時資訊。':''}</p>}
 {result?<><p className="life-source-time" role="status">{result.cached?'本機快取 · 非即時':'已取得資料（可能為伺服器快取）'} · 取得時間 {new Date(result.fetchedAt).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'})}</p>{children(result.data)}</>:<p className="muted">尚無資料。請手動查詢。</p>}</div>
}
function Weather({native}:{native:boolean}){
 const [city,setCity]=useState<City>('kaohsiung'),[trial,setTrial]=useState(false)
 return <Card title="出門天氣" className="life-card"><div className="life-kind"><CloudSun size={25}/><span>今日與明日預報</span></div><label className="field">城市<select value={city} onChange={e=>setCity(e.target.value as City)}>{Object.entries(cityLabels).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label className="check"><input type="checkbox" checked={trial} disabled={native} onChange={e=>setTrial(e.target.checked)}/>僅供個人非商業測試，確認後才查詢天氣</label>
 <Query key={city} cacheKey={'weather.'+city} query={'weather?city='+city+'&trial=1'} parse={parseWeather} disabled={!trial||native}>{data=><div className="weather-days">{data.map(d=><div className="life-result" key={d.date}><small>{d.date} · {cityLabels[city]}</small><strong>{weatherLabel(d.code)}</strong><span>{d.low}～{d.high}°C · 降雨 {d.rain===null?'—':d.rain+'%'}</span>{d.rain!==null&&d.rain>=50&&<small>外出可準備雨具。</small>}</div>)}</div>}</Query>
 <p className="muted">資料：<a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>（CC BY 4.0）。免費服務限非商業使用，正式商用須另行審查。不是防災警報。</p></Card>
}
function Holidays({native}:{native:boolean}){
 const thisYear=Number(taiwanToday().slice(0,4)),[year,setYear]=useState(thisYear),[all,setAll]=useState(false)
 return <Card title="台灣放假日" className="life-card"><div className="life-kind"><CalendarDays size={25}/><span>政府行政機關辦公日曆</span></div><label className="field">年份<select value={year} onChange={e=>{setYear(+e.target.value);setAll(false)}}>{[thisYear-1,thisYear,thisYear+1].map(y=><option key={y}>{y}</option>)}</select></label>
 <Query key={year} cacheKey={'holidays.'+year} query={'holidays?year='+year} parse={raw=>parseHolidays(raw,year)} disabled={native}>{data=>{
 const upcoming=data.filter(d=>d.date>=taiwanToday()),shown=all?data:upcoming.slice(0,5)
 return <><p className="muted">{all?'本年度來源所列非一般週末假日':'接下來的非一般週末假日（最多 5 筆）'}。</p>{shown.length?shown.map(d=><div className="life-holiday" key={d.date}><div><strong>{d.date}</strong><div>{d.name}</div></div><Link className="action-link" to={'/calendar?view=day&date='+d.date}>查看日期</Link></div>):<p>目前查得的資料中沒有符合的日期。</p>}<button onClick={()=>setAll(v=>!v)}>{all?'只看接下來假日':'查看全年假日'}</button></>
 }}</Query><p className="muted">資料：<a href="https://data.ntpc.gov.tw/datasets/308DCD75-6434-45BC-A95F-584DA4FED251" target="_blank" rel="noreferrer">新北市政府人事處</a>（政府資料開放授權條款第1版）。僅供政府辦公日曆參考，不代表個人或企業實際休假，不自動寫入任何行程。</p></Card>
}
function Rates({native}:{native:boolean}){
 const [base,setBase]=useState<Currency>('USD'),[amount,setAmount]=useState('100'),n=Number(amount),valid=amount.trim()!==''&&Number.isFinite(n)&&n>=0&&n<=1e9
 return <Card title="外幣換算" className="life-card"><div className="life-kind"><Coins size={25}/><span>外幣兌換新台幣參考值</span></div><div className="form-grid"><label className="field">外幣<select value={base} onChange={e=>setBase(e.target.value as Currency)}>{Object.entries(currencyLabels).map(([id,name])=><option key={id} value={id}>{name} {id}</option>)}</select></label><label className="field">金額（僅在本機換算）<input type="number" min="0" max="1000000000" value={amount} onChange={e=>setAmount(e.target.value)}/></label></div>
 <Query key={base} cacheKey={'rate.'+base} query={'rate?base='+base} parse={raw=>parseRate(raw,base)} disabled={native}>{d=><div className="life-result"><small>參考匯率日期 {d.date}</small><span>1 {base} = {d.rate} TWD</span><strong>{valid?'NT$ '+(n*d.rate).toLocaleString('zh-TW',{maximumFractionDigits:2}):'請輸入有效金額'}</strong></div>}</Query>
 <p className="muted">資料：<a href="https://frankfurter.dev/" target="_blank" rel="noreferrer">Frankfurter</a> 綜合參考匯率，非即時交易報價；未含銀行手續費、價差。</p></Card>
}
export function LifeServices(){
 const native=Boolean(androidBridge()),[revision,setRevision]=useState(0)
 return <><PageHeader title="生活資訊" description="需要時再查詢，不打擾日常工作。"/><div className="stage-notice"><span>{native?'Android 離線版不開啟外網權限。即時生活資訊請使用 Windows 本機網頁版。':'按下查詢才連線。只傳城市固定座標、年份或幣別；不傳行事曆、待辦、姓名、GPS 或金額。離線可讀取本機已保存的公開資料。'}</span></div><div key={revision} className="life-grid">{import.meta.env.VITE_ALM_HOSTED==='true'?<Card title="出門天氣"><p>公開版暫不啟用天氣來源，等待使用條件確認。</p></Card>:<Weather native={native}/> }<Holidays native={native}/><Rates native={native}/></div><p><a href="https://github.com/public-apis/public-apis" target="_blank" rel="noreferrer">Public APIs 公開資料來源目錄</a></p><div className="row life-footer"><button onClick={()=>{clearPublic();setRevision(v=>v+1)}}><Trash2 size={16}/>清除本機生活資訊快取</button><small className="muted">僅刪除此瀏覽器的公開資料快取；不會刪除您的行程、鬧鐘或任務。</small></div></>
}

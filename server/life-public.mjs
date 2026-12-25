// Same-origin, fixed-provider public data gateway. No data from the planner is accepted.
const cities={taipei:[25.04,121.56],newtaipei:[25.01,121.46],taoyuan:[24.99,121.30],taichung:[24.15,120.67],tainan:[22.99,120.20],kaohsiung:[22.63,120.30]}
const currencies=new Set(['USD','JPY','EUR','KRW','GBP','HKD'])
function only(q,keys){return [...q.keys()].length===keys.length&&keys.every(k=>q.getAll(k).length===1)}
export function resolvePublicQuery(path,q){
 if(path==='/api/life/holidays'&&only(q,['year'])&&/^20\d\d$/.test(q.get('year'))&&+q.get('year')>=2018){
  const url=new URL('https://data.ntpc.gov.tw/api/datasets/308dcd75-6434-45bc-a95f-584da4fed251/json')
  url.searchParams.set('$filter','year eq '+q.get('year'));url.searchParams.set('size','400');return {url,ttl:86400000}
 }
 if(path==='/api/life/rate'&&only(q,['base'])&&currencies.has(q.get('base')))return {url:new URL('https://api.frankfurter.dev/v2/rate/'+q.get('base')+'/TWD'),ttl:3600000}
 if(path==='/api/life/weather'&&only(q,['city','trial'])&&q.get('trial')==='1'&&Object.hasOwn(cities,q.get('city'))){
  const [lat,lon]=cities[q.get('city')],url=new URL('https://api.open-meteo.com/v1/forecast')
  for(const [k,v] of Object.entries({latitude:lat,longitude:lon,daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',timezone:'Asia/Taipei',forecast_days:2}))url.searchParams.set(k,String(v))
  return {url,ttl:900000}
 }
 return null
}
async function boundedJson(response){
 if(!response.ok||!response.body||!response.headers.get('content-type')?.includes('json'))throw Error('upstream not available')
 const reader=response.body.getReader(),chunks=[];let bytes=0
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>512*1024)throw Error('response too large');chunks.push(value)}}finally{await reader.cancel().catch(()=>{})}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export function createPublicLife({origin='http://127.0.0.1:4173',fetcher=fetch,now=Date.now}={}){
 const cache=new Map(),pending=new Map();let lastWindow=0,attempts=0
 return async(req,res)=>{
  const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(JSON.stringify(value))}
  if(req.method!=='POST'){send(405,{error:'僅接受手動查詢'});return}
  if(req.headers.origin!==origin||req.headers['x-alm-public']!=='1'||(req.headers['content-length']&&req.headers['content-length']!=='0')||req.headers['transfer-encoding']){send(403,{error:'請由本 App 手動查詢'});return}
  const u=new URL(req.url,origin),query=resolvePublicQuery(u.pathname,u.searchParams)
  if(!query){send(400,{error:'不支援的公開資料查詢'});return}
  const key=query.url.href,old=cache.get(key),time=now()
  if(old&&time-old.fetchedAt<query.ttl){send(200,old);return}
  try{
   let work=pending.get(key)
   if(!work){
    if(time-lastWindow>=60000){lastWindow=time;attempts=0}
    if(attempts>=20||pending.size>=4){send(429,{error:'查詢頻繁，請稍後再試'});return}
    attempts++
    work=(async()=>{const response=await fetcher(query.url,{method:'GET',headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(12000)});const data=await boundedJson(response),item={fetchedAt:now(),data};cache.set(key,item);if(cache.size>32)cache.delete(cache.keys().next().value);return item})()
    pending.set(key,work)
   }
   try{send(200,await work)}finally{if(pending.get(key)===work)pending.delete(key)}
  }catch{send(502,{error:'來源暫時無法取得，請稍後重試'})}
 }
}

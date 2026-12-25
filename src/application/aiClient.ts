import {validateRemote,type Context} from '../domain/assistant/parser'
export async function requestAi(text:string,ctx:Context){
 const requestId=crypto.randomUUID()
 try{
  const response=await fetch('http://127.0.0.1:8787/api/assistant/parse',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId,text,locale:'zh-Hant',timeZone:ctx.timeZone,requestNow:ctx.now,allowedCategories:ctx.categories}),signal:AbortSignal.timeout(23000)})
  const raw=await response.json()
  if(!response.ok)throw Error(typeof raw?.error?.message==='string'?raw.error.message:'AI 後端暫時無法使用')
  if(raw.requestId!==requestId)throw Error('AI 回傳的請求識別碼不一致')
  return validateRemote(raw.proposal,ctx,text)
 }catch(e){throw Error('AI 解析未完成，未寫入資料。可切換本機模式。'+(e instanceof Error?' '+e.message:''))}
}

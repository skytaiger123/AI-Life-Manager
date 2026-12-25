import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createPublicLife,resolvePublicQuery} from './life-public.mjs'
const url=(path)=>new URL(path,'http://127.0.0.1:4173')
test('only fixed providers and exact query parameters accepted',()=>{
 for(const path of ['/api/life/rate?base=USD&url=https://evil.test','/api/life/rate?base=USD&base=JPY','/api/life/rate?base=BTC','/api/life/weather?city=kaohsiung','/api/life/weather?city=GPS&trial=1','/api/life/holidays?year=2027%20or%201%3D1','/api/life/unknown?year=2027']){
  const u=url(path);assert.equal(resolvePublicQuery(u.pathname,u.searchParams),null)
 }
 const u=url('/api/life/holidays?year=2027'),h=resolvePublicQuery(u.pathname,u.searchParams)
 assert.equal(h.url.hostname,'data.ntpc.gov.tw');assert.equal(h.url.searchParams.get('$filter'),'year eq 2027')
 const w=url('/api/life/weather?city=kaohsiung&trial=1');assert.equal(resolvePublicQuery(w.pathname,w.searchParams).url.hostname,'api.open-meteo.com')
})
async function withGateway(fn,fetcher,now=Date.now){
 const app=createPublicLife({origin:'http://127.0.0.1:4173',fetcher,now}),server=createServer((req,res)=>void app(req,res))
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port
 const req=(path,options={})=>fetch(base+path,{method:'POST',headers:{Origin:'http://127.0.0.1:4173','X-ALM-Public':'1'},...options})
 try{await fn(req)}finally{await new Promise(r=>server.close(r))}
}
test('no unauthorized or malformed request reaches provider; only fixed query sent and no user data',async()=>{
 let calls=0
 await withGateway(async req=>{
  assert.equal((await req('/api/life/rate?base=USD',{method:'GET'})).status,405)
  assert.equal((await req('/api/life/rate?base=USD',{headers:{Origin:'https://evil.test','X-ALM-Public':'1'}})).status,403)
  assert.equal((await req('/api/life/rate?base=USD',{body:'private event'})).status,403)
  assert.equal((await req('/api/life/rate?base=USD&amount=100')).status,400)
  assert.equal(calls,0)
  assert.equal((await req('/api/life/rate?base=USD')).status,200)
  assert.equal(calls,1)
 },async(u,opts)=>{calls++;assert.equal(u.href,'https://api.frankfurter.dev/v2/rate/USD/TWD');assert.equal(opts.redirect,'error');assert.deepEqual(opts.headers,{Accept:'application/json'});return Response.json({base:'USD',quote:'TWD',rate:30,date:'2026-01-02'})})
})
test('inflight coalescing and TTL cache, provider failure not faked',async()=>{
 let calls=0,time=Date.now()
 await withGateway(async req=>{
  const a=await Promise.all([req('/api/life/rate?base=USD'),req('/api/life/rate?base=USD')]);assert.equal(calls,1)
  const first=await a[0].json();assert.equal(first.fetchedAt,time)
  await req('/api/life/rate?base=USD');assert.equal(calls,1)
  time+=3600001
  assert.equal((await req('/api/life/rate?base=USD')).status,502);assert.equal(calls,2)
 },async()=>{calls++;if(calls>1)throw Error('offline');await new Promise(r=>setTimeout(r,40));return Response.json({rate:30})},()=>time)
})
test('oversized or non-JSON upstream response rejected',async()=>{
 let calls=0
 await withGateway(async req=>{
  assert.equal((await req('/api/life/rate?base=USD')).status,502)
  assert.equal((await req('/api/life/rate?base=USD')).status,502)
 },async()=>++calls===1?new Response('x'.repeat(550000),{headers:{'Content-Type':'application/json'}}):new Response('<html>bad</html>'))
})

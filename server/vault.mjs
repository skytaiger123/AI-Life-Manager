// Optional single-process loopback vault, encrypted client-side. No cloud or external requests.
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {mkdir,readFile,writeFile,rename,unlink,readdir} from 'node:fs/promises'
import {join} from 'node:path'
const derive=promisify(scrypt)
const MAX=30*1024*1024
const TTL=30*60*1000
const COOKIE='alm_vault_session'
const digest=s=>createHash('sha256').update(s).digest('hex')
const token=()=>randomBytes(32).toString('hex')
const validName=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{3,40}$/.test(s)
const validPassword=s=>typeof s==='string'&&s.length>=12&&s.length<=128
const b64=(v,max)=>typeof v==='string'&&v.length<=max&&v.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(v)
function validCipher(text){
 if(typeof text!=='string'||Buffer.byteLength(text)>MAX)return false
 try{const v=JSON.parse(text);return !!v&&Object.keys(v).length===8&&v.format==='alm-encrypted-backup'&&v.version===1&&v.kdf==='PBKDF2-SHA256'&&v.iterations===600000&&v.cipher==='AES-256-GCM'&&b64(v.salt,24)&&Buffer.from(v.salt,'base64').length===16&&b64(v.iv,16)&&Buffer.from(v.iv,'base64').length===12&&b64(v.ciphertext,Math.ceil((20*1024*1024+16)/3)*4)&&Buffer.from(v.ciphertext,'base64').length>=16}catch{return false}
}
class HttpError extends Error{constructor(status,message){super(message);this.status=status}}
export function createVault({enabled=false,directory,origin='http://127.0.0.1:4173',clock=Date.now,maxAuth=10}={}){
 const sessions=new Map();let authWindow=clock(),attempts=0,inflight=false;let queue=Promise.resolve()
 const expectedHost=new URL(origin).host
 const file=id=>join(directory,id+'.json')
 const read=async id=>{try{return JSON.parse(await readFile(file(id),'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}}
 async function atomic(id,data){const path=file(id),temp=path+'.'+token()+'.tmp';try{await writeFile(temp,JSON.stringify(data),{mode:0o600,flag:'wx'});await rename(temp,path)}finally{await unlink(temp).catch(()=>{})}}
 function exclusive(fn){const result=queue.then(fn);queue=result.catch(()=>{});return result}
 function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))}
 function metadata(a){return {revision:a.revision,updatedAt:a.updatedAt}}
 function current(req){const t=(req.headers.cookie??'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);if(!t||!/^[a-f0-9]{64}$/.test(t))return null;const hash=digest(t),session=sessions.get(hash);if(!session)return null;if(session.expires<=clock()){sessions.delete(hash);return null}return {hash,...session}}
 function signIn(res,id,req){const prior=current(req);if(prior)sessions.delete(prior.hash);for(const [k,v] of sessions)if(v.expires<=clock())sessions.delete(k);if(sessions.size>=1000)throw new HttpError(429,'登入數量已達上限');const t=token();sessions.set(digest(t),{id,expires:clock()+TTL});res.setHeader('Set-Cookie',COOKIE+'='+t+'; Path=/api/vault; HttpOnly; SameSite=Strict; Max-Age=1800')}
 async function body(req,limit=4096){if(req.headers['content-type']?.split(';')[0]!=='application/json')throw new HttpError(415,'僅接受 JSON');if(Number(req.headers['content-length'])>limit)throw new HttpError(413,'請求過大');let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>limit)throw new HttpError(413,'請求過大');chunks.push(chunk)}try{const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!b||Array.isArray(b)||typeof b!=='object')throw Error();return b}catch{throw new HttpError(400,'JSON 格式錯誤')}}
 function authLimit(){if(clock()-authWindow>=60000){authWindow=clock();attempts=0}if(inflight||attempts>=maxAuth)throw new HttpError(429,'登入嘗試過多，請稍後再試');++attempts;inflight=true}
 return async(req,res)=>{
  try{
   if(req.headers.host!==expectedHost||req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')throw new HttpError(403,'禁止跨來源請求')
   const path=req.url
   if(req.method==='GET'&&path==='/api/vault/status'){
    if(!enabled)return json(res,200,{enabled:false,account:null,metadata:null})
    const session=current(req),a=session?await read(session.id):null
    return json(res,200,{enabled:true,account:a?{username:a.username,role:'owner'}:null,metadata:a?metadata(a):null})
   }
   if(!enabled)throw new HttpError(503,'本機備份服務尚未啟用')
   if(!['GET','POST','PUT'].includes(req.method))throw new HttpError(405,'不支援此操作')
   if(req.method!=='GET'&&req.headers.origin!==origin)throw new HttpError(403,'請由本機 App 操作')
   if(req.method==='POST'&&(path==='/api/vault/register'||path==='/api/vault/login')){
    authLimit()
    try{
     const {username,password}=await body(req);if(!validName(username)||!validPassword(password))throw new HttpError(400,'帳號或密碼格式不符')
     const id=digest(username.toLowerCase())
     await mkdir(directory,{recursive:true,mode:0o700})
     const account=await exclusive(async()=>{
      const a=await read(id)
      if(path.endsWith('/register')){
       if(a)throw new HttpError(409,'此帳號無法建立')
       if((await readdir(directory)).filter(x=>x.endsWith('.json')).length>=100)throw new HttpError(429,'本機帳號數量已達上限')
       const salt=randomBytes(16).toString('hex'),hash=(await derive(password,salt,64)).toString('hex')
       const created={username:username.toLowerCase(),salt,hash,revision:0,updatedAt:null,encrypted:null};await atomic(id,created);return created
      }
      const got=await derive(password,a?.salt??'00000000000000000000000000000000',64)
      const expected=Buffer.from(a?.hash??'0'.repeat(128),'hex')
      if(!a||expected.length!==got.length||!timingSafeEqual(got,expected))throw new HttpError(401,'帳號或密碼不正確')
      return a
     })
     signIn(res,id,req);return json(res,200,{enabled:true,account:{username:account.username,role:'owner'},metadata:metadata(account)})
    }finally{inflight=false}
   }
   if(req.method==='POST'&&path==='/api/vault/logout'){const session=current(req);if(session)sessions.delete(session.hash);res.setHeader('Set-Cookie',COOKIE+'=; Path=/api/vault; HttpOnly; SameSite=Strict; Max-Age=0');return json(res,200,{ok:true})}
   const session=current(req);if(!session)throw new HttpError(401,'請先登入本機備份帳號')
   if(path!=='/api/vault/snapshot')throw new HttpError(404,'無此服務')
   if(req.method==='GET'){
    const a=await read(session.id);if(!a)throw new HttpError(401,'帳號不存在')
    if(!a.encrypted)throw new HttpError(404,'尚無備份')
    return json(res,200,{...metadata(a),encrypted:a.encrypted})
   }
   if(req.method==='PUT'){
    const {expectedRevision,encrypted}=await body(req,MAX+65536)
    if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!validCipher(encrypted))throw new HttpError(400,'備份版本或加密格式不正確')
    const result=await exclusive(async()=>{
     if(!current(req))throw new HttpError(401,'登入已過期')
     const a=await read(session.id);if(!a)throw new HttpError(401,'帳號不存在')
     if(a.revision!==expectedRevision)throw new HttpError(409,'備份版本已改變，請重新讀取版本再決定是否覆寫')
     const next={...a,encrypted,revision:a.revision+1,updatedAt:new Date(clock()).toISOString()};await atomic(session.id,next);return metadata(next)
    })
    return json(res,200,result)
   }
   throw new HttpError(405,'不支援此操作')
  }catch(e){if(!res.headersSent)json(res,e instanceof HttpError?e.status:500,{error:e instanceof HttpError?e.message:'本機備份服務無法完成，請保留原始資料'})}
 }
}

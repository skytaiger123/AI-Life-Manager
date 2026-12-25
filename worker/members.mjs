// STEP23: independent invitation-only accounts. Platform identity is retained for site owner admin.
const M_COOKIE='__Host-alm_member',M_CSRF='__Host-alm_form',M_LIMIT=512*1024
const mRandom=(n=32)=>hex(crypto.getRandomValues(new Uint8Array(n)))
const mEscape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const mCookie=(name,v,max)=>name+'='+v+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+max
const mName=v=>String(v||'').trim().toLowerCase()
const mNameValid=v=>/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(v)
const mPasswordValid=v=>typeof v==='string'&&v.length>=12&&v.length<=128
const mStmt=(db,sql,...args)=>db.prepare(sql).bind(...args)
const mFirst=(d,s,...a)=>mStmt(d,s,...a).first()
const mRun=(d,s,...a)=>mStmt(d,s,...a).run()
const mAll=async(d,s,...a)=>(await mStmt(d,s,...a).all()).results
const mChanged=r=>Number(r.meta?.changes||0)
const mAudit=(d,event,id=null)=>d.batch([mStmt(d,'INSERT INTO alm_audit(event,member_id,created_at) VALUES(?,?,?)',event,id,Date.now()),mStmt(d,'DELETE FROM alm_audit WHERE id < (SELECT COALESCE(MAX(id),0)-5000 FROM alm_audit)')])
const mHash=(env,type,value)=>sign(type+':'+value,env.ALM_MEMBER_PEPPER)
async function mPassword(env,password,salt){
 // Pepper protects a stolen DB; Workers WebCrypto PBKDF2 uses 100k iterations.
 // Account passphrases >=12 chars, durable rate limits, unique random salt.
 const material=await crypto.subtle.importKey('raw',encoder.encode(await mHash(env,'password',password)),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:100000},material,256))
}
async function mRate(env,key,max,ms){
 const k=await mHash(env,'rate',key),start=Math.floor(Date.now()/ms)
 const row=await mFirst(env.DB,'INSERT INTO alm_rate(k,window,count,expires_at) VALUES(?,?,1,?) ON CONFLICT(k) DO UPDATE SET count=CASE WHEN window=excluded.window THEN count+1 ELSE 1 END,window=excluded.window,expires_at=excluded.expires_at RETURNING count',k,start,(start+1)*ms)
 if(crypto.getRandomValues(new Uint8Array(1))[0]<4)await mRun(env.DB,'DELETE FROM alm_rate WHERE expires_at<?',Date.now())
 return row.count<=max
}
function mPage(title,content,message='',status=200,nonce=mRandom(16),extra={}){
 const html=`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${mEscape(title)}｜AI 人生事務管家</title><style>*{box-sizing:border-box}body{background:#f0f5f8;color:#16374a;margin:0;font:16px system-ui,sans-serif;padding:24px}main{max-width:760px;margin:auto;background:#fff;border-radius:22px;padding:clamp(20px,4vw,36px);box-shadow:0 12px 44px #17374818}h1{font-size:27px}h2{font-size:19px;margin:24px 0 12px}p,small{line-height:1.7;color:#4c6575}label{display:block;margin:12px 0 6px;font-weight:600}input,select,button{font:inherit;padding:12px;border-radius:10px;border:1px solid #bed0d9;min-width:0;max-width:100%}input:not([type=hidden]),select{width:100%}button,.primary{display:inline-block;background:#087c73;color:white;cursor:pointer;padding:12px 20px;border:0;border-radius:10px;text-decoration:none;margin:12px 0}a{color:#087c73}section{border-top:1px solid #dfe7eb;padding-top:12px;margin-top:24px}.notice{background:#fff3d6;color:#734909;padding:12px;border-radius:10px}.row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}.entry{border:1px solid #dce8eb;border-radius:12px;padding:12px;margin:12px 0}.danger{background:#b13b3b}code{overflow-wrap:anywhere}details{margin:12px 0}nav{display:flex;gap:18px;flex-wrap:wrap}</style><main><h1>${mEscape(title)}</h1>${message?'<p role="alert" class="notice">'+mEscape(message)+'</p>':''}${content.replaceAll('__NONCE__',nonce)}</main></html>`
 const h=new Headers({...security,'Content-Type':'text/html; charset=utf-8',...extra});h.append('Set-Cookie',mCookie(M_CSRF,nonce,600));return new Response(html,{status,headers:h})
}
const mForm=(action,body,label)=>`<form method="post" action="${action}"><input type="hidden" name="csrf" value="__NONCE__">${body}<button type="submit">${label}</button></form>`
const mInput=(name,label,type='text',attrs='')=>`<label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" required ${attrs}>`
const mLogin=(message='',status=200)=>mPage('AI 人生事務管家｜會員登入',`<p>登入個人工作區，掌握今天的行程與待辦。</p>${mForm('/access/login',mInput('username','會員帳號','text','autocomplete="username" maxlength="40"')+mInput('password','個人密碼','password','autocomplete="current-password" maxlength="128"'),'登入')}<nav><a href="/access/register">首次註冊</a><a href="/access/recover">忘記密碼</a><a href="/admin">管理員</a><a href="/access/legacy">舊版會員登入</a></nav><p><small>首次註冊需由管理員發給你的個別邀請碼。會員不需 ChatGPT 帳號。現有舊資料不會自動搬移。</small></p>`,message,status)
const mRegister=(message='',status=200)=>mPage('建立個人會員',mForm('/access/register',mInput('invite','個別邀請碼','text','maxlength="64" autocomplete="off"')+mInput('username','會員帳號（3–40 位英數、底線、點、連字號）','text','maxlength="40" autocomplete="username"')+mInput('password','個人密碼（至少 12 字元）','password','minlength="12" maxlength="128" autocomplete="new-password"')+mInput('repeat','再次輸入個人密碼','password','minlength="12" maxlength="128" autocomplete="new-password"'),'建立會員')+'<p><a href="/access/independent">返回登入</a></p>',message,status)
const mRecover=(message='',status=200)=>mPage('重設會員密碼',mForm('/access/recover',mInput('username','會員帳號','text','maxlength="40"')+mInput('recovery','註冊時保存的一次性復原碼','text','maxlength="64" autocomplete="off"')+mInput('password','新密碼（至少 12 字元）','password','minlength="12" maxlength="128" autocomplete="new-password"')+mInput('repeat','再次輸入新密碼','password','minlength="12" maxlength="128" autocomplete="new-password"'),'重設密碼')+'<p>無需電子郵件。若遺失復原碼，管理員不能讀取或找回你的密碼及加密資料。</p><a href="/access/independent">返回登入</a>',message,status)
async function mFormRead(req,url){
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded'))return null
 const f=new URLSearchParams(new TextDecoder().decode(await readLimited(req.body,4096))),token=f.get('csrf')||''
 if(!/^[a-f0-9]{32}$/.test(token)||!equal(token,readCookie(req,M_CSRF))||!(sameOrigin(req,url)||((!req.headers.get('origin')||req.headers.get('origin')==='null')&&!['cross-site','same-site'].includes(req.headers.get('sec-fetch-site')))))return null
 return f
}
const mOwner=(req,env)=>Boolean(env.ALM_ADMIN_EMAIL&&req.headers.get('oai-authenticated-user-id')&&req.headers.get('oai-authenticated-user-email')?.toLowerCase()===env.ALM_ADMIN_EMAIL.toLowerCase())
async function mSession(req,env){
 const token=readCookie(req,M_COOKIE);if(!/^[a-f0-9]{64}$/.test(token))return null
 const tokenHash=await digest(token)
 const r=await mFirst(env.DB,'SELECT m.id,m.username,m.role,s.token_hash FROM alm_sessions s JOIN alm_members m ON m.id=s.member_id WHERE s.token_hash=? AND s.expires_at>? AND m.status=\'active\'',tokenHash,Date.now())
 return r||null
}
async function mLoginSession(env,member){
 const token=mRandom(),tokenHash=await digest(token),now=Date.now()
 await env.DB.batch([mStmt(env.DB,'DELETE FROM alm_sessions WHERE expires_at<=?',now),mStmt(env.DB,'DELETE FROM alm_sessions WHERE member_id=? AND token_hash NOT IN (SELECT token_hash FROM alm_sessions WHERE member_id=? ORDER BY expires_at DESC LIMIT 9)',member.id,member.id),mStmt(env.DB,'INSERT INTO alm_sessions(token_hash,member_id,expires_at) VALUES(?,?,?)',tokenHash,member.id,now+28800000)])
 return redirect('/',mCookie(M_COOKIE,token,28800))
}
async function mAdmin(req,env,url,ip){
 if(!mOwner(req,env)){
  if(!req.headers.get('oai-authenticated-user-id'))return mPage('管理員登入','<p>僅網站擁有者可進入管理後台。</p><a class="primary" href="/signin-with-chatgpt?return_to=%2Fadmin" target="_top">使用擁有者的 ChatGPT 帳號登入</a><p><a href="/access/independent">返回會員登入</a></p>', '',200)
  return send('沒有管理員權限',403)
 }
 const db=env.DB;let notice=''
 if(req.method==='POST'){
  const f=await mFormRead(req,url);if(!f)return send('表單安全檢查未通過',403)
  if(!await mRate(env,'admin:'+ip,40,60000))return send('操作過於頻繁',429)
  const action=f.get('action'),id=f.get('id')||''
  if(action==='invite'){
   const label=String(f.get('label')||'').trim().slice(0,100),code=mRandom(16)
   if(!label)return send('請輸入邀請標籤',400)
   const total=await mFirst(db,'SELECT COUNT(*) AS count FROM alm_invites WHERE used_by IS NULL AND revoked=0 AND expires_at>?',Date.now())
   if(total.count>=100)return send('有效邀請碼數量已達上限',409)
   await mRun(db,'INSERT INTO alm_invites(code_hash,label,expires_at,created_at) VALUES(?,?,?,?)',await mHash(env,'invite',code),label,Date.now()+7*86400000,Date.now())
   await mAudit(db,'invite.created');notice='新邀請碼（僅顯示這一次，有效 7 天）：'+code
  }else if(action==='revoke'){
   await mRun(db,'UPDATE alm_invites SET revoked=1 WHERE code_hash=? AND used_by IS NULL',id);await mAudit(db,'invite.revoked');notice='邀請碼已撤銷'
  }else if(['disable','enable','member','local_only','delete'].includes(action)){
   const target=await mFirst(db,'SELECT id,username FROM alm_members WHERE id=?',id);if(!target)return send('會員不存在',404)
   if(action==='delete'){
    if(f.get('confirm')!==target.username)return send('刪除確認不符，未刪除',400)
    await db.batch([mStmt(db,'DELETE FROM alm_snapshots WHERE member_id=?',id),mStmt(db,'DELETE FROM alm_sessions WHERE member_id=?',id),mStmt(db,'DELETE FROM alm_members WHERE id=?',id),mStmt(db,'INSERT INTO alm_audit(event,member_id,created_at) VALUES(?,?,?)','member.deleted',id,Date.now())]);notice='會員及雲端加密快照已刪除；裝置上的本機資料不會被遠端清除。'
   }else if(action==='disable'||action==='enable'){
    await db.batch([mStmt(db,'UPDATE alm_members SET status=? WHERE id=?',action==='disable'?'disabled':'active',id),mStmt(db,'DELETE FROM alm_sessions WHERE member_id=?',id)]);await mAudit(db,'member.'+action,id);notice='會員狀態已更新'
   }else{await mRun(db,'UPDATE alm_members SET role=? WHERE id=?',action,id);await mAudit(db,'member.role.changed',id);notice='同步權限已更新'}
  }else return send('不支援的操作',400)
 }else if(req.method!=='GET')return send('方法不支援',405)
 const members=await mAll(db,'SELECT id,username,status,role,created_at FROM alm_members ORDER BY created_at DESC LIMIT 200'),invites=await mAll(db,'SELECT code_hash,label,expires_at,used_by,revoked FROM alm_invites ORDER BY created_at DESC LIMIT 100'),events=await mAll(db,'SELECT event,member_id,created_at FROM alm_audit ORDER BY id DESC LIMIT 100')
 const form=(action,id,label)=>mForm('/admin',`<input type="hidden" name="action" value="${action}"><input type="hidden" name="id" value="${mEscape(id)}">`,label)
 return mPage('會員管理後台','<nav><a href="/access/independent">會員登入</a><a href="/signout-with-chatgpt?return_to=%2Faccess" target="_top">登出管理員</a></nav><p>管理員只能管理帳號與權限，無法讀取個人加密行程。</p><section><h2>新增一次性邀請碼</h2>'+mForm('/admin','<input type="hidden" name="action" value="invite">'+mInput('label','邀請標籤','text','maxlength="100"'),'產生邀請碼')+invites.map(x=>`<div class="entry"><strong>${mEscape(x.label)}</strong><p>${x.used_by?'已使用':x.revoked?'已撤銷':x.expires_at<Date.now()?'已過期':'可用'} · ${new Date(x.expires_at).toISOString().slice(0,10)}</p>${!x.used_by&&!x.revoked?form('revoke',x.code_hash,'撤銷邀請'):''}</div>`).join('')+'</section><section><h2>會員（最近 200 筆）</h2>'+members.map(x=>`<div class="entry"><strong>${mEscape(x.username)}</strong><p>${x.status==='active'?'啟用':'停用'} · ${x.role==='member'?'可同步':'僅本機'}</p><div class="row">${form(x.status==='active'?'disable':'enable',x.id,x.status==='active'?'停用':'啟用')}${form(x.role==='member'?'local_only':'member',x.id,x.role==='member'?'停用同步':'允許同步')}</div><details><summary>刪除會員與雲端快照</summary>${mForm('/admin','<input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="'+mEscape(x.id)+'">'+mInput('confirm','輸入完整會員帳號確認永久刪除'),'永久刪除')}</details></div>`).join('')+'</section><section><h2>最近安全稽核（100 筆）</h2>'+events.map(x=>'<p>'+new Date(x.created_at).toISOString()+' · '+mEscape(x.event)+(x.member_id?' · '+mEscape(x.member_id.slice(0,8)):'')+'</p>').join('')+'</section>',notice)
}
function mValidEncrypted(raw){
 if(typeof raw!=='string'||encoder.encode(raw).length>M_LIMIT)return false
 try{const v=JSON.parse(raw);return Object.keys(v).length===8&&v.format==='alm-encrypted-backup'&&v.version===1&&v.kdf==='PBKDF2-SHA256'&&v.iterations===600000&&v.cipher==='AES-256-GCM'&&typeof v.salt==='string'&&v.salt.length===24&&typeof v.iv==='string'&&v.iv.length===16&&typeof v.ciphertext==='string'&&v.ciphertext.length>=24&&[v.salt,v.iv,v.ciphertext].every(x=>/^[A-Za-z0-9+/]+={0,2}$/.test(x)&&x.length%4===0)&&atob(v.salt).length===16&&atob(v.iv).length===12&&atob(v.ciphertext).length>=16}catch{return false}
}
async function mSnapshot(req,env,url,s,ip){
 if(s.role!=='member')return json({error:'此會員僅允許本機使用'},403)
 if(!await mRate(env,'sync:'+s.id+':'+ip,30,60000))return json({error:'操作頻繁，請稍後'},429)
 const db=env.DB
 if(req.method==='GET'){const r=await mFirst(db,'SELECT revision,encrypted,updated_at FROM alm_snapshots WHERE member_id=?',s.id);return json(r||{revision:0,encrypted:null,updated_at:null})}
 if(req.method!=='POST'||!sameOrigin(req,url)||req.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'不支援的操作'},403)
 const v=JSON.parse(new TextDecoder().decode(await readLimited(req.body,M_LIMIT+32768)))
 if(Object.keys(v).length!==2||!Number.isSafeInteger(v.revision)||v.revision<0||!mValidEncrypted(v.encrypted))return json({error:'只接受有效加密快照，最大 512 KB'},400)
 const now=Date.now(),r=await mRun(db,"INSERT INTO alm_snapshots(member_id,revision,encrypted,updated_at) SELECT ?,1,?,? WHERE ?=0 AND EXISTS(SELECT 1 FROM alm_members WHERE id=? AND status='active' AND role='member') ON CONFLICT(member_id) DO UPDATE SET revision=alm_snapshots.revision+1,encrypted=excluded.encrypted,updated_at=excluded.updated_at WHERE alm_snapshots.revision=?",s.id,v.encrypted,now,v.revision,s.id,v.revision)
 // INSERT SELECT only inserts for initial revision; existing revisions use conditional UPDATE.
 let changed=mChanged(r)
 if(!changed&&v.revision>0){const update=await mRun(db,"UPDATE alm_snapshots SET revision=revision+1,encrypted=?,updated_at=? WHERE member_id=? AND revision=? AND EXISTS(SELECT 1 FROM alm_members WHERE id=? AND status='active' AND role='member')",v.encrypted,now,s.id,v.revision,s.id);changed=mChanged(update)}
 if(!changed)return json({error:'雲端版本已變更或權限已撤銷，請重新讀取後再確認'},409)
 await mAudit(db,'snapshot.saved',s.id);return json({revision:v.revision+1,updated_at:now})
}
async function memberV17(req,env,url,ip){
 if(!env.DB||!env.ALM_MEMBER_PEPPER||env.ALM_MEMBER_PEPPER.length<32||!env.ALM_ADMIN_EMAIL)return send('會員服務尚未設定，請稍後再試',503)
 const p=url.pathname,db=env.DB
 if(p==='/admin')return mAdmin(req,env,url,ip)
 if((p==='/access'||p==='/access/independent')&&req.method==='GET')return await mSession(req,env)?redirect('/'):mLogin()
 if(p==='/access/register'&&req.method==='GET')return mRegister()
 if(p==='/access/recover'&&req.method==='GET')return mRecover()
 if(['/access/login','/access/register','/access/recover'].includes(p)&&req.method==='POST'){
  const form=await mFormRead(req,url);if(!form)return mLogin('安全檢查未通過，請重新操作',403)
  const name=mName(form.get('username')),pw=form.get('password')||'',now=Date.now()
  if(!await mRate(env,'auth-ip:'+ip,20,600000)||!await mRate(env,'auth-user:'+name,8,600000))return mLogin('嘗試次數過多，請稍後再試',429)
  if(p==='/access/register'){
   const invite=(form.get('invite')||'').trim().toLowerCase()
   if(!mNameValid(name)||!mPasswordValid(pw)||pw!==form.get('repeat')||!/^[a-f0-9]{32}$/.test(invite))return mRegister('請確認帳號、邀請碼和兩次密碼格式',400)
   const h=await mHash(env,'invite',invite),id=mRandom(16),salt=mRandom(16),recovery=mRandom(24),passwordHash=await mPassword(env,pw,salt),recoveryHash=await mHash(env,'recovery',recovery)
   try{
    const r=await db.batch([mStmt(db,"INSERT INTO alm_members(id,username,password_hash,salt,recovery_hash,status,role,created_at) SELECT ?,?,?,?,?,'active','member',? WHERE EXISTS(SELECT 1 FROM alm_invites WHERE code_hash=? AND used_by IS NULL AND revoked=0 AND expires_at>?)",id,name,passwordHash,salt,recoveryHash,now,h,now),mStmt(db,'UPDATE alm_invites SET used_by=? WHERE code_hash=? AND used_by IS NULL AND revoked=0 AND expires_at>? AND EXISTS(SELECT 1 FROM alm_members WHERE id=?)',id,h,now,id)])
    if(!mChanged(r[0])||!mChanged(r[1]))return mRegister('邀請碼無效、已使用或過期',400)
   }catch{return mRegister('帳號已使用或註冊未成功',409)}
   await mAudit(db,'member.registered',id)
   return mPage('會員已建立','<p>請在安全位置保存以下一次性復原碼。遺失後無法用它重設密碼。</p><p><code>'+recovery+'</code></p><a class="primary" href="/access/independent">前往登入</a>')
  }
  const m=mNameValid(name)?await mFirst(db,'SELECT * FROM alm_members WHERE username=?',name):null
  if(p==='/access/recover'){
   if(!mPasswordValid(pw)||pw!==form.get('repeat'))return mRecover('請確認新密碼格式及兩次輸入',400)
   const recovery=(form.get('recovery')||'').trim().toLowerCase(),hash=await mHash(env,'recovery',recovery)
   if(!m||m.status!=='active'||!/^[a-f0-9]{48}$/.test(recovery)||!equal(hash,m.recovery_hash)){await mAudit(db,'recovery.failed');return mRecover('復原資料無效',401)}
   const salt=mRandom(16),fresh=mRandom(24),r=await db.batch([mStmt(db,"UPDATE alm_members SET password_hash=?,salt=?,recovery_hash=? WHERE id=? AND recovery_hash=? AND status='active'",await mPassword(env,pw,salt),salt,await mHash(env,'recovery',fresh),m.id,hash),mStmt(db,'DELETE FROM alm_sessions WHERE member_id=?',m.id)])
   if(!mChanged(r[0]))return mRecover('復原碼已失效',409)
   await mAudit(db,'password.recovered',m.id);return mPage('密碼已重設','<p>舊復原碼已失效，請保存新的復原碼：</p><code>'+fresh+'</code><p><a href="/access/independent">重新登入</a></p>')
  }
  const hash=await mPassword(env,pw.slice(0,128),m?.salt||'00000000000000000000000000000000')
  if(!m||m.status!=='active'||!mPasswordValid(pw)||!equal(hash,m.password_hash)){await mAudit(db,'login.failed');return mLogin('帳號或密碼不正確，或會員已停用',401)}
  await mAudit(db,'login.success',m.id);return mLoginSession(env,m)
 }
 const session=await mSession(req,env)
 if(p==='/access/logout'&&req.method==='POST'){
  if(!sameOrigin(req,url))return send('拒絕跨站請求',403)
  if(session)await mRun(db,'DELETE FROM alm_sessions WHERE token_hash=?',session.token_hash)
  return redirect('/access/independent',mCookie(M_COOKIE,'',0))
 }
 if(!session)return p.startsWith('/api/')||p.startsWith('/assets/')||p.includes('.')?send('需要會員登入',401):redirect('/access/independent')
 if(p==='/account'){
  if(req.method==='POST'){
   const f=await mFormRead(req,url);if(!f)return send('表單安全檢查未通過',403)
   if(!await mRate(env,'account:'+session.id,5,600000))return send('操作過於頻繁',429)
   const m=await mFirst(db,'SELECT * FROM alm_members WHERE id=?',session.id),old=f.get('old')||'',pw=f.get('password')||''
   if(!mPasswordValid(pw)||pw!==f.get('repeat')||!equal(await mPassword(env,old.slice(0,128),m.salt),m.password_hash))return send('密碼資料有誤，沒有變更',400)
   const salt=mRandom(16),fresh=mRandom(24)
   const r=await db.batch([mStmt(db,"UPDATE alm_members SET password_hash=?,salt=?,recovery_hash=? WHERE id=? AND password_hash=? AND status='active'",await mPassword(env,pw,salt),salt,await mHash(env,'recovery',fresh),m.id,m.password_hash),mStmt(db,'DELETE FROM alm_sessions WHERE member_id=?',m.id)])
   if(!mChanged(r[0]))return send('帳號已變更，請重新登入',409)
   await mAudit(db,'password.changed',m.id);return mPage('密碼已變更','<p>其他工作階段已失效。請妥善保存新復原碼：</p><code>'+fresh+'</code><p><a href="/access/independent">重新登入</a></p>','',200,mRandom(16),{'Set-Cookie':mCookie(M_COOKIE,'',0)})
  }
  if(req.method!=='GET')return send('方法不支援',405)
  return mPage('個人帳號','<p>會員：'+mEscape(session.username)+'</p><nav><a href="/">返回今日總覽</a><a href="/sync">加密跨裝置同步</a></nav><section><h2>變更個人密碼</h2>'+mForm('/account',mInput('old','目前密碼','password','maxlength="128" autocomplete="current-password"')+mInput('password','新密碼（至少 12 字元）','password','maxlength="128" minlength="12" autocomplete="new-password"')+mInput('repeat','再次輸入新密碼','password','maxlength="128" minlength="12" autocomplete="new-password"'),'變更密碼')+'</section>')
 }
 const scope=await digest('alm.member.v2:'+session.id)
 if(p==='/api/access/session')return json({authenticated:true,scope,role:session.role})
 if(p==='/api/member/snapshot')return mSnapshot(req,env,url,session,ip)
 if(p.startsWith('/api/life/'))return life(req,url,ip)
 if(p.startsWith('/api/')||p==='/sw.js'||p.includes('manifest'))return send('不提供此服務',404)
 if(!['GET','HEAD'].includes(req.method))return send('方法不支援',405)
 const item=ASSETS[p]||(!p.includes('.')?ASSETS['/index.html']:null);if(!item)return send('找不到資源',404)
 let body=Uint8Array.from(atob(item.data),c=>c.charCodeAt(0));if(item.type.startsWith('text/html'))body=encoder.encode(new TextDecoder().decode(body).replace('<head>','<head><meta name="alm-member-scope" content="'+scope+'"><meta name="alm-member-mode" content="independent">'))
 return send(req.method==='HEAD'?null:body,200,{'Content-Type':item.type})
}

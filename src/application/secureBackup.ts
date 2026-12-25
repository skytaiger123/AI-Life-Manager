import {parseBackup} from './backup'
export const MAX_CLEAR_BYTES=20*1024*1024
export const MAX_ENCRYPTED_BYTES=30*1024*1024
export const KDF_ITERATIONS=600000
const encoder=new TextEncoder()
const decoder=new TextDecoder('utf-8',{fatal:true})
export type EncryptedBackup={format:'alm-encrypted-backup';version:1;kdf:'PBKDF2-SHA256';iterations:600000;cipher:'AES-256-GCM';salt:string;iv:string;ciphertext:string}
const aad=encoder.encode('alm-encrypted-backup:v1:PBKDF2-SHA256:600000:AES-256-GCM')
function encode(bytes:Uint8Array){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
function decode(v:string){if(!/^[A-Za-z0-9+/]+={0,2}$/.test(v)||v.length%4!==0)throw Error('加密備份格式不正確');const s=atob(v);const bytes=Uint8Array.from(s,c=>c.charCodeAt(0));if(encode(bytes)!==v)throw Error('加密備份格式不正確');return bytes}
function passphrase(p:string){if(p.length<12||p.length>128)throw Error('加密密語必須為 12–128 個字元')}
async function key(p:string,salt:Uint8Array<ArrayBuffer>){passphrase(p);if(!globalThis.crypto?.subtle)throw Error('此環境不支援安全加密，請使用 HTTPS 或本機預覽');const material=await crypto.subtle.importKey('raw',encoder.encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:KDF_ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export function parseEncrypted(text:string):EncryptedBackup{
 if(encoder.encode(text).length>MAX_ENCRYPTED_BYTES)throw Error('加密備份超過 30 MB')
 const v=JSON.parse(text)
 if(!v||Object.keys(v).length!==8||v.format!=='alm-encrypted-backup'||v.version!==1||v.kdf!=='PBKDF2-SHA256'||v.iterations!==KDF_ITERATIONS||v.cipher!=='AES-256-GCM'||typeof v.salt!=='string'||typeof v.iv!=='string'||typeof v.ciphertext!=='string'||v.salt.length!==24||v.iv.length!==16||v.ciphertext.length>Math.ceil((MAX_CLEAR_BYTES+16)/3)*4)throw Error('不支援的加密備份格式')
 if(decode(v.salt).length!==16||decode(v.iv).length!==12||decode(v.ciphertext).length<16)throw Error('加密備份內容無效')
 return v as EncryptedBackup
}
export async function encryptBackup(raw:string,p:string):Promise<string>{
 passphrase(p);parseBackup(raw)
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await key(p,salt)
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},k,encoder.encode(raw))
 const envelope:EncryptedBackup={format:'alm-encrypted-backup',version:1,kdf:'PBKDF2-SHA256',iterations:KDF_ITERATIONS,cipher:'AES-256-GCM',salt:encode(salt),iv:encode(iv),ciphertext:encode(new Uint8Array(ciphertext))}
 return JSON.stringify(envelope)
}
export async function decryptBackup(encrypted:string,p:string):Promise<string>{
 const v=parseEncrypted(encrypted),k=await key(p,decode(v.salt));let raw:string
 try{raw=decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(v.iv),additionalData:aad,tagLength:128},k,decode(v.ciphertext)))}catch{throw Error('密語不正確或加密檔案已損壞')}
 parseBackup(raw);return raw
}

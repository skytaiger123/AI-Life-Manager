import {androidBridge} from './androidAlarms'
export async function downloadFile(name:string,text:string,type:string){
 const b=androidBridge()
 if(b){
  const id=crypto.randomUUID()
  return new Promise<void>((resolve,reject)=>{
   const cleanup=()=>{window.removeEventListener('alm-android-export',handler);clearTimeout(timer)}
   const handler=(event:Event)=>{const d=(event as CustomEvent<{id:string;ok:boolean}>).detail;if(d?.id!==id)return;cleanup();if(d.ok)resolve();else reject(Error('檔案未儲存（已取消或寫入失敗）'))}
   const timer=window.setTimeout(()=>{cleanup();reject(Error('未收到檔案儲存確認'))},300000)
   window.addEventListener('alm-android-export',handler)
   try{b.saveDocument(id,name,type,text)}catch(e){cleanup();reject(e)}
  })
 }
 const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}

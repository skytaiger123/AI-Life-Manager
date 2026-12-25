export type VaultMetadata={revision:number;updatedAt:string|null}
export type VaultStatus={enabled:boolean;account:null|{username:string;role:'owner'};metadata:VaultMetadata|null}
export async function vaultRequest<T>(path:string,method='GET',body?:unknown):Promise<T>{
 let response:Response
 try{response=await fetch('/api/vault/'+path,{method,credentials:'same-origin',cache:'no-store',headers:body===undefined?undefined:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)})}catch{throw Error('本機備份服務未連線；離線資料仍保留')}
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('請使用啟用本機備份服務的正式預覽版')
 const data=await response.json()
 if(!response.ok)throw Error(typeof data.error==='string'?data.error:'本機備份服務錯誤')
 return data as T
}

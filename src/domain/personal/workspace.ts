import type {Task} from '../models'
import {deadline,priority,taskDate} from '../productivity/logic'
import {addDays} from '../../shared/time/date'
export const workspaceModes=['general','business','student'] as const
export type WorkspaceMode=typeof workspaceModes[number]
export const workspaceKey='workspaceViewV1'
export function readWorkspace(preferences:Record<string,unknown>):WorkspaceMode{
 const value=preferences[workspaceKey]
 if(workspaceModes.includes(value as WorkspaceMode))return value as WorkspaceMode
 const mode=(preferences.personalV1 as {mode?:unknown}|null)?.mode
 return mode==='owner'||mode==='manager'?'business':'general'
}
export function workspaceTasks(tasks:Task[],day:string,zone:string,now=Date.now()){
 const end=addDays(day,7),open=tasks.filter(t=>t.status!=='done')
 const due=open.filter(t=>{const d=taskDate(t,zone);return !!d&&d<end&&deadline(t)>now}).sort((a,b)=>deadline(a)-deadline(b)||priority(a,now).localeCompare(priority(b,now))||a.id.localeCompare(b.id))
 const overdue=open.filter(t=>deadline(t)<=now).sort((a,b)=>deadline(a)-deadline(b)||a.id.localeCompare(b.id))
 const important=open.filter(t=>priority(t,now)==='P1'||priority(t,now)==='P2').sort((a,b)=>priority(a,now).localeCompare(priority(b,now))||(deadline(a)-deadline(b)||0)||a.id.localeCompare(b.id))
 return {due,overdue,important,open}
}

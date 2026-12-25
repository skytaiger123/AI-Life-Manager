import {useEffect,useState} from 'react'
import {calendarService,type Snapshot} from './calendarService'
export function useCalendar(){
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[error,setError]=useState(''),[attempt,setAttempt]=useState(0)
 useEffect(()=>{let alive=true;let subscription:{unsubscribe:()=>void}|undefined
  calendarService.initialize().then(()=>{if(alive)subscription=calendarService.subscribe(s=>{if(alive){setSnapshot(s);setError('')}},err=>{if(alive)setError(String(err))})}).catch(err=>{if(alive)setError(String(err))})
  return()=>{alive=false;subscription?.unsubscribe()}
 },[attempt])
 return {snapshot,error,retry:()=>{setError('');setAttempt(a=>a+1)}}
}

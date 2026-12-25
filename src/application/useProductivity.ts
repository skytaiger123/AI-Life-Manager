import {useEffect,useState} from 'react'
import {productivity,type WorkSnapshot} from './productivity'
export function useProductivity(){const [snapshot,setSnapshot]=useState<WorkSnapshot|null>(null),[error,setError]=useState('');useEffect(()=>{let active=true;let sub:{unsubscribe:()=>void}|undefined;productivity.initialize().then(()=>{if(active)sub=productivity.subscribe(s=>{if(active)setSnapshot(s)},e=>{if(active)setError(String(e))})}).catch(e=>{if(active)setError(String(e))});return()=>{active=false;sub?.unsubscribe()}},[]);return {snapshot,error}}

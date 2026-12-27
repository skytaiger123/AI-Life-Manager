import {useSyncExternalStore} from 'react'

import {sampleTone,validTone,type AlarmTone} from './alarmTones'
export type {AlarmTone} from './alarmTones'
export type AudioStatus='locked'|'ready'|'muted'
let audio:AudioContext|null=null
// Device-local preference, scoped to the independently authenticated member.
function preferenceKey(){return 'alm.alarm-tone.v1:'+(typeof document==='undefined'?'local':document.querySelector<HTMLMetaElement>('meta[name="alm-member-scope"]')?.content||'local')}
function readTone():AlarmTone{try{const v=localStorage.getItem(preferenceKey());return validTone(v)?v:'standard'}catch{return 'standard'}}
let tone:AlarmTone=readTone()
let decoded:{tone:AlarmTone;buffer:AudioBuffer}|null=null
let loading:{tone:AlarmTone;promise:Promise<void>}|null=null
export function getAlarmTone(){return tone}
export function selectAlarmTone(next:AlarmTone){if(!validTone(next))return;tone=next;try{localStorage.setItem(preferenceKey(),next)}catch{/* device preference optional */}notify()}
let muted=false
const listeners=new Set<()=>void>()
const active=new Set<AudioScheduledSourceNode>()
const notify=()=>listeners.forEach(fn=>fn())
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}}
export function audioStatus():AudioStatus{return muted?'muted':audio?.state==='running'&&(!sampleTone(tone)||decoded?.tone===tone)?'ready':'locked'}
export function audioReady(){return audioStatus()==='ready'}
export function useAlarmAudio(){return useSyncExternalStore(subscribe,audioStatus,()=> 'locked' as AudioStatus)}
export async function enableAlarmAudio(next?:AlarmTone){
 if(next)selectAlarmTone(next)
 const AudioCtor=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext
 if(!AudioCtor)throw Error('此瀏覽器不支援鬧鐘音效')
 if(!audio||audio.state==='closed'){audio=new AudioCtor();decoded=null;loading=null;audio.addEventListener('statechange',notify)}
 muted=false
 let timeout:ReturnType<typeof setTimeout>|undefined
 try{await Promise.race([audio.resume(),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('瀏覽器未允許音效，請再次點擊啟用')),3000)})])}finally{clearTimeout(timeout);notify()}
 if(audio.state!=='running')throw Error('瀏覽器未允許音效，請再次點擊啟用')
 const selected=tone,sample=sampleTone(selected),ctx=audio
 if(sample&&decoded?.tone!==selected){
  if(loading?.tone!==selected){
   const promise=(async()=>{
    try{
     const response=await fetch(sample.url,{signal:AbortSignal.timeout(12000)})
     if(!response.ok)throw Error('音檔下載失敗')
     const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
     if(tone===selected&&audio===ctx)decoded={tone:selected,buffer}
    }catch{throw Error('無法載入「'+sample.label+'」，請檢查網路或改選標準響鈴')}
   })()
   loading={tone:selected,promise}
  }
  const job=loading
  try{await job.promise}finally{if(loading===job)loading=null;notify()}
 }
}
function stopPlayback(){for(const source of active){try{source.stop()}catch{/* already stopped */}}active.clear()}
export function ringAlarm(){
 if(!audio||!audioReady())return false
 const ctx=audio,t=ctx.currentTime
 stopPlayback()
 if(sampleTone(tone)){
  const buffer=decoded?.tone===tone?decoded.buffer:null
  if(!buffer)return false
  const source=ctx.createBufferSource(),gain=ctx.createGain()
  source.buffer=buffer;gain.gain.value=.85
  source.connect(gain);gain.connect(ctx.destination);active.add(source)
  source.onended=()=>{active.delete(source);source.disconnect();gain.disconnect()}
  source.start();return true
 }
 // Audible, non-musical alternating alarm pulses; bounded duration and peak.
 const pattern=tone==='soft'?[0,0.4,1.1,1.5]:tone==='urgent'?[0,.26,.52,.78,1.35,1.61,1.87,2.13,2.7,2.96,3.22,3.48]:[0,.38,.76,1.5,1.88,2.26,3,3.38,3.76]
 for(const [i,start] of pattern.entries()){
  const osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.type=tone==='soft'?'sine':'triangle';osc.frequency.value=tone==='soft'?520:i%2?880:740
  const peak=tone==='soft'?0.22:tone==='urgent'?0.42:0.35
  gain.gain.setValueAtTime(0,t+start);gain.gain.linearRampToValueAtTime(peak,t+start+.025);gain.gain.exponentialRampToValueAtTime(.001,t+start+.22)
  osc.connect(gain);gain.connect(ctx.destination);active.add(osc)
  osc.onended=()=>{active.delete(osc);osc.disconnect();gain.disconnect()}
  osc.start(t+start);osc.stop(t+start+.24)
 }
 return true
}
export async function muteAlarmAudio(){
 muted=true
 stopPlayback();notify()
 if(audio?.state==='running')await audio.suspend()
}

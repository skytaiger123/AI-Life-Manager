import {useSyncExternalStore} from 'react'

export type AlarmTone='soft'|'standard'|'urgent'
export type AudioStatus='locked'|'ready'|'muted'
let audio:AudioContext|null=null
let tone:AlarmTone='standard'
let muted=false
const listeners=new Set<()=>void>()
const active=new Set<OscillatorNode>()
const notify=()=>listeners.forEach(fn=>fn())
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn)}}
export function audioStatus():AudioStatus{return muted?'muted':audio?.state==='running'?'ready':'locked'}
export function audioReady(){return audioStatus()==='ready'}
export function useAlarmAudio(){return useSyncExternalStore(subscribe,audioStatus,()=> 'locked' as AudioStatus)}
export async function enableAlarmAudio(next?:AlarmTone){
 if(next)tone=next
 const AudioCtor=window.AudioContext??(window as Window&{webkitAudioContext?:typeof AudioContext}).webkitAudioContext
 if(!AudioCtor)throw Error('此瀏覽器不支援鬧鐘音效')
 if(!audio||audio.state==='closed'){audio=new AudioCtor();audio.addEventListener('statechange',notify)}
 muted=false
 let timeout:ReturnType<typeof setTimeout>|undefined
 try{await Promise.race([audio.resume(),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>reject(Error('瀏覽器未允許音效，請再次點擊啟用')),3000)})])}finally{clearTimeout(timeout);notify()}
 if(audio.state!=='running')throw Error('瀏覽器未允許音效，請再次點擊啟用')
}
export function ringAlarm(){
 if(!audio||!audioReady())return false
 const ctx=audio,t=ctx.currentTime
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
 for(const osc of active){try{osc.stop()}catch{/* already stopped */}}
 active.clear();notify()
 if(audio?.state==='running')await audio.suspend()
}

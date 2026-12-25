export type AlarmTone='soft'|'standard'|'urgent'
let audio:AudioContext|null=null
let tone:AlarmTone='standard'
export function audioReady(){return audio?.state==='running'}
export async function enableAlarmAudio(next:AlarmTone){
 tone=next
 audio??=new AudioContext()
 await audio.resume()
 if(audio.state!=='running')throw Error('瀏覽器未允許音效')
}
export function ringAlarm(){
 if(!audio||audio.state!=='running')return false
 const ctx=audio,t=ctx.currentTime,beats=tone==='soft'?[0,0.35]:tone==='urgent'?[0,0.22,0.44,0.8,1.02,1.24]:[0,0.32,0.64]
 for(const start of beats){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.value=tone==='soft'?440:tone==='urgent'?880:660;gain.gain.setValueAtTime(0,t+start);gain.gain.linearRampToValueAtTime(0.12,t+start+0.025);gain.gain.exponentialRampToValueAtTime(0.001,t+start+0.18);osc.connect(gain);gain.connect(ctx.destination);osc.start(t+start);osc.stop(t+start+0.2)}
 return true
}
export async function muteAlarmAudio(){if(audio?.state==='running')await audio.suspend()}

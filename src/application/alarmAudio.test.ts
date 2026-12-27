import {afterEach,describe,expect,it,vi} from 'vitest'
class MockAudio {
 state:AudioContextState='suspended'
 currentTime=10
 destination={}
 count=0
 peaks:number[]=[]
 starts:number[]=[]
 stops:number[]=[]
 addEventListener(){}
 async resume(){this.state='running'}
 async suspend(){this.state='suspended'}
 createOscillator(){this.count++;return {type:'sine',frequency:{value:0},connect:vi.fn(),disconnect:vi.fn(),start:(t:number)=>this.starts.push(t),stop:(t:number)=>this.stops.push(t),onended:null}}
 createGain(){return {gain:{setValueAtTime:vi.fn(),linearRampToValueAtTime:(gain:number)=>this.peaks.push(gain),exponentialRampToValueAtTime:vi.fn()},connect:vi.fn(),disconnect:vi.fn()}}
}
async function setup(){
 vi.resetModules()
 const ctx=new MockAudio()
 vi.stubGlobal('window',{AudioContext:vi.fn(function(){return ctx})})
 const m=await import('./alarmAudio')
 return {m,ctx:()=>ctx}
}
afterEach(()=>vi.unstubAllGlobals())
describe('alarm sound readiness and pulse output',()=>{
 it('does not report success before browser permits audio; emits repeated standard pulses after unlock',async()=>{
  const {m,ctx}=await setup()
  expect(m.ringAlarm()).toBe(false)
  await m.enableAlarmAudio('standard')
  expect(m.audioStatus()).toBe('ready')
  expect(m.ringAlarm()).toBe(true)
  expect(ctx().count).toBe(9)
  expect(ctx().peaks).toEqual(Array(9).fill(.35))
  expect(ctx().starts.at(-1)!-ctx().starts[0]).toBeGreaterThan(3)
 })
 it('stops playback and blocks new rings when muted, then can re-enable',async()=>{
  const {m,ctx}=await setup()
  await m.enableAlarmAudio('urgent');expect(m.ringAlarm()).toBe(true)
  expect(ctx().count).toBe(12)
  await m.muteAlarmAudio()
  expect(m.audioStatus()).toBe('muted');expect(m.ringAlarm()).toBe(false)
  expect(ctx().stops).toHaveLength(24)
  await m.enableAlarmAudio('soft');expect(m.ringAlarm()).toBe(true)
  expect(ctx().count).toBe(16)
 })
 it('reports unsupported browser rather than pretending to ring',async()=>{
  vi.resetModules();vi.stubGlobal('window',{})
  const m=await import('./alarmAudio')
  await expect(m.enableAlarmAudio()).rejects.toThrow('不支援')
  expect(m.audioStatus()).toBe('locked');expect(m.ringAlarm()).toBe(false)
 })
})

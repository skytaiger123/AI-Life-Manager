import {afterEach,describe,expect,it,vi} from 'vitest'
class MockAudio {
 state:AudioContextState='suspended'
 currentTime=10
 destination={}
 count=0
 peaks:number[]=[]
 starts:number[]=[]
 stops:number[]=[]
 bufferStarts=0
 decodeCount=0
 async decodeAudioData(){this.decodeCount++;return {duration:8}}
 createBufferSource(){return {buffer:null,connect:vi.fn(),disconnect:vi.fn(),start:()=>{this.bufferStarts++},stop:()=>{this.stops.push(0)},onended:null}}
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

describe('uploaded ringtone playback',()=>{
 it('loads the selected MP3, plays a decoded buffer for real reminders, reuses it after navigation, and stops when muted',async()=>{
  const {m,ctx}=await setup()
  const fetchMock=vi.fn(async(path:string)=>({ok:Boolean(path),arrayBuffer:async()=>new ArrayBuffer(12)}))
  vi.stubGlobal('fetch',fetchMock)
  m.selectAlarmTone('mp3-08')
  expect(m.getAlarmTone()).toBe('mp3-08');expect(m.ringAlarm()).toBe(false)
  await m.enableAlarmAudio()
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/assets/alarm-08.mp3')
  expect(m.audioStatus()).toBe('ready')
  expect(m.ringAlarm()).toBe(true)
  expect(ctx().bufferStarts).toBe(1)
  expect(ctx().count).toBe(0)
  await m.enableAlarmAudio()
  expect(ctx().decodeCount).toBe(1)
  await m.muteAlarmAudio()
  expect(m.ringAlarm()).toBe(false);expect(ctx().stops.length).toBe(1)
 })
 it('does not claim readiness when the MP3 cannot be loaded and permits standard fallback',async()=>{
  const {m}=await setup();vi.stubGlobal('fetch',vi.fn(async()=>({ok:false})))
  await expect(m.enableAlarmAudio('mp3-19')).rejects.toThrow('無法載入')
  expect(m.audioStatus()).toBe('locked');expect(m.ringAlarm()).toBe(false)
  await m.enableAlarmAudio('standard');expect(m.ringAlarm()).toBe(true)
 })
 it('restores the chosen tone from current member-scoped storage',async()=>{
  vi.resetModules()
  const saved=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>saved.get(k),setItem:(k:string,v:string)=>saved.set(k,v)})
  vi.stubGlobal('document',{querySelector:()=>({content:'member-a'})})
  const a=await import('./alarmAudio');a.selectAlarmTone('mp3-11')
  vi.resetModules();expect((await import('./alarmAudio')).getAlarmTone()).toBe('mp3-11')
  vi.stubGlobal('document',{querySelector:()=>({content:'member-b'})})
  vi.resetModules();expect((await import('./alarmAudio')).getAlarmTone()).toBe('standard')
 })
})

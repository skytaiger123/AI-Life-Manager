import {useState,useEffect} from 'react'
import {CheckCircle2,AlertCircle,Smartphone} from 'lucide-react'
import {Card} from '../../components/Ui'
import {androidBridge,androidStatus,buildAndroidQueue,type AndroidStatus} from '../../application/androidAlarms'
import {productivity} from '../../application/productivity'
export function AndroidAlarmControl(){
 const [status,setStatus]=useState<AndroidStatus|null>(()=>androidStatus()),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[confirmed,setConfirmed]=useState(false)
 const b=androidBridge()
 useEffect(()=>{const refresh=()=>setStatus(androidStatus());const t=setInterval(refresh,1000);window.addEventListener('alm-android-resume',refresh);return()=>{clearInterval(t);window.removeEventListener('alm-android-resume',refresh)}},[])
 if(!b||!status)return null
 async function action(fn:()=>Promise<string>|string){
  setBusy(true);try{const s=JSON.parse(await fn()) as AndroidStatus;setStatus(s);setMessage(s.error||'設定已處理，請核對下方系統狀態。');window.dispatchEvent(new Event('alm-android-change'))}catch{setMessage('操作失敗，請檢查權限及同步狀態。')}finally{setBusy(false)}
 }
 const ready=status.enabled&&status.exact&&status.notifications&&status.channel&&!status.error
 return <Card title="Android 背景鬧鐘" className="phone-alarm-panel"><div className={'phone-readiness '+(ready?'ready':'needs-setup')}>{ready?<CheckCircle2/>:<Smartphone/>}<div><strong>{ready?'手機背景提醒已設定':'手機背景提醒尚未設定完成'}</strong><small>{ready?'仍需確認實機響鈴':'依序完成權限、同步、響鈴測試。'}</small></div></div><p>開啟同步後，行程、任務及鬧鐘提醒會更新至本手機。</p>
 <div className="stack"><div className="phone-step"><h3>1. 允許手機提醒</h3><p>精準鬧鐘權限：{status.exact?'已允許':'尚未允許'} · 通知：{status.notifications&&status.channel?'已允許':'尚未允許或通知頻道已停用'}</p>
 <div className="row"><button onClick={()=>b.requestExact()}>設定精準鬧鐘權限</button><button onClick={()=>b.requestNotifications()}>允許通知</button><button onClick={()=>b.openNotificationSettings()}>通知與音效設定</button></div></div>
 <div className="phone-step"><h3>2. 啟用自動同步</h3><label className="check"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>我同意將本 App 的有效提醒同步至此手機原生鬧鐘（不含其他 App 鬧鐘）</label>
 <div className="row">{!status.enabled?<button className="primary" disabled={busy||!confirmed||!status.exact||!status.notifications||!status.channel} onClick={()=>void action(async()=>b.enable(JSON.stringify(buildAndroidQueue(await productivity.snapshot()))))}>啟用原生自動同步</button>:<><button className="primary" disabled={busy} onClick={()=>void action(async()=>b.replace(JSON.stringify(buildAndroidQueue(await productivity.snapshot()))))}>立即同步</button><button disabled={busy} onClick={()=>void action(()=>b.disable())}>關閉原生同步並取消排程</button></>}</div></div>
 <div className="phone-step"><h3>3. 測試手機響鈴</h3><div className="row"><button disabled={busy||!status.exact||!status.notifications||!status.channel} onClick={()=>void action(()=>b.test())}>15 秒後測試響鈴</button><button onClick={()=>b.stop()}>停止響鈴／取消測試</button></div></div>
 <p role="status">{status.enabled?'同步已啟用':'同步未啟用'} · 待安排 {status.queued} 項 · {status.scheduledAt>0?'系統下一次登記 '+new Date(status.scheduledAt).toLocaleString('zh-TW'):'目前無已登記的系統鬧鐘'}</p>
 {status.lastSignal&&<p>最近系統回報：{status.lastSignal}{status.lastSignalAt?' · '+new Date(status.lastSignalAt).toLocaleString('zh-TW'):''}（不代表已聽到鈴聲）</p>}{status.testAt>0&&<p>測試鬧鐘：{new Date(status.testAt).toLocaleTimeString('zh-TW')}</p>}
 {status.until>0&&<p>目前同步範圍至 {new Date(status.until).toLocaleDateString('zh-TW')}（最多90天／2000項，開啟 App 更新）{status.omitted>0?'；超額 '+status.omitted+' 項尚未同步':''}。</p>}
 {status.error&&<p role="alert">{status.error}</p>}{message&&<p role="status">{message}</p>}
 <small className="phone-limit"><AlertCircle size={17}/>手機關機、強制停止 App、權限撤銷、勿擾或原廠省電限制可能影響提醒。系統已登記不等於實際響鈴。請先測試鎖屏、音量及重啟。原生停止鈴聲不會標記任務完成。</small></div></Card>
}

import {useState} from 'react'
import {Smartphone,Copy} from 'lucide-react'
import {Card} from '../../components/Ui'
import {clockHandoff,handoffPayload,handoffText,nativePlan,shortcutUrl} from '../../application/nativeAlarms'
import type {WorkSnapshot} from '../../application/productivity'
export function NativeAlarmPanel({s}:{s:WorkSnapshot|null}){
 const [selected,setSelected]=useState(''),[platform,setPlatform]=useState<'android'|'ios'>(()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)?'ios':'android')
 const [status,setStatus]=useState(''),[checked,setChecked]=useState(''),[showText,setShowText]=useState(false)
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
 const rule=s?.rules.find(r=>r.id===selected&&r.enabled)
 let plan=null,problem=''
 try{if(s&&rule)plan=nativePlan(s,selected)}catch{problem='無法計算下次提醒，請檢查原行程或縮小重複規則。'}
 const h=plan?clockHandoff(plan,zone):null
 const key=plan?JSON.stringify([plan,platform,rule?.revision,zone]):''
 const textValue=plan?(platform==='android'&&h?.supported?handoffPayload(plan,zone):handoffText(plan,zone)):''
 function fresh(){
  if(!s||!rule)throw Error('請重新選擇提醒')
  const p=nativePlan(s,selected)
  if(!p||JSON.stringify([p,platform,rule.revision,zone])!==key)throw Error('提醒已到期或變更，請重新選擇並核對')
  return p
 }
 async function copy(){
  try{const p=fresh();const value=platform==='android'&&clockHandoff(p,zone).supported?handoffPayload(p,zone):handoffText(p,zone)
   await navigator.clipboard.writeText(value);setStatus('已複製設定資料。尚未建立手機鬧鐘。')
  }catch{setShowText(true);setStatus('無法直接複製；請核對下方資料並手動複製。')}
 }
 return <Card title="手機原生鬧鐘" className="native-alarm-panel">
  <p className="muted">重要事項建議使用手機時鐘。App 不會擅自新增或修改手機鬧鐘。</p>
  <div className="form-grid"><label className="field">手機系統<select value={platform} onChange={e=>{setPlatform(e.target.value as 'android'|'ios');setStatus('');setShowText(false)}}><option value="android">Android</option><option value="ios">iPhone</option></select></label>
  <label className="field">交接提醒<select value={selected} onChange={e=>{setSelected(e.target.value);setStatus('');setShowText(false)}}><option value="">選擇已啟用的提醒</option>{s?.rules.filter(r=>r.enabled).map(r=>{const item=r.ownerType==='event'?s.events.find(e=>e.id===r.ownerId&&e.status==='confirmed'):s.tasks.find(t=>t.id===r.ownerId&&t.status!=='done');return item?<option key={r.id} value={r.id}>{item.title} · {r.offsetMinutes?'提前 '+r.offsetMinutes+' 分鐘':'準時'}</option>:null})}</select></label></div>
  {problem&&<p role="alert">{problem}</p>}
  {selected&&!plan&&!problem&&<p>未找到未來的有效提醒（重複系列最多搜尋366天）。</p>}
  {plan&&h&&<div className="stack">
   <div className="warning"><strong>{plan.title}</strong>{plan.important&&<span className="tag"> 建議原生提醒</span>}<p>下次響鈴：{h.local.replace('T',' ')}（{zone}）{h.roundedUp?'，原生時鐘向上取整至分鐘':''}</p><small>{plan.repeat?'此為重複系列的下次提醒；不會自動建立整系列。':'此為單次提醒。'} {h.supported?'符合手機下一次相同時刻的條件。':'不是手機下一次相同時刻，或有時區歧義；請勿直接設定僅小時分鐘的鬧鐘，改用支援指定日期的提醒工具。'}</small></div>
   <div className="row"><button onClick={()=>void copy()}><Copy size={17}/>複製手機設定資料</button><button onClick={()=>setShowText(x=>!x)}>{showText?'隱藏資料':'查看設定資料'}</button>
   {platform==='ios'&&h.supported&&<button onClick={()=>{try{const url=shortcutUrl(fresh(),zone);if(!url)throw Error('時刻已不適用');setStatus('已要求開啟捷徑，請在手機時鐘確認是否建立。');window.location.href=url}catch{setStatus('無法交接，請手動設定。')}}}><Smartphone size={17}/>開啟 iPhone 捷徑</button>}</div>
   {showText&&<label className="field">手機設定資料<textarea readOnly value={textValue} rows={6} onFocus={e=>e.target.select()}/></label>}
   <p>{platform==='android'?'在手機時鐘手動設定上述時間；若已自行安裝專案附的 Android 交接助手，可貼上設定資料並交由時鐘確認。':'先依操作手冊建立「AI人生事務管家鬧鐘」捷徑，再於 iPhone 點擊開啟；亦可手動設定。'}</p>
   <label className="check"><input type="checkbox" checked={checked===key} onChange={e=>{if(e.target.checked){try{fresh();setChecked(key)}catch{setStatus('提醒已變更，請重新確認')}}else setChecked('')}}/>我已在手機時鐘核對鬧鐘日期、時間及音效（本頁暫記）</label>
   {checked===key&&<p role="status">您已手動確認；App 無法讀取手機鬧鐘狀態。</p>}
   <small>App 提醒仍啟用，可能同時響鈴。改期、刪除、暫停、還原資料或換裝置時，請手動更新或移除原生鬧鐘；不會自動同步。請勿將複製資料貼至不信任的 App。</small>
  </div>}
  {status&&<p role="status">{status}</p>}
 </Card>
}

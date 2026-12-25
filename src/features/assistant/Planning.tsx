import {useProductivity} from '../../application/useProductivity'
import {readProfile} from '../../domain/personal/profile'
import {useEffect,useRef,useState} from 'react'
import {Card,PageHeader,StageNotice,ActionLink} from '../../components/Ui'
import {planningService,type QueryResult,type ChangeView} from '../../application/planningService'
import {formatSlot,type DayPlan} from '../../domain/planning/planner'
import {toLocal} from '../../domain/calendar/engine'
import {addDays} from '../../shared/time/date'
const examples=['查詢今天行程','查詢本週事務','查詢逾期待辦','查詢待辦「報告」','將行程「課程會議」改到明天下午3點','將今天行程「課程會議」改到明天15:00','將待辦「行政報告」期限改為明天下午5點','將待辦「行政報告」優先順序改為P1','將待辦「行政報告」標為完成','將待辦「行政報告」重新開啟']
type PlanDraft={id:string;plan:DayPlan;expiresAt:number}
export function Planning(){
 const [today,setToday]=useState(''),[day,setDay]=useState(''),[durationOverride,setDuration]=useState<number|null>(null),[draft,setDraft]=useState<PlanDraft|null>(null),[selected,setSelected]=useState<string[]>([]),[planConsent,setPlanConsent]=useState(false)
 const [command,setCommand]=useState(''),[result,setResult]=useState<QueryResult|ChangeView|null>(null),[changeConsent,setChangeConsent]=useState(false),[warningConsent,setWarningConsent]=useState(false)
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('')
 const {snapshot}=useProductivity(),duration=durationOverride??(snapshot?readProfile(snapshot.settings.reportPreferences).focusMinutes:30)
 const lock=useRef(false)
 useEffect(()=>{let active=true;planningService.today().then(d=>{if(active){setToday(d);setDay(previous=>previous||d)}}).catch(e=>{if(active)setError(String(e))});return()=>{active=false}},[])
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError('');setMessage('');try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false);lock.current=false}}
 function clearPlan(){if(draft)planningService.cancel(draft.id);setDraft(null);setSelected([]);setPlanConsent(false)}
 function clearResult(){if(result?.kind==='change')planningService.cancel(result.id);setResult(null);setChangeConsent(false);setWarningConsent(false)}
 function editCommand(value:string){clearResult();setCommand(value)}
 const plan=draft?.plan
 return <><PageHeader title="智慧時間規劃" description="每日工作建議、智慧排序與安全自然語言操作"/>
 <StageNotice>全部使用本機規則與既有資料，不需 AI API。規劃或查詢不寫入正式資料；只有確認加入專注時段或確認修改後才更新資料庫。<br/>若有其他分頁更新資料，舊預覽需重新產生。</StageNotice>
 <div className="row"><ActionLink to="/assistant">返回自然語言新增</ActionLink><ActionLink to="/calendar">查看行事曆</ActionLink><ActionLink to="/tasks?filter=all">查看待辦</ActionLink></div>
 <div className="stack planner-stack">
 <Card title="每日智慧規劃">
 <div className="form-grid"><label className="field">規劃日期<input type="date" value={day} min={today||undefined} max={today?addDays(today,30):undefined} disabled={busy||!today} onChange={e=>{clearPlan();setDay(e.target.value)}}/></label><label className="field">任務未填時長時使用（分鐘）<input type="number" min={5} max={480} step={5} value={duration} disabled={busy} onChange={e=>{clearPlan();setDuration(+e.target.value)}}/></label></div>
 <button className="primary" disabled={busy||!day||!Number.isInteger(duration)||duration<5||duration>480} onClick={()=>void run(async()=>{clearPlan();const d=await planningService.plan(day,duration);setDraft(d);setSelected(d.plan.rows.filter(r=>r.slot).map(r=>r.task.id));setMessage('已產生規劃，尚未新增正式行程。')})}>產生每日智慧規劃</button>
 <p className="muted">依 P1–P4、期限、建立時間排序。在工作時段內避開已確認忙碌行程與緩衝，僅建議連續空檔；不擅自延長工作時間或拆分任務。</p>
 {plan&&<div className="stack">
 <div className="planner-metrics">{[['剩餘可用分鐘',plan.freeMinutes],['建議專注分鐘',plan.plannedMinutes],['到期未完成',plan.overdue],['行程衝突對數',plan.conflicts]].map(([label,n])=><div className="planner-stat" key={label}><small>{label}</small><strong>{n}</strong></div>)}</div>
 <h3>每日工作建議 · {plan.day} · {plan.zone}</h3>
 <ul className="integrity-list"><li>{plan.workDay?'依照個人設定工作日及剩餘工作時段安排。':'選定日期是設定的非工作日，不自動安排專注時段。'}</li>
 {plan.overdue>0&&<li>有 {plan.overdue} 筆逾期，建議先檢查期限及補救時段。</li>}
 {plan.conflicts>0&&<li>有 {plan.conflicts} 對重疊行程，可用下方修改指令檢查改期。</li>}
 {plan.rows.some(r=>r.priority==='P1')&&<li>優先檢查 P1 緊急且重要項目；人工優先度會覆寫自動排序。</li>}
 {plan.rows.some(r=>!r.slot)&&<li>無可用時段或有依賴的任務保留待辦，不會被刪除或擅自延期。</li>}
 {!plan.rows.length&&<li>目前無未完成任務。</li>}</ul>
 <details><summary>顯示既有行程與剩餘空檔</summary><div className="stack">{plan.occurrences.length?plan.occurrences.map(o=><div className="dashboard-event" key={o.master.id+o.key}><small>{o.event.timing.kind==='allDay'?'全天':toLocal(new Date(o.start).toISOString(),plan.zone).replace('T',' ')} · {o.event.availability==='busy'?'忙碌':'空閒'}</small><strong>{o.event.title}</strong></div>):<p>當日沒有行程</p>}<h4>可用工作空檔（安排前）</h4>{plan.free.length?plan.free.map(x=><p key={x.start}>{formatSlot(x,plan.zone)}</p>):<p>無可用工作空檔</p>}</div></details>
 <h3>智慧任務排序與建議時段</h3>
 {plan.omitted>0&&<p className="warning">僅分析前100項；尚有 {plan.omitted} 項未列入，請先整理較低優先度任務。</p>}
 {plan.rows.map((r,i)=><div className="planner-row" key={r.task.id}><div className="row"><span className="tag">{i+1} · {r.priority}</span><strong>{r.task.title}</strong></div><p className="muted">{r.reason} · {r.assumed?'預設':'預估'} {r.minutes} 分鐘</p><p>{r.slot?formatSlot(r.slot,plan.zone):'未安排'} · {r.note}</p>{r.slot&&<label className="check"><input type="checkbox" checked={selected.includes(r.task.id)} disabled={busy} onChange={e=>{setSelected(old=>e.target.checked?[...old,r.task.id]:old.filter(x=>x!==r.task.id));setPlanConsent(false)}}/>選擇專注時段：{r.task.title}</label>}</div>)}
 {selected.length>0&&<div className="preview-box"><p>將選取的 {selected.length} 筆建議新增為忙碌的「專注」行程；不修改原任務的期限、狀態或優先順序。請先確認時段。</p><label className="check"><input type="checkbox" checked={planConsent} disabled={busy} onChange={e=>setPlanConsent(e.target.checked)}/>我確認加入選取專注時段</label><button className="primary" disabled={busy||!planConsent} onClick={()=>void run(async()=>{const ids=await planningService.commitPlan(draft!.id,selected);clearPlan();setMessage('已新增 '+ids.length+' 筆專注時段；原任務仍保留。')})}>確認新增專注時段</button></div>}
 <button disabled={busy} onClick={clearPlan}>取消規劃</button>
 </div>}
 </Card>
 <Card title="自然語言查詢與修改">
 <label className="field">進階自然語言指令<textarea rows={3} maxLength={500} value={command} disabled={busy} onChange={e=>editCommand(e.target.value)} placeholder="例如：查詢明天行程"/></label>
 <button className="primary" disabled={!command.trim()||busy} onClick={()=>void run(async()=>{clearResult();const res=await planningService.execute(command);setResult(res);setMessage(res.kind==='query'?'查詢完成，沒有資料變更。':'修改預覽已產生，尚未寫入資料。')})}>解析進階指令</button>
 <details><summary>支援指令範例（點選填入）</summary><div className="stack">{examples.map(x=><button key={x} disabled={busy} className="assistant-example" onClick={()=>editCommand(x)}>{x}</button>)}</div></details>
 <p className="muted">一次一項，修改事務名稱使用「」。同名不明確時不猜測，請指定原日期或至行事曆／任務頁選定。重複行程只允許指定日期的單次異動，批次刪除及系列改動不支援。</p>
 {result?.kind==='query'&&<div className="stack"><h3>查詢結果</h3><p>{result.description} · {result.zone} · 行程 {result.eventCount} 項 · 待辦 {result.taskCount} 項</p>
 {result.events.map((e,i)=><div className="dashboard-event" key={i}><strong>{e.title}{e.series?'（重複）':''}</strong><small>{e.when}</small></div>)}
 {result.tasks.map((t,i)=><div className="work-row" key={i}><strong>{t.title}</strong><small>{t.status} · {t.due} · 優先度 {t.priority}</small></div>)}
 {!result.eventCount&&!result.taskCount&&<p>沒有符合資料。</p>}{(result.eventCount>50||result.taskCount>50)&&<p className="warning">各類只顯示前50筆，請縮小查詢範圍。</p>}</div>}
 {result?.kind==='change'&&<div className="preview-box"><h3>修改前後預覽：{result.title}</h3><div className="planner-row"><small>修改前</small><p>{result.before}</p></div><div className="planner-row"><small>修改後</small><p>{result.after}</p></div>
 {result.warnings.length>0?<><div className="warning">{result.warnings.map((x,i)=><p key={i}>{x}</p>)}</div>{result.alternatives.length>0&&<><h4>可重新預覽的替代時段</h4>{result.alternatives.map((a,i)=><button disabled={busy} key={i} className="assistant-example" onClick={()=>void run(async()=>{const next=await planningService.alternative(result.id,i);setResult(next);setChangeConsent(false);setWarningConsent(false);setMessage('已重新預覽替代時段，尚未寫入資料。')})}>{a.label}</button>)}</>}<label className="check"><input type="checkbox" checked={warningConsent} disabled={busy} onChange={e=>setWarningConsent(e.target.checked)}/>已理解警告，仍確認保留</label></>:<p className="ok">檢查範圍內無行程衝突警告或此操作為任務修改。</p>}
 <label className="check"><input type="checkbox" checked={changeConsent} disabled={busy} onChange={e=>setChangeConsent(e.target.checked)}/>我確認上述修改內容</label>
 <div className="row"><button className="primary" disabled={busy||!changeConsent||!!result.warnings.length&&!warningConsent} onClick={()=>void run(async()=>{await planningService.commitChange(result.id,warningConsent);clearResult();setMessage('修改已儲存。')})}>確認修改事務</button><button disabled={busy} onClick={clearResult}>取消修改</button></div><p className="muted">預覽20分鐘內有效，重新載入頁面或資料變更須再次預覽。</p></div>}
 </Card>
 </div>
 {message&&<p role="status" className="ok">{message}</p>}{error&&<p role="alert" className="warning">{error}</p>}
 </>
}

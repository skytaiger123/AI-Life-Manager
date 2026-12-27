import {useEffect,useRef,useState} from 'react'
import {Trash2} from 'lucide-react'
import {calendarService,type BulkEventKind,type BulkRemovalPreview} from '../application/calendarService'
export function BulkDeleteEvents({kind,count,disabled=false,onDeleted}:{kind:BulkEventKind;count:number;disabled?:boolean;onDeleted:(message:string)=>void}){
 const isAlarm=kind==='alarm',name=isAlarm?'鬧鐘':'行程',preserved=kind==='alarm'?'一般行程及待辦事項':'獨立鬧鐘及待辦事項'
 const [preview,setPreview]=useState<BulkRemovalPreview|null>(null),[input,setInput]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const ref=useRef<HTMLDialogElement>(null),hit=useRef(false)
 useEffect(()=>{if(preview&&!ref.current?.open)ref.current?.showModal()},[preview])
 async function open(){if(hit.current)return;hit.current=true;setBusy(true);setError('');setInput('');try{const p=await calendarService.previewBulkRemoval(kind);if(p.count)setPreview(p);else onDeleted('沒有可刪除的'+name)}catch(e){setError(String(e))}finally{hit.current=false;setBusy(false)}}
 function close(){if(hit.current)return;ref.current?.close();setPreview(null);setInput('');setError('')}
 async function confirm(){if(!preview||hit.current||(!isAlarm&&input!=='全部刪除'))return;hit.current=true;setBusy(true);setError('');try{const removed=await calendarService.removeAll(kind,preview.token,isAlarm?'確認':input);ref.current?.close();setPreview(null);onDeleted('已刪除全部 '+removed+' 筆'+name)}catch(e){setError(String(e))}finally{hit.current=false;setBusy(false)}}
 return <><button type="button" className="bulk-delete-button" disabled={disabled||busy||!count} onClick={()=>void open()}><Trash2 size={17}/>全部刪除{name}</button>
 {!preview&&error&&<p role="alert" className="warning">{error}</p>}
 {preview&&<dialog ref={ref} className="event-dialog bulk-delete-dialog" aria-label={'全部刪除'+name} onCancel={e=>{e.preventDefault();close()}}>
 <div className="stack"><h2>全部刪除{name}？</h2><p>將永久刪除目前會員工作區的全部 <strong>{preview.count} 筆{name}</strong>（不限日期、包含重複系列與相關提醒）。</p><p className="warning">此操作無法直接復原；建議先備份。{preserved}不會被刪除。</p>
 {!isAlarm&&<label className="field">請輸入「全部刪除」以確認<input value={input} onChange={e=>setInput(e.target.value)} autoComplete="off" disabled={busy}/></label>}{error&&<p role="alert" className="warning">{error}</p>}
 <div className="row"><button type="button" onClick={close} disabled={busy}>取消</button><button type="button" className="danger-btn" disabled={busy||(!isAlarm&&input!=='全部刪除')} onClick={()=>void confirm()}>{isAlarm?'確認':'確認全部刪除行程'}</button></div></div>
 </dialog>}</>
}

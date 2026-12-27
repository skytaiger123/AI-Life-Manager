import {useState} from 'react'
import {Link} from 'react-router-dom'
import {Card,PageHeader,ActionLink,StageNotice} from '../../components/Ui'
import {useProductivity} from '../../application/useProductivity'
import {guideService} from '../../application/guideService'
import {readGuide,type GuideState} from '../../domain/release/onboarding'
import {modeLabels,readProfile} from '../../domain/personal/profile'
const steps=[
 {title:'設定工作方式',text:'設定職業模式、稱呼及偏好專注分鐘，在個人設定選擇工作日與時間。所有設定都可稍後修改。',links:[['/personal','設定職業與首頁'],['/settings','設定工作時段']]},
 {title:'建立第一項事務',text:'可以自行新增行程、待辦事項，或使用本機私人秘書。先檢視解析及衝突，確認後才寫入。',links:[['/calendar','新增行程'],['/tasks','新增待辦'],['/assistant','自然語言新增']]},
 {title:'安排及回顧',text:'每日或週月規劃使用本機規則。效率報表依安排及目前任務狀態計算，不等於實際工時。',links:[['/assistant/planning','智慧時間規劃'],['/efficiency','目標、習慣與報表'],['/search','智慧搜尋']]},
 {title:'保護資料與安裝',text:'先擷取加密備份並另存；普通 JSON 及 IndexedDB 未加密。桌面可在 Chrome 或 Edge 安裝，手機需正式 HTTPS 環境，目前不公開部署。',links:[['/settings/security','加密備份'],['/settings/data','資料管理與完整性檢查']]}
]
export function Guide(){
 const {snapshot:s,error}=useProductivity(),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[issue,setIssue]=useState('')
 const g=s?readGuide(s.settings.reportPreferences):null,p=s?readProfile(s.settings.reportPreferences):null
 async function save(next:GuideState){setBusy(true);setIssue('');setMessage('');try{await guideService.save(next);setMessage(next.status==='done'?'已完成首次使用導引。':next.status==='skipped'?'已略過導引，隨時可重新開啟。':'已儲存導引進度。')}catch(e){setIssue(String(e))}finally{setBusy(false)}}
 const current=g?steps[g.step]:steps[0]
 return <><PageHeader title="使用導引與幫助" description="四步上手，隨時回來繼續"/><StageNotice>導引不會建立範例資料、啟用 AI API、傳送資料或要求付費。每一步可直接前往相應功能。</StageNotice>{(error||issue)&&<p role="alert">{error||issue}</p>}{message&&<p role="status">{message}</p>}
 {!g?<p>載入中…</p>:<Card title={g.status==='done'?'導引已完成':g.status==='skipped'?'已略過首次導引':'首次使用導引'}><div className="guide-steps">{steps.map((x,i)=><div key={x.title} className={'guide-step '+(i===g.step?'current':'')}><span>{i+1}</span><strong>{x.title}</strong></div>)}</div>{g.status==='done'||g.status==='skipped'?<div className="row"><button disabled={busy} onClick={()=>void save({step:0,status:'in_progress'})}>重新開始導引</button><ActionLink to="/">返回今日總覽</ActionLink></div>:<><h3>{current.title}</h3><p>{current.text}</p><div className="personal-links">{current.links.map(([path,label])=><Link className="action-link" key={path} to={path}>{label}</Link>)}</div>{g.step===0&&p&&<p>目前模式：{modeLabels[p.mode]} · 專注 {p.focusMinutes} 分鐘</p>}<div className="row"><button disabled={busy||g.step===0} onClick={()=>void save({step:g.step-1,status:'in_progress'})}>上一步</button><button className="primary" disabled={busy} onClick={()=>void save(g.step===3?{step:3,status:'done'}:{step:g.step+1,status:'in_progress'})}>{g.step===3?'完成導引':'下一步'}</button><button disabled={busy} onClick={()=>void save({...g,status:'skipped'})}>稍後再說</button></div></>}</Card>}
 <div className="personal-grid"><Card title="功能入口">{[['/','今日總覽'],['/calendar','智慧行事曆'],['/tasks','任務管理'],['/assistant','私人秘書'],['/assistant/planning','智慧規劃'],['/notices','通知中心'],['/efficiency','效率與目標'],['/personal','個人化與範本'],['/reports','事務報告'],['/search','智慧搜尋']].map(([path,label])=><p key={path}><ActionLink to={path}>{label}</ActionLink></p>)}</Card><Card title="隱私、安全與故障排除"><p>版本 V1.9.2 發布候選版。本機資料只在此瀏覽器／來源；清除網站資料可能遺失。請定期下載加密備份，密語遺失無法復原。未啟用外部付費服務。</p><p>若無法離線開啟，請連線後重新啟動並確認離線就緒；若顯示更新，先儲存所有視窗的表單及備份，再確認更新。</p><ActionLink to="/settings/security">安全與發布準備</ActionLink><p><ActionLink to="/settings/data">完整性檢查、備份還原</ActionLink></p><p>通知須開啟 App；本機服務只在 127.0.0.1。候選版不等同正式公開上線驗收。</p></Card></div></>
}

import {lazy,Suspense,useEffect,useRef} from 'react'
import {stopAutoSync} from '../application/autoSync'
import {memberScope,db,guestMode} from '../infrastructure/db/database'
import { NavLink, Route, Routes, Link, useLocation } from 'react-router-dom'
import {useAndroidSync} from '../application/useAndroidSync'
import {androidBridge} from '../application/androidAlarms'
import {useReminderScan} from '../application/useReminderScan'
import { Bell, Search as SearchIcon, CircleHelp, Settings as SettingsIcon } from 'lucide-react'
import { navigation } from './navigation'
import {PwaStatus} from './PwaStatus'
import {AlarmBanner} from "../features/notifications/AlarmBanner"
import { Dashboard } from '../features/dashboard/Dashboard'
const EncryptedSync=lazy(()=>import('../features/sync/EncryptedSync').then(m=>({default:m.EncryptedSync})))
const LifeServices=lazy(()=>import('../features/life/LifeServices').then(m=>({default:m.LifeServices})))
const Calendar=lazy(()=>import('../features/calendar/Calendar').then(m=>({default:m.Calendar})))
const Tasks=lazy(()=>import('../features/tasks/Tasks').then(m=>({default:m.Tasks})))
const Assistant=lazy(()=>import('../features/assistant/Assistant').then(m=>({default:m.Assistant})))
const Planning=lazy(()=>import('../features/assistant/Planning').then(m=>({default:m.Planning})))
const Notifications=lazy(()=>import('../features/notifications/Notifications').then(m=>({default:m.Notifications})))
const Personal=lazy(()=>import('../features/personal/Personal').then(m=>({default:m.Personal})))
const Search=lazy(()=>import('../features/personal/Search').then(m=>({default:m.Search})))
const Efficiency=lazy(()=>import('../features/efficiency/Efficiency').then(m=>({default:m.Efficiency})))
const Reports=lazy(()=>import('../features/reports/Reports').then(m=>({default:m.Reports})))
const Security=lazy(()=>import('../features/settings/Security').then(m=>({default:m.Security})))
const DataSettings=lazy(()=>import('../features/settings/Settings').then(m=>({default:m.DataSettings})))
const Settings=lazy(()=>import('../features/settings/Settings').then(m=>({default:m.Settings})))
const Guide=lazy(()=>import('../features/guide/Guide').then(m=>({default:m.Guide})))
function Nav({mobile=false}:{mobile?:boolean}){
 const {pathname}=useLocation(),main=['/','/calendar','/tasks','/assistant','/notices'],link=(item:typeof navigation[number])=><NavLink key={item.path} end={item.path==='/'} to={item.path} className={({isActive})=>'nav-link'+(isActive?' active':'')}><item.icon size={20} aria-hidden="true"/><span>{mobile?item.short:item.path==='/notices'?'鬧鐘與通知':item.label}</span></NavLink>
 return <nav className={mobile?'mobile-nav':'side-nav'} aria-label={mobile?'手機主要導覽':'主要導覽'}>{mobile?navigation.filter(item=>item.mobile).map(link):<>{navigation.filter(item=>main.includes(item.path)).map(link)}<details className="more-nav" open={!main.includes(pathname)||undefined}><summary>更多功能</summary>{navigation.filter(item=>!main.includes(item.path)).map(link)}</details></>}</nav>
}
export function App(){
 const hosted=import.meta.env.VITE_ALM_HOSTED==='true'
 // Prevent the initiating tab from consuming its own sign-out broadcast and
 // navigating away before the native POST can revoke the server-side session.
 const endingSession=useRef(false)
 const independent=hosted&&document.querySelector('meta[name="alm-member-mode"]')?.getAttribute('content')==='independent'
 const reminderError=useReminderScan()
 const android=useAndroidSync()
 const {pathname}=useLocation()
 useEffect(()=>{if(!window.location.hash)window.scrollTo(0,0);if(pathname==='/settings/data'||pathname==='/settings/security')stopAutoSync('已暫停同步，避免備份還原操作自動覆蓋雲端')},[pathname])
 useEffect(()=>{if(!hosted||guestMode)return;let active=true,checking=false;const hide=()=>{document.documentElement.classList.add('member-locked')};const show=()=>{document.documentElement.classList.remove('member-locked')};const lock=()=>{if(endingSession.current)return;stopAutoSync();hide();db.close();window.location.replace('/access')};const check=async()=>{if(!active||checking||endingSession.current||document.visibilityState==='hidden')return;checking=true;hide();try{const r=await fetch('/api/access/session',{cache:'no-store',signal:AbortSignal.timeout(8000)});if(!active||endingSession.current)return;if(!r.ok||(await r.json()).scope!==memberScope){lock();return}if(!endingSession.current)show()}catch{if(active)lock()}finally{checking=false}};const visibility=()=>{if(document.visibilityState==='hidden')hide();else void check()};const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('alm-member-session'):null;if(channel){channel.onmessage=e=>{if(e.data!==memberScope)lock()};channel.postMessage(memberScope)};window.addEventListener('focus',check);window.addEventListener('pageshow',check);window.addEventListener('pagehide',hide);document.addEventListener('visibilitychange',visibility);const timer=window.setInterval(check,15000);void check();return()=>{active=false;channel?.close();window.removeEventListener('focus',check);window.removeEventListener('pageshow',check);window.removeEventListener('pagehide',hide);document.removeEventListener('visibilitychange',visibility);window.clearInterval(timer)}},[hosted])
 const label=navigation.find(n=>n.path===pathname)?.label??(pathname==='/sync'?'加密同步':pathname==='/guide'?'使用導引與幫助':pathname==='/settings/data'?'資料與備份':pathname==='/settings/security'?'安全與發布準備':pathname==='/assistant/planning'?'智慧時間規劃':'找不到頁面')
 return <div className="app-shell"><a href="#content" className="skip-link">跳至主要內容</a><aside className="sidebar"><Link to="/" className="brand"><span className="brand-mark">L</span><span>AI 人生事務管家<small>AI LIFE MANAGER</small></span></Link><Nav/><div className="sidebar-footer"><span className="tag">{guestMode?'V1.9.7 訪客版':hosted?'V1.9.7 會員版':'V1.9.7'}</span><p>本機事務管理</p></div></aside>
 <div className="workspace"><header className="topbar"><span className="desktop-label">{label}</span><Link to="/" className="mobile-brand">AI 人生事務管家</Link><div className="row">{independent&&<><a className="action-link" href="/account">帳號</a><Link className="action-link" to="/sync">同步</Link></>}{guestMode&&<a className="action-link" href="/access/independent">會員登入</a>}{hosted&&!guestMode&&<form method="post" action="/access/logout" onSubmit={()=>{endingSession.current=true;stopAutoSync();document.documentElement.classList.add('member-locked');const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('alm-member-session'):null;channel?.postMessage('logout');channel?.close();db.close()}}><button type="submit">登出</button></form>}<Link className="icon-button" to="/search" aria-label="開啟智慧搜尋"><SearchIcon size={20}/></Link><Link className="icon-button help-icon" to="/guide" aria-label="使用導引與幫助"><CircleHelp size={20}/></Link><Link className="icon-button settings-icon" to="/settings" aria-label="個人設定"><SettingsIcon size={20}/></Link><Link className="icon-button top-notices" to="/notices" aria-label="鬧鐘與通知中心"><Bell size={21}/></Link></div></header>
 <main id="content" tabIndex={-1} className="content">{guestMode&&<p className="stage-notice">免密碼訪客模式 · 資料只保存在此瀏覽器，不會同步到會員帳號。共用裝置請勿輸入私人資料。<a href="/access/independent">會員登入／註冊</a></p>}{hosted&&!guestMode&&<p className="stage-notice">此會員使用獨立的本機工作區。舊版共用資料未刪除；可匯入先前備份。共用裝置仍請使用個別瀏覽器設定檔，原始資料未加密。</p>}<AlarmBanner/>{android.error&&<p role="alert" className="warning">{android.error}</p>}{reminderError&&<p role="alert" className="warning">提醒掃描失敗：{reminderError}</p>}<Suspense fallback={<p className="panel" role="status">正在載入功能…</p>}><Routes><Route path="/" element={<Dashboard/>}/><Route path="/life" element={<LifeServices/>}/><Route path="/sync" element={<EncryptedSync/>}/><Route path="/guide" element={<Guide/>}/><Route path="/calendar" element={<Calendar/>}/><Route path="/tasks" element={<Tasks/>}/><Route path="/assistant" element={<Assistant/>}/><Route path="/assistant/planning" element={<Planning/>}/><Route path="/notices" element={<Notifications/>}/><Route path="/personal" element={<Personal/>}/><Route path="/search" element={<Search/>}/><Route path="/efficiency" element={<Efficiency/>}/><Route path="/reports" element={<Reports/>}/><Route path="/settings" element={<Settings/>}/><Route path="/settings/data" element={<DataSettings/>}/><Route path="/settings/security" element={<Security/>}/><Route path="*" element={<div className="panel"><h1>找不到頁面</h1><Link to="/">回到總覽</Link></div>}/></Routes></Suspense>{hosted?null:androidBridge()?<p className="muted">Android 離線安裝版 · 更新需安裝新版 APK</p>:<PwaStatus/>}<footer>AI Life Manager · {guestMode?'V1.9.7 訪客版':hosted?'V1.9.7 會員版':'V1.9.7'} · 本機資料管理</footer></main></div><Nav mobile/></div>
}

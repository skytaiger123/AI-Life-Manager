import { LayoutDashboard, CalendarDays, ListTodo, Sparkles, AlarmClock, ChartNoAxesCombined, Settings, Search, UserRound, CloudSun } from 'lucide-react'
export const navigation = [
  { path:'/', label:'今日總覽', short:'今天', icon:LayoutDashboard, mobile:true },
  { path:'/calendar', label:'智慧行事曆', short:'行事曆', icon:CalendarDays, mobile:true },
  { path:'/tasks', label:'任務管理', short:'待辦', icon:ListTodo, mobile:true },
  { path:'/notices', label:'通知中心', short:'鬧鐘', icon:AlarmClock, mobile:true },
  { path:'/assistant', label:'AI 私人秘書', short:'AI 秘書', icon:Sparkles, mobile:true },
  { path:'/life', label:'生活資訊', short:'生活', icon:CloudSun, mobile:false },
  { path:'/efficiency', label:'效率管理', short:'效率', icon:ChartNoAxesCombined, mobile:false },
  { path:'/personal', label:'個人化管理', short:'個人化', icon:UserRound, mobile:false },
  { path:'/search', label:'智慧搜尋', short:'搜尋', icon:Search, mobile:false },
  { path:'/reports', label:'事務報告', short:'報告', icon:ChartNoAxesCombined, mobile:false },
  { path:'/settings', label:'個人設定', short:'設定', icon:Settings, mobile:false },
] as const

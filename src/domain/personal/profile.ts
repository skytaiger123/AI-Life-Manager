import {z} from 'zod'
import type {Category} from '../models'
export const modes=['general','employee','manager','owner','teacher','freelancer'] as const
export const modeLabels:Record<typeof modes[number],string>={general:'一般',employee:'員工',manager:'主管',owner:'老闆／經營者',teacher:'教師',freelancer:'自由工作者'}
export const sections=['context','timeline','tasks','reminders','summary','assistant'] as const
export const sectionLabels:Record<typeof sections[number],string>={context:'情境建議',timeline:'今日時間軸',tasks:'優先處理',reminders:'到期提醒',summary:'今日事務摘要',assistant:'AI 私人秘書'}
const role=z.object({id:z.string().min(1).max(60),name:z.string().trim().min(1).max(40),kind:z.enum(['work','life'])})
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const templateRow=z.object({title:z.string().trim().min(1).max(200),start:time,end:time,categoryId:z.string().uuid().nullable()}).refine(r=>r.start<r.end,'結束時間必須晚於開始')
export const templateSchema=z.object({id:z.string().uuid(),name:z.string().trim().min(1).max(80),rows:z.array(templateRow).min(1).max(8)})
export type Template=z.infer<typeof templateSchema>
export type TemplateRow=z.infer<typeof templateRow>
export const profileSchema=z.object({mode:z.enum(modes),displayName:z.string().trim().max(60),focusMinutes:z.number().int().min(5).max(480),home:z.array(z.enum(sections)).max(sections.length),roles:z.array(role).min(1).max(30),categoryRoles:z.record(z.string().uuid(),z.string()).refine(v=>Object.keys(v).length<=1000),templates:z.array(templateSchema).max(50)}).superRefine((p,ctx)=>{
 const ids=new Set(p.roles.map(r=>r.id))
 if(ids.size!==p.roles.length||new Set(p.roles.map(r=>r.name)).size!==p.roles.length||new Set(p.home).size!==p.home.length||new Set(p.templates.map(t=>t.id)).size!==p.templates.length||Object.values(p.categoryRoles).some(id=>id!=='unassigned'&&!ids.has(id)))ctx.addIssue({code:'custom',message:'角色、範本或首頁設定重複或參照無效'})
})
export type Profile=z.infer<typeof profileSchema>
export const profileKey='personalV1'
export const defaults:Profile={mode:'general',displayName:'',focusMinutes:30,home:[...sections],roles:[{id:'work',name:'工作',kind:'work'},{id:'family',name:'家庭',kind:'life'},{id:'learning',name:'學習',kind:'life'},{id:'health',name:'健康',kind:'life'},{id:'personal',name:'私人',kind:'life'}],categoryRoles:{},templates:[]}
export function readProfile(preferences:Record<string,unknown>):Profile{return profileSchema.parse(preferences[profileKey]??defaults)}
const inferred:Record<string,string>={'工作':'work','會議':'work','家庭':'family','學習':'learning','健康':'health','私人':'personal','休閒':'personal'}
export function categoryRole(p:Profile,c:Category|undefined){if(!c)return undefined;const id=p.categoryRoles[c.id]??inferred[c.name];return p.roles.find(r=>r.id===id)}
export const presetTemplates=[
 {id:'employee',name:'員工專注日',rows:[{title:'優先任務專注',start:'09:00',end:'10:00'},{title:'工作回顧',start:'16:30',end:'17:00'}]},
 {id:'manager',name:'主管協調日',rows:[{title:'團隊重點確認',start:'09:00',end:'09:30'},{title:'決策與追蹤',start:'14:00',end:'15:00'}]},
 {id:'owner',name:'經營者策略日',rows:[{title:'經營指標回顧',start:'09:00',end:'10:00'},{title:'策略規劃',start:'14:00',end:'15:00'}]},
 {id:'teacher',name:'教師備課日',rows:[{title:'教學準備',start:'08:00',end:'08:30'},{title:'作業與教學回顧',start:'15:30',end:'16:30'}]},
 {id:'freelancer',name:'自由工作者專案日',rows:[{title:'專案專注',start:'09:00',end:'11:00'},{title:'交付檢查',start:'15:00',end:'15:30'}]},
 {id:'general',name:'生活規劃日',rows:[{title:'今日重點整理',start:'09:00',end:'09:30'},{title:'每日回顧',start:'18:00',end:'18:30'}]}
] as const

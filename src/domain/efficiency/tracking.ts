import {z} from 'zod'
import {isDateOnly} from '../../shared/time/date'
const date=z.string().refine(isDateOnly)
const base=z.object({id:z.string().uuid(),title:z.string().trim().min(1).max(120),start:date,archivedOn:date.nullable()})
const goal=base.extend({target:z.number().int().min(1).max(1000000),progress:z.number().int().min(0).max(1000000),unit:z.string().trim().min(1).max(20),due:date.nullable()}).refine(g=>g.progress<=g.target&&(!g.due||g.due>=g.start)&&(!g.archivedOn||g.archivedOn>=g.start))
const habit=base.extend({days:z.array(date).max(3650)}).refine(h=>new Set(h.days).size===h.days.length&&(!h.archivedOn||h.archivedOn>=h.start)&&h.days.every(d=>d>=h.start&&(!h.archivedOn||d<=h.archivedOn)))
export const trackingSchema=z.object({goals:z.array(goal).max(100),habits:z.array(habit).max(100)}).refine(s=>new Set([...s.goals,...s.habits].map(x=>x.id)).size===s.goals.length+s.habits.length,'重複追蹤 ID')
export type Tracking=z.infer<typeof trackingSchema>
export const trackingKey='efficiencyV1'
export function readTracking(preferences:Record<string,unknown>):Tracking{return trackingSchema.parse(preferences[trackingKey]??{goals:[],habits:[]})}

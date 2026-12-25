import {z} from 'zod'
export const guideKey='onboardingV1'
export const guideSchema=z.object({step:z.number().int().min(0).max(3),status:z.enum(['new','in_progress','done','skipped'])})
export type GuideState=z.infer<typeof guideSchema>
export function readGuide(p:Record<string,unknown>):GuideState{return guideSchema.parse(p[guideKey]??{step:0,status:'new'})}

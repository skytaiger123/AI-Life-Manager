import type {CalendarEvent} from '../models'
export const ALARM_MARKER='[ALM_ALARM_V1]'
export const isAlarm=(event:CalendarEvent)=>event.description===ALARM_MARKER

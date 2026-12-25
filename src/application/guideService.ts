import {db,LifeDatabase} from '../infrastructure/db/database'
import {CalendarService} from './calendarService'
import {guideKey,guideSchema,type GuideState} from '../domain/release/onboarding'
export class GuideService{
 constructor(readonly database:LifeDatabase=db){}
 async save(state:GuideState){
  const value=guideSchema.parse(state),d=this.database;await new CalendarService(d).initialize()
  return d.transaction('rw',d.settings,async()=>{const s=await d.settings.get('settings');if(!s)throw Error('設定不存在');await d.settings.put({...s,reportPreferences:{...s.reportPreferences,[guideKey]:value}})})
 }
}
export const guideService=new GuideService()

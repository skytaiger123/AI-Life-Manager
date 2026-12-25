import {describe,it,expect} from 'vitest'
import {DEFAULT_SETTINGS} from './index'
describe('default settings contract',()=>{
 it('defaults to local Taipei Traditional Chinese',()=>{expect(DEFAULT_SETTINGS.timeZone).toBe('Asia/Taipei');expect(DEFAULT_SETTINGS.locale).toBe('zh-Hant');expect(DEFAULT_SETTINGS.offlineMode).toBe(true)})
 it('keeps STEP03 working time and Monday week',()=>{expect(DEFAULT_SETTINGS.weekStartsOn).toBe('Monday');expect(DEFAULT_SETTINGS.workDays).toEqual([0,1,2,3,4]);expect(DEFAULT_SETTINGS.workStartLocal).toBe('09:00');expect(DEFAULT_SETTINGS.workEndLocal).toBe('18:00')})
})

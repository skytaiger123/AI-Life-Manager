import {describe,it,expect} from 'vitest'
import {parseHolidays,parseRate,parseWeather} from './publicLife'
describe('public life response validation',()=>{
 it('retains only non-weekend government holidays and sorts dates',()=>{
 const rows=[{date:'20270102',year:'2027',name:null,isholiday:'是',holidaycategory:'星期六、星期日'},{date:'20270609',year:'2027',name:'測試假日B',isholiday:'是',holidaycategory:'放假'},{date:'20270101',year:'2027',name:'測試假日A',isholiday:'是',holidaycategory:'放假'},{date:'20270106',year:'2027',name:'測試上班',isholiday:'否',holidaycategory:'補行上班'}]
 expect(parseHolidays(rows,2027).map(x=>x.date)).toEqual(['2027-01-01','2027-06-09'])
 expect(()=>parseHolidays(rows,2026)).toThrow()
 expect(()=>parseHolidays([...rows,rows[0]],2027)).toThrow()
 expect(()=>parseHolidays([{...rows[0],date:'20270230'}],2027)).toThrow()
 })
 it('requires matching currency and positive rate',()=>{const raw={date:'2026-12-25',base:'USD',quote:'TWD',rate:32}
 expect(parseRate(raw,'USD').rate).toBe(32);expect(()=>parseRate(raw,'JPY')).toThrow();expect(()=>parseRate({...raw,rate:-1},'USD')).toThrow()})
 it('requires valid forecast arrays, timezone, range and dates',()=>{
 const raw={timezone:'Asia/Taipei',daily:{time:['2026-12-25','2026-12-26'],weather_code:[0,61],temperature_2m_min:[15,16],temperature_2m_max:[22,23],precipitation_probability_max:[0,70]}}
 expect(parseWeather(raw)[1].rain).toBe(70);expect(()=>parseWeather({...raw,timezone:'UTC'})).toThrow();expect(()=>parseWeather({...raw,daily:{...raw.daily,temperature_2m_min:[34,35]}})).toThrow()
 })
})

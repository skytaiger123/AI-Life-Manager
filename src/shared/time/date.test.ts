import {describe,it,expect} from 'vitest'
import {isDateOnly,todayInTaipei,addDays,startOfWeek,movePeriod,monthCells,getCalendarQuery} from './date'
describe('calendar navigation foundation',()=>{
 it('validates real dates',()=>{expect(isDateOnly('2026-02-29')).toBe(false);expect(isDateOnly('2028-02-29')).toBe(true);expect(isDateOnly('xx')).toBe(false)})
 it('uses Taipei local day',()=>expect(todayInTaipei(new Date('2026-12-23T16:30:00Z'))).toBe('2026-12-24'))
 it('crosses month and year',()=>{expect(addDays('2026-12-31',1)).toBe('2027-01-01');expect(movePeriod('2026-12-31','month',1)).toBe('2027-01-01')})
 it('starts week on Monday',()=>expect(startOfWeek('2026-12-23')).toBe('2026-12-21'))
 it('renders whole month weeks',()=>{const c=monthCells('2026-12-23');expect(c[0]).toBe('2026-11-30');expect(c.length%7).toBe(0);expect(c).toContain('2026-12-31')})
 it('defaults malformed query',()=>expect(getCalendarQuery(new URLSearchParams('view=x&date=wrong'),new Date('2026-12-23T00:00:00Z'))).toEqual({view:'week',date:'2026-12-23'}))
 it('preserves valid query',()=>expect(getCalendarQuery(new URLSearchParams('view=year&date=2027-01-01'))).toEqual({view:'year',date:'2027-01-01'}))
})

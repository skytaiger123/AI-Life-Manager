import {describe,it,expect} from 'vitest'
import {syncDirection} from './autoSync'
describe('STEP24 automatic sync conflict decisions',()=>{
 it('does nothing when both sides unchanged',()=>expect(syncDirection('a','a',2,2)).toBe('none'))
 it('uploads only local change',()=>expect(syncDirection('a','b',2,2)).toBe('upload'))
 it('downloads only remote change',()=>expect(syncDirection('a','a',2,3)).toBe('download'))
 it('refuses concurrent changes',()=>expect(syncDirection('a','b',2,3)).toBe('conflict'))
})

import 'fake-indexeddb/auto'
import {describe,it,expect} from 'vitest'
import {LifeDatabase,memberDatabaseName,GUEST_DATABASE_NAME} from './database'
describe('member data scope',()=>{
 it('isolates two account databases and preserves the legacy namespace',async()=>{
  const legacy=new LifeDatabase('ai-life-manager'),a=new LifeDatabase(memberDatabaseName('a'.repeat(64))),b=new LifeDatabase(memberDatabaseName('b'.repeat(64))),guest=new LifeDatabase(GUEST_DATABASE_NAME)
  try{
   await legacy.activityLogs.put({id:'legacy',timestamp:new Date().toISOString(),correlationId:'old'} as never)
   await a.activityLogs.put({id:'private',timestamp:new Date().toISOString(),correlationId:'a'} as never)
   expect(await b.activityLogs.count()).toBe(0)
   expect(await a.activityLogs.count()).toBe(1)
   expect(await legacy.activityLogs.count()).toBe(1)
   expect(await guest.activityLogs.count()).toBe(0)
   await guest.activityLogs.put({id:'guest',timestamp:new Date().toISOString(),correlationId:'guest'} as never)
   expect(await a.activityLogs.get('guest')).toBeUndefined()
   expect(await b.activityLogs.get('guest')).toBeUndefined()
   expect(await legacy.activityLogs.get('guest')).toBeUndefined()
   expect(()=>memberDatabaseName('invalid')).toThrow()
  }finally{await Promise.all([a.delete(),b.delete(),legacy.delete(),guest.delete()])}
 })
})

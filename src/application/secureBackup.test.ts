import 'fake-indexeddb/auto'
import {test,expect} from 'vitest'
import {LifeDatabase} from '../infrastructure/db/database'
import {BackupService,parseBackup} from './backup'
import {encryptBackup,decryptBackup,parseEncrypted} from './secureBackup'
import {newTask,ProductivityService} from './productivity'
const pass='unique-test-passphrase'
async function sample(){const d=new LifeDatabase('step10-'+crypto.randomUUID());try{const service=new ProductivityService(d);await service.initialize();await service.saveTask({...newTask('Asia/Taipei'),title:'保密的虛構任務'},true);return await new BackupService(d).export()}finally{await d.delete()}}
test('encrypted roundtrip hides personal data and randomizes salt and nonce',async()=>{const raw=await sample(),a=await encryptBackup(raw,pass),b=await encryptBackup(raw,pass);expect(a).not.toContain('保密的虛構任務');expect(a).not.toBe(b);expect(parseEncrypted(a).salt).not.toBe(parseEncrypted(b).salt);expect(await decryptBackup(a,pass)).toBe(raw)})
test('wrong password fails closed',async()=>{const raw=await sample();await expect(decryptBackup(await encryptBackup(raw,pass),'wrong-passphrase-123')).rejects.toThrow('密語不正確')})
test('ciphertext tampering is rejected',async()=>{const v=parseEncrypted(await encryptBackup(await sample(),pass));v.ciphertext=(v.ciphertext[0]==='A'?'B':'A')+v.ciphertext.slice(1);await expect(decryptBackup(JSON.stringify(v),pass)).rejects.toThrow('密語不正確')})
test('unsupported parameters and malformed envelopes rejected',async()=>{const v=parseEncrypted(await encryptBackup(await sample(),pass));expect(()=>parseEncrypted(JSON.stringify({...v,iterations:1}))).toThrow();expect(()=>parseEncrypted(JSON.stringify({...v,algorithm:'other'}))).toThrow();expect(()=>parseEncrypted('{}')).toThrow()})
test('short passwords and invalid backup data never produce encrypted export',async()=>{await expect(encryptBackup(await sample(),'short')).rejects.toThrow('12–128');await expect(encryptBackup('{}',pass)).rejects.toThrow()})
test('large backup relationship validation (5000 tasks and 2000 reminder rules)',async()=>{
 const raw=JSON.parse(await sample());const base=raw.records.tasks[0],tasks=Array.from({length:5000},(_,i)=>({...base,id:crypto.randomUUID(),title:'壓測任務 '+i,dueDate:'2026-12-24'}))
 for(let i=1;i<tasks.length;i+=2)tasks[i].parentTaskId=tasks[i-1].id
 raw.records.tasks=tasks;raw.records.reminderRules=tasks.slice(0,2000).map(t=>({id:crypto.randomUUID(),ownerType:'task',ownerId:t.id,anchor:'due',offsetMinutes:5,enabled:true,revision:1}))
 const t=performance.now();const result=parseBackup(JSON.stringify(raw));console.log('STEP10 large validation ms:',Math.round(performance.now()-t));expect(result.records.tasks).toHaveLength(5000);expect(result.records.reminderRules).toHaveLength(2000)
},20000)
test('secure restore refuses if local content changed after preview',async()=>{
 const d=new LifeDatabase('step10-stale-'+crypto.randomUUID());try{const s=new ProductivityService(d);await s.initialize();const b=new BackupService(d),raw=await b.export(),sig=await b.signature();await s.saveTask({...newTask('Asia/Taipei'),title:'預覽後新增'},true);await expect(b.restore(raw,'還原',sig)).rejects.toThrow('本機資料已於預覽後變更');expect((await s.snapshot()).tasks[0].title).toBe('預覽後新增')}finally{await d.delete()}
})

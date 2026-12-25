import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawn} from 'node:child_process'
const dir=await mkdtemp(join(tmpdir(),'alm-release-browser-'))
const child=spawn(process.execPath,['scripts/serve-preview.mjs'],{stdio:'inherit',env:{...process.env,ALM_LOCAL_VAULT:'1',ALM_VAULT_DIR:dir}})
let stopping=false
async function stop(){if(stopping)return;stopping=true;child.kill();await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)r();else child.once('exit',r)});await rm(dir,{recursive:true,force:true});process.exit(0)}
process.on('SIGTERM',stop);process.on('SIGINT',stop);child.on('exit',async code=>{if(!stopping){await rm(dir,{recursive:true,force:true});process.exit(code??1)}})

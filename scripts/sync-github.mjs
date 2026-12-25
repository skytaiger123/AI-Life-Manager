import {execFileSync} from 'node:child_process'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const run=(cmd,args,env=process.env)=>execFileSync(cmd,args,{stdio:'inherit',env})
const remote=git('remote','get-url','origin')
if(!['https://github.com/skytaiger123/AI-Life-Manager.git','git@github.com:skytaiger123/AI-Life-Manager.git'].includes(remote))throw Error('Not the authorized GitHub repository. Stop.')
if(git('branch','--show-current')!=='main')throw Error('Switch to main only after resolving changes safely.')
if(git('status','--porcelain'))throw Error('Commit the reviewed source changes first (never commit credentials).')
const npm=process.platform==='win32'?'npm.cmd':'npm'
for(const target of ['typecheck','test','test:life','test:proxy','test:vault','build','release:check','build:hosted','test:hosted','test:membership']){
 if(process.platform==='win32')run('cmd.exe',['/d','/s','/c','npm.cmd run '+target],{...process.env,ALM_CI_BUILD:'true'})
 else run(npm,['run',target],{...process.env,ALM_CI_BUILD:'true'})
}
run('git',['fetch','origin','main'])
if(git('status','--porcelain'))throw Error('Tests modified tracked files. Review before upload.')
// Refuse diverged history. Never force push.
run('git',['merge-base','--is-ancestor','origin/main','HEAD'])
run('git',['push','origin','HEAD:refs/heads/main'])
console.log('GitHub synchronized. Check GitHub Actions for independent online verification.')

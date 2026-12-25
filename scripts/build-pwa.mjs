import { readFile, readdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const version=JSON.parse(await readFile('package.json','utf8')).version
const paths=['/index.html','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png',...(await readdir('dist/assets')).sort().map(x=>'/assets/'+x)]
const hash=createHash('sha256')
for(const path of paths)hash.update(path).update(await readFile('dist'+path))
const template=await readFile('scripts/sw-template.mjs','utf8')
hash.update(template)
const cache='alm-shell-'+version+'-'+hash.digest('hex').slice(0,16)
await writeFile('dist/sw.js',template.replace('const CACHE=__CACHE__','const CACHE='+JSON.stringify(cache)).replace('const PATHS=__PATHS__','const PATHS='+JSON.stringify(paths)))
console.log('PWA precache:',cache,paths.length,'files')

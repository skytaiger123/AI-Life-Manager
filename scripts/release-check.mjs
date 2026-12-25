import {readFile,stat,readdir} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
const pkg=JSON.parse(await readFile('package.json','utf8')),lock=JSON.parse(await readFile('package-lock.json','utf8'))
assert.equal(pkg.version,lock.version)
assert.equal(pkg.version,lock.packages[''].version)
const sw=await readFile('dist/sw.js','utf8')
assert.ok(sw.includes('const CACHE="alm-shell-'+pkg.version+'-'))
assert.ok(!sw.includes('test-update'))
const paths=JSON.parse(sw.match(/^const PATHS=(.+)$/m)[1])
for(const p of paths){assert.ok(!p.startsWith('/api/'));assert.ok((await stat('dist'+p)).isFile())}
for(const name of await readdir('dist/assets'))assert.ok(paths.includes('/assets/'+name),'Missing precache asset: '+name)
const index=await readFile('dist/index.html','utf8'),initial=[...new Set(index.match(/\/assets\/[^"']+\.js/g)??[])]
let rawBytes=0,gzipBytes=0
for(const path of initial){const bytes=await readFile('dist'+path);rawBytes+=bytes.length;gzipBytes+=gzipSync(bytes).length}
assert.ok(rawBytes<820000,'Initial JS exceeds STEP13 baseline')
console.log('Initial JS:',rawBytes,'bytes; gzip:',gzipBytes,'bytes; precache:',paths.length,'files')
const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));assert.equal(manifest.display,'standalone')
for(const icon of manifest.icons)assert.ok((await stat('dist'+icon.src)).size>0)
execFileSync(process.execPath,['--check','dist/sw.js'])
const env=await readFile('.env.example','utf8');assert.match(env,/AI_ENABLE=0/);assert.match(env,/OPENAI_API_KEY=\s*\n/)
const server=await readFile('scripts/serve-preview.mjs','utf8');assert.ok(server.includes("server.listen(4173,'127.0.0.1'"));assert.ok(server.includes("process.env.ALM_LOCAL_VAULT==='1'"))
console.log('Release artifact checks passed: version, assets, manifest, SW syntax, loopback, disabled opt-ins. Not a security audit.')

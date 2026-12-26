import {execFileSync} from 'node:child_process'
import {readFile, writeFile} from 'node:fs/promises'
import {build} from 'esbuild'

const data = JSON.parse(await readFile('model.json','utf8'))
const styles = execFileSync(process.execPath,['node_modules/@tailwindcss/cli/dist/index.mjs','-i','-','--minify'],
  {input:'@import "tailwindcss" source(none); @source "./src";',encoding:'utf8'})
const bundle = await build({entryPoints:['src/demo.ts'], bundle:true,write:false,minify:true,target:'es2022',
  define:{DATABASE: JSON.stringify(data)}})
const html = await readFile('src/demo.html','utf8')
await writeFile('index.html',html.replace('/* STYLES */',()=>styles).replace('/* CODE */',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script')))

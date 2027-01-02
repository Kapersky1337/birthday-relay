import {execFileSync} from 'node:child_process'
import {readFile, writeFile} from 'node:fs/promises'
import {build} from 'esbuild'

const json = async file => JSON.parse(await readFile(file,'utf8'))
const model = await json('model.json')
const counts = await json('counts.json')
const austin = await json('austin.json')
const data = {results:model.results, secondary:model.secondary, anniversaries:model.anniversaries}
const samples = {
  sonoma:{start:'2023-01-01', counts:[2023,2024,2025].flatMap(y=>counts[y])},
  austin:{start:'2022-01-01', counts:[2022,2023,2024].flatMap(y=>austin[y])}
}
const styles = execFileSync(process.execPath,['node_modules/@tailwindcss/cli/dist/index.mjs','-i','-','--minify'],
  {input:'@import "tailwindcss" source(none); @source "./src";',encoding:'utf8'})
const bundle = await build({entryPoints:['src/demo.ts'], bundle:true,write:false,minify:true,target:'es2022',
  define:{DATABASE: JSON.stringify(data), SAMPLES: JSON.stringify(samples)}})
const html = await readFile('src/demo.html','utf8')
await writeFile('index.html',html.replace('/* STYLES */',()=>styles).replace('/* CODE */',()=>bundle.outputFiles[0].text.replaceAll('</script','<\\/script')))

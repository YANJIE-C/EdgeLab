import {build} from 'esbuild'
import {cpSync,copyFileSync,mkdirSync,existsSync} from 'node:fs'
import {root} from '../core/paths.mjs'
process.chdir(root)
const pdf='node_modules/pdfjs-dist/',out=process.env.EDGELAB_PREVIEW==='1'?'build.tmp/dist':'dist'
mkdirSync(out,{recursive:true})
for(const f of ['index.html','mark.svg'])copyFileSync('src/'+f,out+'/'+f)
for(const d of ['cmaps','standard_fonts','wasm','iccs'])
  if(!existsSync(out+'/'+d)||process.argv.includes('--assets'))cpSync(pdf+d,out+'/'+d,{recursive:true})
copyFileSync(pdf+'build/pdf.worker.min.mjs',out+'/pdf.worker.mjs')
const common={bundle:true,minify:true,target:'chrome120',legalComments:'eof',logLevel:'warning',define:{'process.env.NODE_ENV':'"production"'}}
await Promise.all([
  build({...common,entryPoints:['node_modules/monaco-editor/esm/vs/editor/editor.worker.js'],outfile:out+'/editor.worker.js'}),
  build({...common,entryPoints:['src/app.jsx'],outdir:out,splitting:true,format:'esm',chunkNames:'modules/[name]-[hash]',assetNames:'assets/[name]-[hash]',jsx:'automatic',loader:{'.ttf':'file','.woff2':'file','.svg':'file'},metafile:true}).then(r=>{
    console.log('Built '+Object.keys(r.metafile.outputs).length+' outputs · '+(r.metafile.outputs[out+'/app.js'].bytes/1024).toFixed(0)+' kB client')
  })
])
console.log('EdgeLab assets ready.')

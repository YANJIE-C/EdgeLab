import {build} from 'esbuild'
import {cpSync,copyFileSync,mkdirSync,existsSync,readFileSync} from 'node:fs'
import {root} from '../core/paths.mjs'
process.chdir(root)
const pdf='node_modules/pdfjs-dist/',out=process.env.EDGELAB_PREVIEW==='1'?'build.tmp/dist':'dist'
mkdirSync(out,{recursive:true})
for(const f of ['index.html','mark.svg'])copyFileSync('src/'+f,out+'/'+f)
for(const d of ['cmaps','standard_fonts','wasm','iccs'])
  if(!existsSync(out+'/'+d)||process.argv.includes('--assets'))cpSync(pdf+d,out+'/'+d,{recursive:true})
copyFileSync(pdf+'build/pdf.worker.min.mjs',out+'/pdf.worker.mjs')
// Monaco 0.52.2 discards both promises returned by the word scanner's
// Delayer. Unmounting an editor inside 50 ms then rejects them. Use Monaco's
// own handler (ignores cancellation, reports other errors) at those call sites.
// Never change node_modules or suppress browser errors globally.
const highlightDisposal={
  name:'monaco-word-highlight-disposal',
  setup(builder){
    builder.onLoad({filter:/[\\/]monaco-editor[\\/]esm[\\/]vs[\\/]editor[\\/]contrib[\\/]wordHighlighter[\\/]browser[\\/]wordHighlighter\.js$/},({path})=>{
      const code=readFileSync(path,'utf8')
      const trigger=/this\.runDelayer\.trigger\(\(\) => \{ this\.(?:_onPositionChanged\(e\)|_run\(\)); \}\)(?=;)/g
      if(code.match(trigger)?.length!==2||!code.includes('import { onUnexpectedError,')){
        throw Error('Review the Monaco word highlight workaround after upgrading monaco-editor.')
      }
      return {contents:code.replace(trigger,'$&.catch(onUnexpectedError)'),loader:'js'}
    })
  },
}
const common={bundle:true,minify:true,target:'chrome120',legalComments:'eof',logLevel:'warning',define:{'process.env.NODE_ENV':'"production"'}}
await Promise.all([
  build({...common,entryPoints:['node_modules/monaco-editor/esm/vs/editor/editor.worker.js'],outfile:out+'/editor.worker.js'}),
  build({...common,plugins:[highlightDisposal],entryPoints:['src/app.jsx'],outdir:out,splitting:true,format:'esm',chunkNames:'modules/[name]-[hash]',assetNames:'assets/[name]-[hash]',jsx:'automatic',loader:{'.ttf':'file','.woff2':'file','.svg':'file'},metafile:true}).then(r=>{
    console.log('Built '+Object.keys(r.metafile.outputs).length+' outputs · '+(r.metafile.outputs[out+'/app.js'].bytes/1024).toFixed(0)+' kB client')
  })
])
console.log('EdgeLab assets ready.')

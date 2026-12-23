/* global Zotero, expected, expectedPort, PathUtils, IOUtils */
// Generate a throwaway test add-on for a single newly created, unshared profile.
import {mkdirSync,writeFileSync,readFileSync,lstatSync,existsSync,readdirSync} from 'node:fs'
import {resolve,join,basename,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {documentBytes} from './fixture-pdf.mjs'
const project=fileURLToPath(new URL('../',import.meta.url))
const base=resolve(process.argv[2]),port=Number(process.argv[3])
assert(port>=23180&&port<=23199&&Number.isInteger(port))
assert.equal(dirname(base),resolve(project,'build.tmp'))
assert(new RegExp('^zotero-'+port+'-[a-f0-9]{8}$').test(basename(base)))
for(const rel of ['','data','profile','profile/extensions']){
  const st=lstatSync(join(base,rel))
  assert(st.isDirectory()&&!st.isSymbolicLink())
}
assert.deepEqual(readdirSync(join(base,'data')),[])
assert(!existsSync(join(base,'profile','prefs.js')))
const manifest=JSON.parse(readFileSync(join(project,'bridge/manifest.json'),'utf8'))
manifest.name='EdgeLab isolated annotation fixture'
manifest.version='0.0.1'
manifest.description='Seeds one artificial PDF in a disposable test library.'
const key='edgelab-fixture@edgelab.local'
manifest.applications.zotero.id=key
const addon=join(base,'fixture')
mkdirSync(addon)
const put=(file,bytes)=>writeFileSync(file,bytes,{flag:'wx'})
put(join(base,'Sample.pdf'),documentBytes())
put(join(addon,'manifest.json'),JSON.stringify(manifest))
put(join(addon,'bootstrap.js'),[
  'const expected='+JSON.stringify(base)+', expectedPort='+port,
  'function install(){} function uninstall(){} function shutdown(){}',
  String(function startup(){
    Zotero.initializationPromise.then(async()=>{
      if(Zotero.Prefs.get('httpServer.port')!==expectedPort||Zotero.DataDirectory.dir!==PathUtils.join(expected,'data'))return
      if(Zotero.Users.getCurrentUserID())return
      const result=PathUtils.join(expected,'seed-result.json')
      if(await IOUtils.exists(result))return
      try{
        const doc=await Zotero.Attachments.importFromFile({
          file:PathUtils.join(expected,'Sample.pdf'),libraryID:Zotero.Libraries.userLibraryID,
          contentType:'application/pdf',fileBaseName:'Synthetic highlights',title:'Synthetic highlights'
        })
        for(const [i,type] of ['highlight','underline','note'].entries()){
          await Zotero.Annotations.saveFromJSON(doc,{
            key:Zotero.Utilities.generateObjectKey(),type,
            color:['#ffd400','#2ea8e5','#a28ae5'][i],pageLabel:'i',
            sortIndex:'00000|00000'+i+'|00000',
            position:{pageIndex:0,rects:[[52,677-33*i,262,693-33*i]]},
            text:['A small robot reads a blue book.','The model runs on a small device.',''][i],
            comment:['Read this passage.','Check the input size.','This note has no highlight.'][i],
            tags:[{name:'Synthetic'}]
          })
        }
        await IOUtils.writeUTF8(result,JSON.stringify({pdf:doc.key,ok:true}))
      }catch(e){await IOUtils.writeUTF8(result,JSON.stringify({ok:false,error:String(e.message).slice(0,150)}))}
    })
  })
].join('\n'))
put(join(base,'profile/extensions',key),addon)

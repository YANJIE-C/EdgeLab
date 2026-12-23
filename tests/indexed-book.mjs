import {createServer} from 'node:http'
import {once} from 'node:events'

export async function indexedBook(){
  const sources={
    'items/top':[{data:{key:'ITEM1001',itemType:'journalArticle',title:'Example Indexed Article'}}],
    'items':[{data:{key:'FILE1001',parentItem:'ITEM1001',filename:'example.pdf',contentType:'application/pdf'}}],
    'collections':[],
    'items/FILE1001/children':[],
    'items/FILE1001/fulltext':{content:'Example text indexed in an isolated test library. A sensor sends samples at fixed intervals.',indexedPages:1,totalPages:1}
  }
  const server=createServer((req,res)=>{
    const path=new URL(req.url,'http://127.0.0.1').pathname.replace(/^\/api\/users\/0\//,'')
    const ok=req.method==='GET'&&Object.hasOwn(sources,path)
    res.writeHead(ok?200:404,{'Content-Type':'application/json'})
    res.end(JSON.stringify(ok?sources[path]:{}))
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  server.unref()
  process.env.EDGELAB_ZOTERO_PORT=String(server.address().port)
  return ()=>server.close()
}

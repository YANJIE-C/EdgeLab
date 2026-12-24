import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {existsSync,readFileSync,statSync,createReadStream} from 'node:fs'
import {join,resolve,extname,sep} from 'node:path'
import {root} from './paths.mjs'
import {importPdf} from './shelf.mjs'
import {pdfLocation,invalidatePapers} from './zotero.mjs'

const dist=resolve(root,process.env.EDGELAB_PREVIEW==='1'?'build.tmp/dist':'dist')
const requireIt=(val,msg='请求参数不正确。')=>{if(!val)throw Error(msg)}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2','.bcmap':'application/octet-stream','.wasm':'application/wasm','.pdf':'application/pdf','.png':'image/png','.ico':'image/x-icon','.json':'application/json'}
function send(res,code,data,kind='application/json; charset=utf-8'){
  if(res.destroyed||res.headersSent)return
  res.writeHead(code,{'Content-Type':kind,'Cache-Control':'no-store'})
  res.end(kind.startsWith('application/json')?JSON.stringify(data):data)
}
function safeMessage(e){
  const msg=String(e?.message||'')
  return /[\u4e00-\u9fa5]/.test(msg)&&!/[a-z]:[\\/]/i.test(msg)?msg.slice(0,1400):'操作未完成，请检查本机连接和输入。'
}
function stream(req,res,file,doc=false){
  const size=statSync(file).size
  const headers={'Content-Type':mime[extname(file)]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':doc?'private, no-store':'no-cache'}
  if(doc)headers['Content-Disposition']='inline; filename="document.pdf"'
  let start=0,end=size-1
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
  if(range){
    start=+range[1]
    end=range[2]?Math.min(+range[2],end):end
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
    headers['Content-Range']='bytes '+start+'-'+end+'/'+size
  }
  res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1})
  if(req.method==='HEAD')return res.end()
  const f=createReadStream(file,{start,end})
  f.on('error',()=>res.destroy())
  res.on('close',()=>f.destroy())
  f.pipe(res)
}
export function listen({port,api,version,release,app='EdgeLab',streaming=[]}){
const host='127.0.0.1:'+port,address='http://'+host
const token=randomBytes(24).toString('hex')
const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; font-src 'self' data: blob:; img-src 'self' data: blob:; connect-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
  if(req.headers.host!==host||req.headers.origin&&req.headers.origin!==address)return send(res,403,{error:'仅允许本机页面访问。'})
  try{
    const path=decodeURIComponent(new URL(req.url,address).pathname)
    if(path==='/health')return send(res,200,{app,version,release,pid:process.pid,ready:existsSync(join(dist,'index.html'))})
    if(path.startsWith('/api/')||path.startsWith('/documents/')){
      if(req.headers['x-edgelab']!==token)return send(res,403,{error:'本机连接已更新，请刷新页面后重试。'})
      if(path.startsWith('/documents/')){
        const key=/^\/documents\/([A-Z0-9]{6,12})\.pdf$/.exec(path)?.[1]
        requireIt(key&&['GET','HEAD'].includes(req.method))
        return stream(req,res,await pdfLocation(key),true)
      }
      if(path==='/api/import-pdf'){
        const result=await importPdf(req)
        if(req.headers['x-library-target']==='zotero')invalidatePapers()
        return send(res,200,result)
      }
      requireIt(req.method==='POST'&&/^application\/json/.test(req.headers['content-type']||''))
      const abort=new AbortController()
      res.on('close',()=>{if(!res.writableEnded)abort.abort()})
      let raw=''
      req.setEncoding('utf8')
      const limit=(path==='/api/files'||path==='/api/exp-write')?1200000:path==='/api/store-record'?245000:150000
      for await(const chunk of req){raw+=chunk;requireIt(raw.length<=limit,'请求太长。')}
      const body=JSON.parse(raw||'{}')
      requireIt(body&&typeof body==='object'&&!Array.isArray(body))
      if(streaming.includes(path.slice(5))){
        res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'no-store'})
        const emit=event=>{if(!res.destroyed&&!abort.signal.aborted)res.write(JSON.stringify(event)+'\n')}
        try{emit({done:await api(path.slice(5),body,abort.signal,emit)})}
        catch(e){emit({error:safeMessage(e)})}
        return res.end()
      }
      return send(res,200,await api(path.slice(5),body,abort.signal))
    }
    if(path==='/'||path==='/index.html'){
      const body=readFileSync(join(dist,'index.html'),'utf8').replace('__EDGELAB_SESSION__',token)
      return send(res,200,body,'text/html; charset=utf-8')
    }
    const file=resolve(dist,'.'+path)
    if(!file.startsWith(dist+sep)||!/^\/[a-zA-Z0-9._/@-]+$/.test(path)||!existsSync(file)||!statSync(file).isFile())return send(res,404,{error:'未找到文件。'})
    return stream(req,res,file)
  }catch(e){
    if(res.headersSent)return res.destroy()
    return send(res,400,{error:safeMessage(e)})
  }
})
server.on('error',e=>{console.error(e.code);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>console.log(app+' '+address))

return server
}

import {chapters,repositories} from '../content/course-sources.mjs'

// Only the explicit refresh button reaches this code. Never accept a URL,
// repository, branch, path, auth header or study material from a request.
const cache=new Map()
const pending=new Map()
async function readJson(relative,signal){
  const response=await fetch('https://api.github.com/repos/'+relative,{
    redirect:'error',credentials:'omit',signal,
    headers:{'User-Agent':'EdgeLab-course-check',Accept:'application/vnd.github+json'},
  })
  if(!response.ok){
    await response.body?.cancel()
    throw Error('HTTP '+response.status)
  }
  const chunks=[]
  let length=0
  for await(const part of response.body){
    length+=part.byteLength
    if(length>256*1024)throw Error('Oversize response')
    chunks.push(part)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function cached(key,loader){
  const hit=cache.get(key)
  if(hit&&hit.expires>Date.now())return hit.value
  if(pending.has(key))return pending.get(key)
  const task=loader().then(value=>{
    cache.set(key,{expires:Date.now()+600000,value})
    return value
  }).finally(()=>pending.delete(key))
  pending.set(key,task)
  return task
}

export async function checkSource(key){
  if(typeof key!=='string'||!Object.hasOwn(chapters,key))throw Error('请选择课程中的一个章节。')
  if(process.env.EDGELAB_TEAM_PREVIEW==='1'||process.env.EDGELAB_OFFLINE==='1'){
    return {ok:false,message:'此环境已关闭联网核验。仍可使用内置资料。'}
  }
  const {path,repo}=chapters[key]
  const {branch}=repositories[repo]
  try{
    return await cached(key,async()=>{
      const signal=AbortSignal.timeout(9000)
      const meta=await cached(repo,async()=>{
        const r=await readJson(repo,signal)
        const stars=r.stargazers_count
        if(r.full_name!==repo||typeof r.archived!=='boolean'||!Number.isSafeInteger(stars)||stars<0)throw Error('Unexpected repository')
        return {stars,archived:r.archived}
      })
      const query=new URLSearchParams({sha:branch,path,per_page:'1'})
      const data=await readJson(repo+'/commits?'+query,signal)
      const commit=Array.isArray(data)&&data[0]
      const date=commit?.commit?.committer?.date
      if(typeof date!=='string'||!Number.isFinite(Date.parse(date))||!/^[a-f0-9]{40}$/.test(commit?.sha||''))throw Error('Unexpected history')
      return {ok:true,...meta,updated:new Date(date).toISOString().slice(0,10),rev:commit.sha,checked:Date.now()}
    })
  }catch(err){
    const limited=['HTTP 403','HTTP 429'].includes(err?.message)
    return {ok:false,message:limited?'GitHub 暂时限制了请求，稍后再试。已保留内置记录。':'未能核对 GitHub 提交，可能离线或原路径已变更。仍可使用内置记录和收录版链接。'}
  }
}

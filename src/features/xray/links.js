// A fragment may select a book and a saved reading. It cannot supply text,
// point to a file path, launch a download or trigger a model request.
export function readingLink(hash){
  const m=/^#papers\/xray\/([A-Z0-9]{6,12})(?:\?([^#]{0,240}))?$/.exec(hash)
  if(!m)return null
  const q=new URLSearchParams(m[2]||'')
  const number=(name,max=100000)=>{
    const s=q.get(name)
    return /^[1-9]\d{0,5}$/.test(s)&&Number(s)<=max?Number(s):undefined
  }
  const mentor=q.get('mentor'),chat=q.get('chat')||''
  const from=number('from'),to=number('to')
  if((q.has('from')||q.has('to'))&&!(from&&to&&to>=from&&to-from<80))return null
  return {key:m[1],from,to,page:number('page')||from,part:number('part',6)||1,sub:number('sub',150)||0,
    mentor:['codex','gemini','both'].includes(mentor)?mentor:'',
    chat:/^[a-f0-9-]{36}$/i.test(chat)?chat:''}
}
export function readingHref(chat,provider){
  const m=/^xray:([A-Z0-9]{6,12}):[a-f0-9]{64}$/.exec(chat?.scope||'')
  if(!m)return ''
  const meta=chat.messages?.[0]?.xray
  const q=new URLSearchParams({mentor:provider,chat:chat.id})
  if(meta?.kind==='pdf'&&(meta.from!==1||meta.to!==meta.total)){
    q.set('from',meta.from);q.set('to',meta.to)
  }
  return '#papers/xray/'+m[1]+'?'+q
}

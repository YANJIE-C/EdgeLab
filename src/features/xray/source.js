// Keep the PDF's own page boundaries, including blank pages and repository covers.
// PDF.js returns text in content-stream order. Do not reorder two-column pages
// or invent characters when it cannot read a formula.
export function pageText(items){
  let text='',prev
  for(const item of items){
    if(typeof item.str!=='string')continue
    const value=item.str.replace(/\0/g,'').replaceAll('ﬁ','fi').replaceAll('ﬂ','fl').replaceAll('ﬀ','ff').replaceAll('ﬃ','ffi').replaceAll('ﬄ','ffl')
    if(prev&&value&&!/\s$/u.test(text)&&!/^\s/u.test(value)){
      const delta=item.transform[4]-(prev.transform[4]+prev.width)
      const height=Math.max(1,Math.min(item.height||1,prev.height||1))
      if(Math.abs(item.transform[5]-prev.transform[5])>height*.86)text+='\n'
      else if(delta>height*.18)text+=' '
    }
    text+=value
    if(item.hasEOL)text+='\n'
    if(value)prev=item
  }
  return text.replace(/[ \t]+\n/g,'\n').replace(/\n{4,}/g,'\n\n').trim()
}

export async function extractSource({doc,key,opened,from,to,signal,progress}){
  if(opened.kind==='text'){
    const text=opened.text||''
    if(text.length>110000)throw Error('索引过长且没有可靠页码。请在 Zotero 下载 PDF 后选择页码精读。')
    return {kind:'index',key,from:0,total:0,pages:[text],cut:!!opened.cut||!!(opened.totalPages>opened.indexedPages)}
  }
  if(!doc)throw Error('PDF 还未就绪。')
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||to>doc.numPages||from>to)
    throw Error('请输入有效的起止页，范围为 1 到 '+doc.numPages+'。')
  if(to-from>=80)throw Error('一次最多精读 80 页。请选出一个完整的章节范围。')
  const pages=[]
  let size=0
  for(let n=from;n<=to;n++){
    signal.throwIfAborted()
    const pg=await doc.getPage(n)
    const content=await pg.getTextContent()
    signal.throwIfAborted()
    const text=pageText(content.items)
    size+=text.length
    if(size>110000)throw Error('读到第 '+n+' 页时超过 11 万字符，请缩小范围。未发送内容。')
    pages.push(text)
    progress(n-from+1)
  }
  return {kind:'pdf',key,from,total:doc.numPages,pages}
}

export const sections=['核心主张','研究起点与取舍','关键设计与消融','公式与手算','证据边界','复现与追问']

// A format deviation must never hide part of the model's answer.
export function splitReport(text){
  const find=level=>[...text.matchAll(/^([#]{2,3})[ \t]*(?:第[ \t]*)?([1-6一二三四五六])(?:[.、)）．：:节]|[ \t])+[^\n]*/gm)]
    .filter(h=>h[1].length===level)
  const main=find(2),headings=main.length?main:find(3)
  const digits='一二三四五六'
  if(headings.length!==6||headings.some((h,i)=>(Number(h[2])||digits.indexOf(h[2])+1)!==i+1))
    return [{title:'精读全文',text:text.trim()}]
  return headings.map((h,i)=>({title:sections[i],text:text.slice(i?h.index:0,headings[i+1]?.index||text.length).trim()}))
}

export function readingExport({item,pdf,meta,entries}){
  const anchor=!item.local&&meta.kind==='pdf'?'zotero://open-pdf/library/items/'+pdf.key+'?page='+meta.from:''
  return ['# '+item.title,[item.authors,item.venue,item.date,item.doi].filter(Boolean).join(' · '),
    'Nature Paper X-Ray · '+meta.label+' · 仅依据提取的文字，图像及公式请回原件核对。',
    meta.missing.length?'未提取到正文的页码　'+meta.missing.join('、'):'',
    anchor?'[在 Zotero 阅读原文]('+anchor+')':'',
    ...entries.flatMap(({label,chat})=>['# '+label,...chat.messages.map(m=>{
      const name=m.me?'学习者':label+' · '+m.model
      const body=anchor?m.text.replace(/\[p\.\s*(\d+)\]/gi,(raw,n)=>
        +n>=meta.from&&+n<=meta.to&&!meta.missing.includes(+n)?raw+'('+anchor.replace(/=\d+$/,'='+n)+')':raw):m.text
      return '### '+name+'\n\n'+body
    })])].filter(Boolean).join('\n\n')
}

const words=/\b(int|void|double|float|const|std|unsigned|for|if|return|bool|auto|struct|using|class|typename|true|false|nullptr|static_cast|template)\b|(\d+(?:\.\d+)?)|([a-zA-Z_]\w*)(?=\s*\()/g
export default function Syntax({text}){
  const nodes=[]
  let at=0
  for(const m of text.matchAll(words)){
    nodes.push(text.slice(at,m.index),<span className={m[1]?'cppWord':m[2]?'cppNum':'cppFunc'} key={m.index}>{m[0]}</span>)
    at=m.index+m[0].length
  }
  return <code>{nodes}{text.slice(at)}</code>
}

import {Worker} from 'node:worker_threads'

let worker, idle, tail=Promise.resolve(), left=0
export function closeCompiler(){
  clearTimeout(idle)
  const old=worker
  worker=null
  if(old)return old.terminate()
}
function isolated(input) {
  return new Promise(resolve=>{
    const cold=!worker
    if(!worker)worker=new Worker(new URL('./worker.mjs',import.meta.url),{
      resourceLimits:{maxOldGenerationSizeMb:460,stackSizeMb:8},execArgv:[]})
    clearTimeout(idle)
    const w=worker
    w.ref()
    let timer=setTimeout(()=>finish({status:'timeout',hint:cold?'首次加载和编译超过 45 秒。请在电脑空闲时重试，或精简模板。':'编译用时超过 15 秒。检查模板或缩短代码。'},true),cold?45000:15000)
    let done=false
    function finish(value,kill=false) {
      if(done)return
      done=true
      clearTimeout(timer)
      w.off('message',listen)
      w.off('error',fail)
      w.off('exit',fail)
      if(kill)closeCompiler()
      else {
        w.unref()
        idle=setTimeout(closeCompiler,180000)
        idle.unref()
      }
      resolve(value)
    }
    function fail(){finish({status:'runtime',hint:'这次计算超出了本机编译器的限制，请精简代码后重试。'},true)}
    function listen(value) {
      if(value.phase==='execute'){
        clearTimeout(timer)
        timer=setTimeout(()=>finish({status:'timeout',hint:'运行超过 2 秒，已停止。请先检查循环的结束条件和步长。'},true),2000)
      } else finish(value)
    }
    w.on('message',listen)
    w.once('error',fail)
    w.once('exit',fail)
    w.postMessage(input)
  })
}
const diagnoses = [
  [/return-stack-address|reference to stack memory|address of stack memory|associated with local variable .*returned|captured by reference in a lambda expression returned/i,'正在把局部对象的地址或引用带出函数。函数结束后它的生命周期已经结束。查看返回引用、指针或 Lambda 的捕获列表，考虑把需要的小值随结果一起带走。'],
  [/cannot assign to variable .*const|read-only variable is not assignable|cannot assign to return value.*const|cannot assign to .*const|cannot increment value of type .*const|read-only location|cannot assign to non-static data member within const member function/i,'这条访问路径带有 const。检查赋值左边要改的是指针本身、它指向的值，还是只读对象的成员。'],
  [/call to (?:implicitly-)?deleted constructor|implicitly-deleted copy constructor|deleted copy constructor|deleted function|overload resolution selected deleted operator/i,'正在调用被禁用的构造或赋值操作。若对象拥有独占资源，先判断这里应该只借用，还是把释放责任交给接收者。'],
  [/cannot bind to (?:a )?temporary|cannot bind to (?:a )?value|expects an (?:rvalue|lvalue)|non-const lvalue reference|would lose const qualifier|discards qualifiers/i,'引用无法绑定到这份实参。先看实参是左值还是临时值，再检查双方的 const 限制。'],
  [/cannot be implicitly captured|not captured|does not have a capture-default|capture.*not specified/i,'Lambda 使用了外部局部变量。检查方括号中的捕获列表，以及回调执行时原来的对象是否还在。'],
  [/deduced conflicting types for parameter|deduced conflicting types for .*parameter|conflicting types for .*template/i,'同一个模板参数从几处实参推导出了不同类型。先比较 int 和 double，再决定要转换类型还是显式指定模板实参。'],
  [/expected ';'/,'这一句末尾可能缺少分号。也请检查光标上一行。'],
  [/use of undeclared identifier/,'这个名字尚未声明。C++ 区分大小写，请和参数列表逐字对照。'],
  [/expected '}'/,'花括号没有配对。检查函数和 if 语句的结束位置。'],
  [/expected '\)'/,'圆括号没有配对。先找到最近的左括号。'],
  [/non-void function|does not return a value|must return a value/,'需要返回一个结果。检查每条分支是否都能走到 return。'],
  [/expected expression/,'编译器在这里需要一个值或表达式。检查运算符两侧有没有遗漏的变量。'],
  [/redefinition of/,'同一个名字定义了两次。查看第一处声明，修改其中一个名字。'],
  [/division by zero|divide by zero|remainder by zero/i,'除数是 0。请先处理空输入，再除法或取余。'],
  [/out of bounds|unreachable/i,'发生了非法访问或程序异常结束。先核对数组的合法下标。'],
  [/undefined symbol: main|entry symbol not defined/,'自由练习需要一个 int main() 作为程序入口。'],
  [/file not found/,'本地 C++17 练习支持标准库。请核对头文件，CUDA 运行时不在本地练习环境里。'],
  [/tests.cpp/,'判题入口无法调用你的函数。请保留题目给出的函数名、参数列表和返回类型。'],
  [/no matching function/,'核对函数名、参数的数量和类型。'],
  [/cannot initialize|cannot convert|incompatible/,'等号两边或函数的输入类型不匹配，请检查变量类型。']
]
export function diagnostic(result,code) {
  const raw = result.raw||''
  const matches = [...raw.matchAll(/^main\.cpp:(\d+):(\d+): (?:fatal )?(error|warning): (.*)$/gm)]
  const markers=matches.slice(0,8).map(m=>({line:+m[1],column:+m[2],severity:m[3],message:m[4]}))
  const errorLine=markers.find(m=>m.severity==='error')?.line
  const hint = result.hint || diagnoses.find(([reg])=>reg.test(raw))?.[1] || (result.status==='runtime'?
    (raw.indexOf('输出超过')>=0?raw:'程序异常停止，请从最简单的输入开始，检查除数、下标和返回值。'):'从第一条报错开始改。后面的错误可能由同一个问题引起。')
  return {...result,markers,hint,errorLine}
}

export async function compile(lesson,code,stdin=''){
  if(typeof code!=='string'||typeof stdin!=='string'||code.length>20000||stdin.length>12000)
    throw Error('代码最多 20,000 字符，标准输入最多 12,000 字符。')
  if(left>=4)throw Error('本地编译器正忙，请稍后再试。')
  left++
  try {
    const job=tail.then(()=>isolated({lesson,code,stdin}))
    tail=job.catch(()=>null)
    const result=await job
    return result.status==='ok'||result.status==='checked'?result:diagnostic(result,code)
  }finally{left--}
}
export function runFile(code,stdin){
  return compile({id:'playground',tests:[]},code,stdin)
}

// Keep the reasoning tied to the exact input that was just compiled.
const pretty=v=>Number.isFinite(v)?String(+v.toPrecision(7)):String(v)
export function walkCase(id,example){
  if(!example)return []
  const [a,b,c,d]=example.args,out=pretty(example.expected)
  const triple=[a,b,c]
  switch(id){
    case 'cpp_values':return b?['总耗时 '+a+' ms，分给 '+b+' 帧。','先按浮点数相除，得到每帧 '+out+' ms。']:['帧数为 0，没有可平均的数据。','按题目约定返回 0，不执行除法。']
    case 'cpp_loop':return ['只检查前 '+d+' 个元素。','保留非负项 ['+triple.slice(0,d).filter(v=>v>=0).join(', ')+']，从 0 累加到 '+out+'。']
    case 'cpp_ref':return ['调用者的 total 从 '+a+' 开始。','通过同一对象的别名加上 '+b+'，外部读到 '+a+' + '+b+' = '+out+'。','若只改形参副本，外面仍是 '+a+'。'+(!b?'本例增量为 0，需再试非零增量。':'')]
    case 'cpp_const':return ['原配置中的阈值是 '+a+'。','只读绑定不创建新的 Config，复制次数应为 0。','通过绑定读取原阈值，得到 '+out+'。']
    case 'cpp_ptr':return ['调用者预置 result = −1。',a?'提供了有效地址，写入 '+b+'，原位置变成 '+out+'。':'指针为空，跳过写入，保留 −1。']
    case 'cpp_slice':return ['起点为 '+d+'，可读项数为 '+(3-d)+'。','指针所见的范围是 ['+triple.slice(d).join(', ')+']。','从 0 累加这部分，得到 '+out+'。']
    case 'cpp_cursor':return ['游标初始下标为 '+a+'，尾后位置是 3。',a<3?'向前走一项，调用方现在指向位置 '+out+'。':'已经位于尾后，保留 3，不能继续前进或解引用。']
    case 'cpp_life':return ['第一份结果拥有分数 '+a+'。','第二次调用得到 '+b+'，第一次的对象仍独立存在。','读第一份的 score，得到 '+out+'。']
    case 'cpp_class':return ['初始化时把偏置 '+a+' 存入对象。','只读成员将输入 '+b+' 加上偏置，得到 '+out+'。']
    case 'cpp_raii':return ['单独借出再归还，确保 '+a+' → '+(a-1)+' → '+a+'。','解码期间借用一个槽，剩余 '+(a-1)+'。',(b?'坏帧提前退出':'正常返回')+'都会结束作用域，析构归还后仍有 '+out+' 个。']
    case 'cpp_vector':return b?['保留第一个值 '+a+'，新增 '+(b-1)+' 个 −1。','共 '+b+' 个元素，合计 '+a+' − '+(b-1)+' = '+out+'。']:['调整后的长度应为 0。','没有可读元素，求和初值为 0。']
    case 'cpp_range':return ['每一项都加 '+d+'，原容器应变成 ['+triple.map(x=>x+d).join(', ')+']。','调用者逐项检查，求和得到 '+out+'。']
    case 'cpp_lambda':return ['在函数返回前保存阈值 '+d+'。','严格超过阈值的读数为 ['+triple.filter(x=>x>d).join(', ')+']。','符合条件的个数为 '+out+'。']
    case 'cpp_sort':{
      const ranking=triple.map((x,i)=>[x,3-i]).sort((x,y)=>x[0]-y[0]||x[1]-y[1])
      return ['先按耗时升序，同耗时再按编号升序。','排好后（耗时 / 编号）为 '+ranking.map(v=>v.join(' / ')).join('，')+'。','按顺序取编号，拼成 '+out+'。']
    }
    case 'cpp_optional':return [a?'见到有效读数，保存 '+b+'。':'没有收到，返回空的可选值。',a?'不需要回退，直接读出 '+out+'。':'本次采用回退读数 '+c+'。']
    case 'cpp_unique':return a?['源拥有数值为 '+b+' 的原对象。','交接后源为空，目标地址与交接前一致，故读到 '+out+'。']:['源一开始就是空的。','交接后两边都为空，按观察约定记作 −1。']
    case 'cpp_move':return ['刚进入函数时源值为 '+a+'。','消费时期望 0 次复制和 1 次移动。','通过计数检查后，读取接收者的值 '+out+'。']
    case 'cpp_shared':return ['生产者和读者指向同一整数 '+a+'。','生产者改写为 '+a+' + '+b+' = '+out+'。','生产者放手，读者仍拥有，故能看到更新后的值。']
    case 'cpp_weak':return [a?'还存在强拥有者，目标值 '+b+'。':'拥有者已经销毁，弱观察者不续期。',a?'取得有效临时句柄，读取 '+out+'。':'lock 失败，只能返回回退值 '+c+'。']
    case 'cpp_template':return [c?'两项都加 0.5，推导类型为 double。':'输入均为 int，返回也应保持 int。','比较 '+(a+c*0.5)+' 和 '+(b+c*0.5)+'，保留较小值 '+out+'。']
    case 'cpp_callable':return ['当前规则是统计'+['负数','大于 5 的数','偶数'][d]+'。','逐项得到 '+triple.map(x=>(d===0?x<0:d===1?x>5:x%2===0)?'真':'假').join('、')+'。','共有 '+out+' 项为真。']
    case 'cpp_forward':return [b?'调用者给出右值表达式，T 推导为 int。':'调用者传入左值，T 推导为 int&。','按原类别转交，下游选择'+(b?'右值':'左值')+'重载，得到 '+(b?20:10)+' + '+a+' = '+out+'。']
    case 'cpp_reuse':return ['第一轮存在 '+a+' 个 −1。','第二轮调整为 '+b+' 项，前 '+Math.min(a,b)+' 项原来的内容需要覆盖。','写满本轮值后，总计 '+b+' × '+c+' = '+out+'。']
    case 'cpp_project':return ['只取前 '+example.args[4]+' 项，预算为 '+d+'。',...triple.slice(0,example.args[4]).map((x,i)=>'编号 '+i+(x<0?' 缺失，跳过。':x>d?' 耗时 '+x+' 超过 '+d+'，跳过。':' 耗时 '+x+'，满足预算。')),example.expected<0?'无合格候选，空状态记为 −1。':'选合格项中的最低耗时，并列保留先到者，得到编号 '+out+'。']
    case 'thread_index':return ['块 '+a+' 前面有 '+a+' 个完整块，每块 '+b+' 个线程。','本块起点是 '+a+' × '+b+' = '+a*b+'。','从起点再走 '+c+' 步，得到 '+out+'。']
    case 'bounds':return ['先检查 '+a+' 是否非负，再检查它是否小于 '+b+'。',example.expected===-1?'不在合法区间 [0, '+b+') 内，按约定返回 −1。':'两项都成立，保留下标 '+out+'。']
    case 'grid_size':return ['完整块有 '+Math.floor(a/b)+' 个，还剩 '+a%b+' 个元素。',a%b?'余数非零，再启动一块。尾块有 '+(b-a%b)+' 个无效线程。':'没有余数，无需额外的块。','共 '+out+' 块。']
    case 'layout':return ['每路含 5 × 14 = 70 个元素。','跳过 '+a*70+' 个整路元素，再跳过 '+b*14+' 个整帧元素。','加上通道 '+c+'，下标为 '+out+'。']
    case 'weights':return ['每个参数占 '+b+' ÷ 8 = '+b/8+' 字节。','只算权重为 '+a+' × '+b/8+' = '+out+' B。','折合约 '+pretty(example.expected/1048576)+' MiB。未计入中间张量、运行时和工作区。']
    case 'segments':return b?['每段容纳 8 个 FP32 元素。第一个元素在第 '+Math.floor(a/8)+' 段。','最后一个元素是 '+(a+b-1)+'，在第 '+Math.floor((a+b-1)/8)+' 段。','首尾段都计入，共 '+out+' 段。']:['读取数量为 0，不触及任何区段。']
    case 'fusion':return ['有 '+(b-1)+' 个中间边界。','每个边界先写后读，搬运 '+a+' × 4 × 2 字节。','理论上减少 '+out+' 字节。实际速度还要测量。']
    case 'sensor_mask':return ['安装位贡献 '+(a*2)+'。','到达标志是 '+b+'。观测位要同时满足已安装和已到达，贡献 '+Number(a&&b)+'。','两部分合起来是 '+out+'。']
    case 'dot_product':return ['从偏置 '+d+' 开始。','只取前 '+c+' 对元素。'+a.slice(0,Math.min(c,5)).map((v,i)=>v+' × '+b[i]+' = '+pretty(v*b[i])).join('，')+(c>5?' …':''),'将乘积累加到偏置，得到 '+out+'。']
    case 'softmax':{const m=Math.max(a,b);return ['最大分数为 '+m+'，同时减去它得到 '+pretty(a-m)+' 和 '+pretty(b-m)+'。','分别求指数，得到 '+pretty(Math.exp(a-m))+' 和 '+pretty(Math.exp(b-m))+'。','用第一项除以两项之和，得到 '+out+'。']}
    case 'gru_gate':return ['旧状态贡献 '+a+' × '+c+' = '+pretty(a*c)+'。','候选状态贡献 '+b+' × (1 − '+c+') = '+pretty(b*(1-c))+'。','相加得到 '+out+'。']
    case 'warp_lane':return ['前面有 '+Math.floor(a/b)+' 个完整组，每组有 '+b+' 个线程。','剩余的 '+out+' 就是组内编号。']
    case 'reduction':{const touched=a.map((v,i)=>i).filter(i=>i<b&&i%d===c);return ['从 '+c+' 号元素开始，每次跨过 '+d+' 个位置，跳过下标不小于 '+b+' 的项。',touched.length?'读到下标 '+touched.slice(0,10).join('、')+(touched.length>10?' …':'')+'。':'这条 lane 没有元素可读。','部分和为 '+out+'。']}
    case 'bank':return ['一个窗含三个门的输入投影，共 3 × '+b+' = '+b*3+' 个数。','每个数 '+c+' B，所以一窗占 '+b*c*3+' B。','保留 '+a+' 个历史窗，再加当前窗，共 '+out+' B。']
    case 'ring':return ['从物理槽 '+a+' 前进 '+b+' 格得到 '+(a+b)+'。','以 '+c+' 为周期回绕，落在槽 '+out+'。']
    case 'reuse':{const missing=['记录','掩码','特征','重叠位置'].filter((v,i)=>!example.args[i]);return [missing.length?'以下条件不满足复用要求。'+missing.join('、')+'。':'四项条件全部满足，可复用投影。','这条规则只判断输入投影，合法历史起点的隐藏状态仍要重算。']}
    case 'p95':return a?['最近秩是把 '+a+' × 0.95 向上取整，得到 '+(example.expected+1)+'。','数组从 0 开始，减 1 后是 '+out+'。']:['空数组没有可用的秩，按题目约定返回 −1。']
    case 'speed':return ['前值减后值得到 '+pretty(a-b)+'。','用前值 '+a+' 作分母，乘 100 后得到 '+out+'%。','加速比另算，前值除以后值为 '+pretty(a/b)+' 倍。']
    case 'int8':return ['先除以缩放因子，得到 '+pretty(a/b)+'。','四舍五入，恰好半个单位时远离 0，得到 '+(Math.sign(a)*Math.round(Math.abs(a/b)))+'。','截断到 [−127, 127] 后为 '+out+'。']
    case 'energy':return c?['整板能耗为 '+a+' W × '+b+' s = '+pretty(a*b)+' J。','乘 1000 换为毫焦，再除以 '+c+' 个窗，得到 '+out+' mJ/窗。']:['没有完成有效窗口。分母为 0，按约定返回 −1。']
    default:return []
  }
}

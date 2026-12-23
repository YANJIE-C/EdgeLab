// Each project extension includes an independent C++ implementation. The installer
// checks it against numerical examples before adding the lesson to the local library.
export const extras=[]
function define(id,title,signature,objective,concept,request,tips,reason,interview,inputs,oracle,body){
  const name=signature.split('(')[0].split(' ').at(-1)
  const params=signature.slice(signature.indexOf('(')+1,-1).split(',').map(v=>v.trim().split(' ').at(-1))
  const starter='// '+objective+'\n'+signature+' {\n    // TODO: 先处理最小输入\n    return 0;\n}\n'
  extras.push({id:'plus_'+id,title,name,signature,params,objective,concept,request,tips,reason,interview,starter,
    cases:inputs.map(args=>({args,expected:oracle(...args)})),reference:signature+' {\n    '+body+'\n}'})
}
define('stride','一个线程处理几个数','int workCount(int n, int tid, int stride)',
  '用跨步访问覆盖比网格更长的输入',
  '如果总共有 8 个线程处理 19 个数，2 号线程会处理下标 2、10、18。只要下标还没有到 n，就继续往后走一个 stride。',
  '返回这个线程负责的元素个数。n 在 0 到 10000 之间，stride 为正，tid 位于 0 到 stride−1。',
  ['先把 n 设为 0，想想是否有人需要工作。','试写出循环中第一个下标和每轮要增加的量。','从 tid 开始，仍小于 n 就记 1 次，把下标加上 stride。'],
  '把等于 n 的位置排除掉。留意有些线程从一开始就没有任务。',
  '当网格小于任务数时，跨步循环怎样保证不同线程不会重复写入？',
  [[19,2,8],[19,3,8],[0,0,8],[7,7,8],[8,7,8],[1025,0,256],[10000,0,1],[64,4,5]],
  (n,t,s)=>Math.max(0,Math.ceil((n-t)/s)),'int count = 0;\n    for (int i = tid; i < n; i += stride) ++count;\n    return count;')
define('peak','临时工作区的生命周期','int requiredPeak(int live, int first, int second, int overlap)',
  '比较可复用与同时存活的工作区',
  '算子 A 和算子 B 都需要临时工作区。串行时可以复用一块缓冲，同时执行时则需保留两份。这里忽略对齐和分配器行为。',
  '给定常驻 live、两份工作区 first 与 second，单位为 KiB，数值在 0 到 100000 之间。overlap 为 1 表示同时执行，为 0 表示可完全复用，返回理论峰值 KiB。',
  ['先考虑两个工作区一样大，且绝不重叠的情形。','能复用时只需满足较大的那一份。','常驻部分只算一次。重叠时再把两份工作区同时计入。'],
  '如果串行时也把两份工作区相加，就把时间上错开的内存重复计算了。',
  '怎样通过 profiler 或分配记录证明峰值来自同时存活的工作区？',
  [[90,64,128,0],[90,64,128,1],[0,0,0,0],[120,20,10,0],[10,5,5,1],[12,0,48,1],[64,128,128,0]],
  (a,b,c,t)=>a+(t?b+c:Math.max(b,c)),'return live + (overlap ? first + second : (first > second ? first : second));')
define('visible','统计真正可见的传感器','int visibleCount(int installed, int arrived)',
  '把多路传感器的安装状态打包到位掩码',
  '一个字节有 8 位。第 k 位为 1 表示第 k 路对应条件成立。只有同时满足安装与到达，才真的可以使用。',
  'installed 和 arrived 都是 0–255 的整数。返回两者相同位置均为 1 的位数。例如 7 和 5 的二进制低三位为 111 与 101，答案为 2。',
  ['手写 8 个位置，逐位判断。','先按位与，得到可见的位掩码。','循环 8 次，每次检查最低位后向右移一位。'],
  '逻辑与只会得到真或假。这里要逐位判断，再统计置位数。',
  '位掩码比逐个布尔值传输能节约多少空间？解包有什么代价？',
  [[7,5],[0,255],[255,255],[16,15],[170,85],[128,192],[77,91]],
  (a,b)=>(a&b).toString(2).split('1').length-1,'int bits = installed & arrived, n = 0;\n    for (int k=0; k<8; ++k) n += (bits >> k) & 1;\n    return n;')
define('partial','归约后只加一次偏置','double combine(double p0, double p1, double p2, double p3, double bias)',
  '把四个局部点积合并为一个输出',
  '四个线程分别算了四份局部和。此处输入的每一份都没有加偏置，最后整行只加一次。先写出等价的标量程序，之后再考虑 warp 指令。',
  '返回 p0、p1、p2、p3 之和再加一次 bias。输入均为有限小数，范围 −100 到 100。',
  ['先把四个部分全设为 0。','尝试按照 lane 0 与 lane 2、lane 1 与 lane 3 两两相加。','两组和再相加，加一次 bias。'],
  '每个部分都不含偏置，最终整行只能加一次。',
  '为什么并行归约改变浮点加法次序后，不该只用完全相等做测试？',
  [[1,2,3,4,1],[0,0,0,0,-5],[-3,3,1,-1,0],[.1,.2,.3,.4,.5],[5,2,-1,9,0],[99,-99,-1,2,3]],
  (a,b,c,d,e)=>a+b+c+d+e,'return (p0+p2) + (p1+p3) + bias;')
define('cache','连续请求的投影重算量','int newWindows(int valid, int overlap, int compatible)',
  '根据重叠程度和缓存有效性计算工作量',
  '缓存只对同一输入定义下的有效历史有用。传感器掩码或输入内容变化时，需要保守地放弃旧投影。本题假定已由上游准确给出匹配状态。',
  'valid 在 0–6 内，overlap 在 0 到 valid 之间，compatible 为 0 或 1。兼容时重叠部分可复用，不兼容时全部重算。返回需要计算的新投影数。',
  ['不兼容时可以信任哪些旧值？','手算有效窗为 6、重叠为 5 的情况。','先按 compatible 分支，只有兼容时才减去重叠部分。'],
  'overlap 描述位置重叠，不保证特征内容相同。先确认 compatible。',
  '用几位标志设计一个缓存失效测试，如何说明没有把跨人记录接在一起？',
  [[6,5,1],[6,5,0],[1,0,1],[0,0,0],[2,2,1],[4,1,1],[3,3,0]],
  (n,h,c)=>n-h*c,'return compatible ? valid - overlap : valid;')
define('deadline','云边协同的截止时间','int canOffload(int uplink, int cloud, int downlink, int budget, int online)',
  '先判断一次云端复核来不来得及',
  '上传、云端计算和下行回复顺序执行。离线时直接走本地路径。这个简化判断只评价可行性，模型能否把预测改对仍需独立验证。',
  '各项时长与预算为 0–100000 ms，online 为 0 或 1。在线且返回总时长不超过剩余预算时返回 1，否则返回 0。',
  ['先处理离线。','把一条请求画成三个首尾相接的时间段。','在线时让三段和与预算比较，正好等于也应通过。'],
  '别遗漏下行回复。只测云端推理时间会低估用户等待。',
  '如果网络波动大，能不能直接把各段 P95 相加作为端到端 P95？',
  [[5,7,4,16,1],[5,7,4,15,1],[0,0,0,5,0],[0,0,0,0,1],[1,90,10,100,1],[33,20,15,90,1],[12,8,6,30,0]],
  (a,b,c,d,e)=>Number(e===1&&a+b+c<=d),'return online && uplink + cloud + downlink <= budget;')

define('align16','推理缓冲区对齐','int padBytes(int n)',
  '算出缓冲区长度对齐到 16 字节需要补多少字节',
  '假设推理引擎按 16 字节一组分配空间。17 字节会跨入第二组。要让总长度刚好占满整数个组，需要补几字节？本题只处理长度，缓冲区起始地址由引擎另行安排。',
  '输入原始长度 n，范围是 0 到 1024 字节，含两个端点。返回需要补的最少字节数，范围是 0 到 15。已经对齐或 n 为 0 时无需补齐。',
  ['先画两组，每组 16 格。把 15、16、17 依次填进去。','用 n % 16 看最后一组已用多少。余数为 0 的情况值得单独检查。','先求 16 与余数的差。若差为 16，想想怎样再次用取余得到 0。'],
  '检查 n 为 0、16、1024 的情况。已经对齐时不能再多分配一整组。',
  '如果需要对齐到任意正整数个字节，你会如何写一个通用函数？长度对齐能否保证指针地址对齐？',
  [[0],[1],[15],[16],[17],[42],[1023],[1024]],
  n=>Math.ceil(n/16)*16-n,'return (16 - n % 16) % 16;')

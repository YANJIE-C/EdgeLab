// Optional projects use static reference code checked against a numerical oracle.
// The task never goes to a remote GPU. Only public starter code reaches the browser.
const c=(args,expected)=>({args,expected})
const masked={
  id:'project_pool',track:'deployment',title:'缺帧下的稳定池化',name:'pool',mins:25,
  signature:'double pool(const double scores[], const double values[], const double valid[], int n)',
  params:['scores','values','valid','n'],lines:[61,67],viz:'pool',
  objective:'手写一个能跳过无效帧的注意力池化算子',
  concept:'设备采到几帧信号。每帧有一个分数和一个特征值，但有的帧丢失了。我们只在有效帧上做 softmax，再求加权和。逐帧有效位是本题的扩展，教学核 routes 先在整路级别检查缺失。',
  request:'n 在 0 到 8 之间。valid[i] 为 1 才参与，分数范围为 −1000 到 1000。先从有效分数中取最大值，再用平移后的指数加权。没有有效帧时返回 0。要求 O(n) 时间、O(1) 额外空间。',
  tips:['把某个无效帧分数改成 1000，返回值应该变化吗？','遍历两次。第一遍只在有效帧里找最高分，记得判断是否找到过。','第二遍把 exp(score − peak) 累加到分母，把它乘特征值再累加到分子。'],
  reason:'检查无效帧是否参与了最大值或分母的计算。留意所有有效分数都为负的情况。',
  interview:'为什么只把无效帧的特征清零还不够？当全部有效帧分数接近 −1000 时，怎样避免 0/0？',
  cases:[
    c([[0,0,0],[2,30,6],[1,0,1],3],4),
    c([[1000,999],[7,3],[1,1],2],(7+3/Math.E)/(1+1/Math.E)),
    c([[2,5],[2,6],[0,0],2],0),
    c([[1000,-1000,-1000],[90,1,3],[0,1,1],3],2),
    c([[],[],[],0],0),c([[-5,0,3],[6,7,-1],[0,0,1],3],-1),
    c([[4,2,0],[8,3,2],[1,1,0],3],(8*Math.exp(2)+3)/(Math.exp(2)+1)),
    c([[0,0,0,0,0],[1,3,5,7,9],[1,1,1,1,1],5],5)
  ]
}
masked.starter='#include <cmath>\n#include <algorithm>\n\n'+masked.signature+` {
    // TODO 1 只从有效帧中找最大分数
    double peak = -1001.0;
    // TODO 2 计算加权和与归一化所需的分母
    double numerator = 0.0;
    double denominator = 0.0;
    // TODO 3 所有帧都丢失时避免除零
    return 0.0;
}
`
masked.reference='#include <cmath>\n#include <algorithm>\n'+masked.signature+` {
  double peak = -1001, sum = 0, weight = 0;
  for(int i=0;i<n;++i)if(valid[i])peak=std::max(peak,scores[i]);
  for(int i=0;i<n;++i)if(valid[i]){
    double a=std::exp(scores[i]-peak);
    sum+=a*values[i];
    weight+=a;
  }
  return weight>0 ? sum/weight : 0;
}`

const stream={
  id:'project_replay',track:'embedded',title:'滑窗推理回放器',name:'replay',mins:40,
  signature:'double replay(const double x[], const double seen[], int n, int width, int resetAt, int mode)',
  params:['x','seen','n','width','resetAt','mode'],lines:[89,93],viz:'replay',
  objective:'同时验证滑窗的预测结果和投影调用次数',
  concept:'练习滑动窗口。每窗只保存一个投影 a = 2x + 1。每来一个时间点，保留最近 width 个位置，重置 h = 0，再按从旧到新的顺序对可见窗做 h = (h + a) / 2。公式用于学习滑窗边界，未复现整个 GRU。',
  request:'只修改 push。width 为 1–6。seen=0 的窗占位置，跳过投影与递推。resetAt 为记录切换下标，−1 表示从不切换，遇到时先清空旧记录。每个可见新窗只调用一次 project。mode=0 检查最终 h，mode=1 检查整个回放的实际投影次数。保持 project 和 replay 不变。',
  tips:['先写一个搬移式缓存。槽 0 最老，width−1 最新。清空时只需重置有效标志。','先前移投影和有效标志，再根据 seen 决定末尾是否写新投影。无效窗也要把时间向前推。','每次推理都在函数内新建一个值为 0 的 h。只遍历当前有效槽，不要再次调用 project。'],
  reason:'分别看 mode。最终 h 错了要查窗口顺序和跨记录清空。调用次数错了要查是否重复投影了旧窗。',
  interview:'如何证明窗口边界正确，而且旧投影没有重复计算？把搬移式缓存替换为环形数组时要再测什么？'
}
const head=`// 一维教学模型。只修改 push，保留计数器。
static int calls = 0;
double project(double x) {
    ++calls;
    return 2.0 * x + 1.0;
}

struct Stream {
    double bank[6]{};
    bool valid[6]{};

    double push(double x, bool seen, int width, bool reset) {
`
const tail=`    }
};

`+stream.signature+` {
    calls = 0;
    Stream stream;
    double h = 0.0;
    for (int i = 0; i < n; ++i)
        h = stream.push(x[i], seen[i] != 0, width, i == resetAt);
    return mode == 1 ? calls : h;
}
`
stream.starter=head+`        // TODO 1 若切换记录，清空历史
        // TODO 2 前移缓存，追加这个时间点
        // TODO 3 从 h=0 开始，只用有效槽重算
        return 0.0;
`+tail
stream.reference=head+`        if(reset)for(int j=0;j<width;j++)valid[j]=false;
        for(int j=0;j<width-1;++j) {
            valid[j]=valid[j+1];
            bank[j]=bank[j+1];
        }
        valid[width-1]=seen;
        if(seen)bank[width-1]=project(x);
        double h=0;
        for(int j=0;j<width;++j)if(valid[j])h=(h+bank[j])/2;
        return h;
`+tail
function replayCase(x,seen,w,reset,mode){
  const first=Math.max(0,reset,x.length-w)
  let y=0
  for(let i=first;i<x.length;i++)if(seen[i])y=(y+2*x[i]+1)/2
  return c([x,seen,x.length,w,reset,mode],mode?seen.reduce((a,b)=>a+b,0):y)
}
stream.cases=[
  [[1,2,3,4],[1,1,0,1],3,-1],[[1,2,3,4],[1,1,1,1],3,-1],[[1,2,3,4],[1,0,1,1],3,-1],
  [[1,2,3,4,5,6,7,8],[1,1,0,1,1,1,1,1],3,-1],
  [[3,-1,5,7],[1,1,1,1],6,3],[[3,4,5],[1,0,0],2,-1],
  [[-1,0,4],[1,1,0],1,1],[[9,8,7,6,5,4,3,2,1],[1,1,1,1,0,1,1,1,1],6,5],
  [[9],[0],1,0],[[],[],3,-1]
].flatMap(a=>[0,1].map(mode=>replayCase(...a,mode)))

const quant={
  id:'project_qdot',track:'operator',title:'INT8 量化线性层',name:'qdot',mins:30,
  signature:'double qdot(const double x[], const double w[], int n, double sx, double sw, double bias)',
  params:['x','w','n','sx','sw','bias'],lines:[6,9],viz:'qdot',
  objective:'完成对称量化、整数累加和反量化',
  concept:'从原始 FP32 dot 出发，尝试一个整数版本。先用 double 表达输入，再按不同尺度分别量化为 −127 到 127 的整数，乘积统一用 int 累加，最后恢复量纲并加偏置。实测部署时还需核对后端算子的实际精度。',
  request:'实现 quant 和 qdot。量化为 std::round(v / s)，再截到 [−127, 127]。返回整数点积 × sx × sw + bias。偏置只加一次。n 在 0–64，两个尺度均大于 0，缩放后绝对值小于一百万。',
  tips:['先在一对标量上手算一次缩放、取整和截断。','整数累加不包含偏置，只有最后恢复到浮点单位后才加偏置。','输入用 sx，权重用 sw。每一对相乘后累加，最终只反量化一次。'],
  reason:'注意负半数的舍入、127 的对称范围，以及输入和权重的尺度是两个不同的数。',
  interview:'函数数值正确，能否据此声称在 NPU 上加速？你会如何检查算子回退和真实开销？'
}
quant.starter='#include <cmath>\n#include <algorithm>\n\nint quant(double v, double s) {\n    // TODO 舍入并截断\n    return 0;\n}\n\n'+quant.signature+` {
    int acc = 0;
    // TODO 循环量化、相乘并累加
    // TODO 反量化，最后加入偏置
    return acc;
}
`
quant.reference='#include <cmath>\n#include <algorithm>\nint quant(double v, double s){return std::clamp(int(std::round(v/s)),-127,127);}\n'+quant.signature+` {
    int sum=0;
    for(int i=0;i<n;++i)sum+=quant(x[i],sx)*quant(w[i],sw);
    return sum*sx*sw+bias;
}`
const round=(v,s)=>Math.min(127,Math.floor(Math.abs(v/s)+.5))*Math.sign(v)
quant.cases=[
  [[1,2],[3,4],1,1,1], [[.75,-.75],[2,-2],.5,1,.5],
  [[4],[2],.5,.25,-1], [[-130,140],[2,-1],1,1,.125],
  [[],[],.5,1,3], [[.125,-.125],[1,0],.25,.5,0],
  [[3,-2,80],[6,-3,150],.5,1,-1],[[0,0],[0,1],1,1,.75]
].map(([x,w,sx,sw,bias])=>c([x,w,x.length,sx,sw,bias],
  bias+sx*sw*x.reduce((v,t,i)=>v+round(t,sx)*round(w[i],sw),0)))
export const projects=[masked,quant,stream]

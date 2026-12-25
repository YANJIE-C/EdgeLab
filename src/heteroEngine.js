// Heterogeneous Edge-Cloud Inference Mastery Engine
// Real hardware specs, Roofline physics, multi-format Profiler parser,
// Diagnostic Gate evaluator, 4-stage Optimization Ladder, Cloud-Edge Split Pareto model,
// and industrial framework scaffolds (PyTorch C++/CUDA Ext, TensorRT/ONNX, Nsight).

export const HARDWARE_PROFILES=[
  {id:'l20',name:'NVIDIA L20 (48GB)',tier:'cloud',fp32:59.8,fp16:119.5,int8:239.0,bw:864,pcieBw:25,powerW:275,unified:false,note:'Ada 数据中心卡，显存大、FP16/INT8 Tensor Core 强劲，适合云端/实验室基准与大模型蒸馏'},
  {id:'rtx4090',name:'RTX 4090 (24GB)',tier:'cloud',fp32:82.6,fp16:165.2,int8:330.0,bw:1008,pcieBw:25,powerW:450,unified:false,note:'超 1 TB/s 显存带宽与高算力，小算子极易暴露 CPU Kernel Launch Overhead'},
  {id:'rtx4070ti',name:'RTX 4070 Ti / SUPER',tier:'cloud',fp32:40.1,fp16:80.2,int8:160.0,bw:504,pcieBw:25,powerW:285,unified:false,note:'实验室主力训练/推理卡，504–672 GB/s 带宽适合作为端云协同近边节点'},
  {id:'rtx3060',name:'RTX 3060 (12GB)',tier:'edge-gpu',fp32:12.7,fp16:25.5,int8:51.0,bw:360,pcieBw:16,powerW:170,unified:false,note:'入门级独立 GPU，常用于工业工控机端侧部署对照'},
  {id:'orin-nano',name:'Jetson Orin Nano (8GB · 15W)',tier:'edge',fp32:1.28,fp16:20.0,int8:40.0,bw:68,pcieBw:68,powerW:15,unified:true,note:'CPU/GPU 共享 LPDDR5 统一内存，68 GB/s 带宽与 15W 功耗墙是端侧推理的主要瓶颈'},
  {id:'agx-orin',name:'Jetson AGX Orin (32/64GB · 60W)',tier:'edge',fp32:5.3,fp16:138.0,int8:275.0,bw:204,pcieBw:204,powerW:60,unified:true,note:'旗舰边缘端卡，统一内存 204 GB/s + 双 DLA NPU，适合多模态实时端侧推理'},
  {id:'rpi5',name:'Raspberry Pi 5 (A76 · 8W)',tier:'edge',fp32:0.077,fp16:0.15,int8:0.31,bw:17,pcieBw:17,powerW:8,unified:true,note:'纯 ARM CPU 边缘节点，NEON SIMD + INT8 量化与小缓存复用收益极显著'}
]

export const PRECISION_OPTIONS=[
  {id:'fp32',label:'FP32 (4B)',bytesPerElem:4},
  {id:'fp16',label:'FP16 / BF16 (2B)',bytesPerElem:2},
  {id:'int8',label:'INT8 (1B)',bytesPerElem:1}
]

export function peakFor(hw,precision='fp16'){
  if(!hw)return 1
  if(precision==='fp32')return Math.max(0.01,Number(hw.fp32)||1)
  if(precision==='int8')return Math.max(0.01,Number(hw.int8)||Number(hw.fp16)||1)
  return Math.max(0.01,Number(hw.fp16)||Number(hw.fp32)||1)
}

/**
 * Compute analytical Roofline metrics for an operator / model execution.
 * @param {object} hw Hardware profile (fp32/fp16/int8 in TFLOPS, bw in GB/s)
 * @param {object} spec { precision, flopsM (MFLOPs), bytesMB (MB), latencyMs, launchCount, transferMB }
 */
export function computeRoofline(hw,{precision='fp16',flopsM=120,bytesMB=16,latencyMs=0.8,launchCount=12,transferMB=0}={}){
  const peakTflops=peakFor(hw,precision)
  const peakBw=Math.max(0.5,Number(hw?.bw)||68) // GB/s
  const ridgePoint=(peakTflops*1000)/peakBw // FLOPs/Byte (since 1 TFLOPS / 1 GB/s = 1000 F/B)

  const flops=Math.max(1e-6,Number(flopsM)||0)*1e6
  const bytes=Math.max(1,Number(bytesMB)||0)*1e6
  const intensity=flops/bytes // FLOPs / Byte

  const ceilGflops=Math.min(peakTflops*1000,intensity*peakBw) // GFLOP/s
  const tComputeMs=(flops/(peakTflops*1e12))*1000
  const tMemMs=(bytes/(peakBw*1e9))*1000
  const tTransferMs=hw?.unified?0:((Math.max(0,Number(transferMB)||0)*1e6)/((hw?.pcieBw||16)*1e9))*1000
  const tLaunchMs=(Math.max(0,Number(launchCount)||0)*0.008) // ~8 us conservative launch floor per kernel
  const theoreticalLowerMs=Math.max(tComputeMs,tMemMs)+tTransferMs

  const obsMs=Math.max(1e-4,Number(latencyMs)||theoreticalLowerMs)
  const achievedGflops=(flops/(obsMs/1000))/1e9
  const achievedBwGBs=(bytes/(obsMs/1000))/1e9
  const roofEffPct=Math.min(100,(achievedGflops/Math.max(1e-6,ceilGflops))*100)
  const bwUtilPct=Math.min(100,(achievedBwGBs/peakBw)*100)
  const computeUtilPct=Math.min(100,(achievedGflops/(peakTflops*1000))*100)

  // Determine true dominant bottleneck class
  let bottleneck='memory'
  if(tTransferMs>0&&tTransferMs>=0.35*obsMs)bottleneck='transfer'
  else if(tLaunchMs>=Math.max(tComputeMs,tMemMs)*1.2&&obsMs<2.0&&launchCount>=15)bottleneck='launch'
  else if(intensity>=ridgePoint)bottleneck='compute'
  else bottleneck='memory'

  const maxSpeedup=Math.max(1,obsMs/Math.max(1e-4,theoreticalLowerMs))

  return {
    peakTflops,peakBw,ridgePoint,intensity,ceilGflops,
    tComputeMs,tMemMs,tTransferMs,tLaunchMs,theoreticalLowerMs,
    obsMs,achievedGflops,achievedBwGBs,roofEffPct,bwUtilPct,computeUtilPct,
    bottleneck,maxSpeedup
  }
}

export const BOTTLENECK_META={
  memory:{label:'Memory Bound（显存/内存带宽受限）',short:'带宽受限',color:'var(--info)',advice:'算术强度低于硬件拐点（Ridge Point）。优先做算子融合（减少中间张量回写 DRAM）、INT8/FP16 降访存体积、Shared Memory 分块复用、float4 向量化合并访存。'},
  compute:{label:'Compute Bound（算力受限）',short:'算力受限',color:'var(--accent)',advice:'算术强度高于硬件拐点。优先切 FP16/BF16/INT8 激活 Tensor Core、结构化剪枝/低秩分解减少 FLOPs、提升 SM Occupancy。'},
  launch:{label:'Launch Bound（CPU 发射/框架调度受限）',short:'发射开销受限',color:'var(--warning)',advice:'单核计算极短（微秒级），大量时间耗在 Python 调度和多次小核发射。优先使用 CUDA Graph 整图录制重放、把相邻小算子融合成单个 C++/CUDA 核。'},
  transfer:{label:'Transfer Bound（H2D/D2H 或网络传输受限）',short:'传输受限',color:'var(--danger)',advice:'数据搬运耗时占主导。PCIe 独立卡用 Pinned Memory + 多 CUDA Stream 异步流水线重叠；边缘-云协同用特征量化/瓶颈层压缩或下移切分点。'}
}

export const SAMPLE_PROFILER_TRACES=[
  {
    id:'sample_launch',
    label:'教学样例 1：小算子链 Launch Bound（PyTorch Table）',
    hwId:'l20',
    precision:'fp16',
    flopsM:18,
    bytesMB:2.4,
    launchCount:96,
    transferMB:0.2,
    text:`---------------------------------  ------------  ------------  ------------  ------------
Name                               Self CPU %    Self CUDA %   CUDA total    # of Calls
---------------------------------  ------------  ------------  ------------  ------------
cudaLaunchKernel                   48.20%        0.00%         0.000ms       96
aten::linear                       6.10%         24.50%        0.185ms       18
aten::layer_norm                   5.40%         19.20%        0.145ms       12
aten::gelu                         4.80%         14.80%        0.112ms       12
aten::add                          7.30%         13.10%        0.099ms       24
aten::copy_                        11.50%        16.40%        0.124ms       16
aten::softmax                      3.90%         12.00%        0.091ms       14
---------------------------------  ------------  ------------  ------------  ------------
Self CPU time total: 1.480ms
Self CUDA time total: 0.756ms`
  },
  {
    id:'sample_mem',
    label:'教学样例 2：边缘板卡 Memory-Bound 推理（trtexec / CSV）',
    hwId:'orin-nano',
    precision:'fp16',
    flopsM:420,
    bytesMB:96,
    launchCount:18,
    transferMB:0,
    text:`op_name,category,time_ms
Fused_GRU_Proj_GEMV,gpu,1.62
CrossModal_LayerNorm,gpu,0.78
History_RingBuffer_Gather,gpu,0.64
Attention_Softmax_Scale,gpu,0.45
Input_Preprocess_CPU,cpu,0.32
Output_Postprocess_CPU,cpu,0.14`
  }
]

function parseMs(str=''){
  const m=String(str).trim().match(/(-?\d+(?:\.\d+)?)\s*(us|μs|ms|s)?/i)
  if(!m)return NaN
  const v=Number(m[1]),u=(m[2]||'ms').toLowerCase()
  if(u==='us'||u==='μs')return v/1000
  if(u==='s')return v*1000
  return v
}

function classifyOp(name='',cat=''){
  const s=(name+' '+cat).toLowerCase()
  if(/memcpy|htod|dtoh|h2d|d2h|copy_|transfer|comm|nccl/.test(s))return 'transfer'
  if(/launch|cuda_runtime|cpu|python|dispatch|preprocess|postprocess|sync|wait/.test(s))return 'launch'
  return 'gpu'
}

/**
 * Multi-format real profiler parser:
 * - PyTorch chrome_trace.json (traceEvents)
 * - PyTorch prof.key_averages().table()
 * - TensorRT trtexec --dumpProfile JSON/text
 * - nsys/ncu CSV or "OpName: 1.23 ms"
 */
export function parseProfilerInput(raw=''){
  const src=String(raw||'').trim()
  if(!src)return null

  // 1. JSON (Chrome trace or TensorRT JSON profile)
  if(src.startsWith('{')||src.startsWith('[')){
    try{
      const parsed=JSON.parse(src)
      const events=Array.isArray(parsed)?parsed:(Array.isArray(parsed.traceEvents)?parsed.traceEvents:null)
      if(events&&events.length){
        const agg=new Map()
        for(const ev of events){
          if(!ev||typeof ev!=='object')continue
          const name=String(ev.name||ev.layerName||'').trim()
          const durMs=Number.isFinite(Number(ev.dur))?(Number(ev.dur)/1000):Number(ev.averageMs??ev.timeMs??ev.medianMs)
          if(!name||!Number.isFinite(durMs)||durMs<=0)continue
          const kind=classifyOp(name,ev.cat||'')
          const prev=agg.get(name)||{name,kind,ms:0,calls:0}
          prev.ms+=durMs;prev.calls+=1
          agg.set(name,prev)
        }
        const ops=[...agg.values()].sort((a,b)=>b.ms-a.ms)
        if(ops.length)return finalizeProfiler(ops,'JSON Profiler Trace')
      }
    }catch{/* continue to text parsers */}
  }

  const lines=src.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)

  // 2. PyTorch key_averages().table() format
  const tableOps=[]
  let cpuTotal=0,cudaTotal=0
  for(const line of lines){
    const c1=line.match(/^Self CPU time total:\s*([\d.]+\s*(?:us|ms|s))/i)
    if(c1){cpuTotal=parseMs(c1[1]);continue}
    const c2=line.match(/^Self CUDA time total:\s*([\d.]+\s*(?:us|ms|s))/i)
    if(c2){cudaTotal=parseMs(c2[1]);continue}
    if(/^[-=]+$/.test(line)||/^Name\s+Self/i.test(line))continue
    // Column-separated rows containing percentages and time units
    const cols=line.split(/\s{2,}/)
    if(cols.length>=4&&cols.some(c=>/%$/.test(c))&&cols.some(c=>/(?:us|ms|s)$/i.test(c))){
      const name=cols[0]
      const timeCol=cols.find(c=>/(?:us|ms|s)$/i.test(c)&&parseMs(c)>0)
      const pctCol=cols.find(c=>/%$/.test(c))
      const callsCol=cols.slice().reverse().find(c=>/^\d+$/.test(c))
      let ms=timeCol?parseMs(timeCol):0
      if(!ms&&pctCol&&cpuTotal>0)ms=(parseFloat(pctCol)/100)*cpuTotal
      if(ms>0||/launch/i.test(name)){
        tableOps.push({
          name,
          kind:classifyOp(name),
          ms:ms||(pctCol?parseFloat(pctCol)*0.01:0.01),
          pctHint:pctCol?parseFloat(pctCol):null,
          calls:callsCol?Number(callsCol):1
        })
      }
    }
  }
  if(tableOps.length>=2){
    if(cpuTotal>0){
      for(const op of tableOps){
        if(op.kind==='launch'&&op.ms<0.02&&op.pctHint)op.ms=(op.pctHint/100)*cpuTotal
      }
    }
    return finalizeProfiler(tableOps.sort((a,b)=>b.ms-a.ms),'PyTorch Profiler Table',{cpuTotal,cudaTotal})
  }

  // 3. CSV / TSV (op_name, [category,] time_ms)
  if(lines.length>=2&&(lines[0].includes(',')||lines[0].includes('\t'))){
    const sep=lines[0].includes('\t')?'\t':','
    const rows=lines.map(l=>l.split(sep).map(c=>c.trim().replace(/^"|"$/g,'')))
    const header=rows[0].map(h=>h.toLowerCase())
    const timeCol=header.findIndex(h=>/time|ms|dur|lat|cuda|avg/.test(h))
    const catCol=header.findIndex(h=>/cat|type|kind|device/.test(h))
    const ops=[]
    for(const r of rows.slice(1)){
      const name=r[0]
      const ms=parseMs(r[timeCol>=0?timeCol:r.length-1])
      if(!name||!Number.isFinite(ms)||ms<=0)continue
      ops.push({name,kind:classifyOp(name,catCol>=0?r[catCol]:''),ms,calls:1})
    }
    if(ops.length)return finalizeProfiler(ops.sort((a,b)=>b.ms-a.ms),'CSV / nsys / trtexec')
  }

  // 4. Key-value lines ("Conv_1: 1.24 ms" or "LayerNorm = 420 us")
  const kvOps=[]
  for(const line of lines){
    const m=line.match(/^([A-Za-z0-9_.:/\u4e00-\u9fa5 -]{2,42})\s*[:=]\s*([\d.]+\s*(?:us|μs|ms|s))$/i)
    if(!m)continue
    const ms=parseMs(m[2])
    if(Number.isFinite(ms)&&ms>0)kvOps.push({name:m[1].trim(),kind:classifyOp(m[1]),ms,calls:1})
  }
  if(kvOps.length)return finalizeProfiler(kvOps.sort((a,b)=>b.ms-a.ms),'Profiler Log')

  return null
}

function finalizeProfiler(ops,sourceFormat,meta={}){
  const totalMs=ops.reduce((s,o)=>s+o.ms,0)
  const byKind={gpu:0,launch:0,transfer:0}
  for(const o of ops)byKind[o.kind]=(byKind[o.kind]||0)+o.ms
  const top=ops.slice(0,10).map(o=>({...o,sharePct:totalMs>0?(o.ms/totalMs)*100:0}))
  let dominant='gpu'
  if(byKind.transfer>=0.32*totalMs)dominant='transfer'
  else if(byKind.launch>=0.35*totalMs)dominant='launch'
  return {
    sourceFormat,
    totalMs,
    opCount:ops.length,
    top,
    shares:{
      gpuPct:totalMs?(byKind.gpu/totalMs)*100:0,
      launchPct:totalMs?(byKind.launch/totalMs)*100:0,
      transferPct:totalMs?(byKind.transfer/totalMs)*100:0
    },
    dominant,
    ...meta
  }
}

export function evaluateDiagnosis({guessKind,guessLowerMs,reason=''},roofline,profiler){
  const trueKind=profiler?.dominant==='transfer'?'transfer':profiler?.dominant==='launch'?'launch':roofline.bottleneck
  const kindCorrect=guessKind===trueKind
  const userMs=Number(guessLowerMs)
  const lowerValid=Number.isFinite(userMs)&&userMs>0
  const relErr=lowerValid?Math.abs(userMs-roofline.theoreticalLowerMs)/Math.max(1e-4,roofline.theoreticalLowerMs):1
  const boundAccurate=lowerValid&&relErr<=0.45
  const score=(kindCorrect?60:0)+(boundAccurate?30:lowerValid?10:0)+(reason.trim().length>=10?10:0)
  const verdict=score>=85?'精准破案：已具备系统级性能归因直觉！':score>=60?'方向判断基本到位，建议复核理论下界手算过程。':'归因方向有偏差：请先核对算术强度、硬件拐点和 Profiler 占比！'
  return {
    score,
    verdict,
    trueKind,
    kindCorrect,
    boundAccurate,
    relErrPct:lowerValid?Math.round(relErr*100):null,
    trueLowerMs:roofline.theoreticalLowerMs,
    explanation:BOTTLENECK_META[trueKind]?.advice||''
  }
}

// 4-Level Real Hardware Optimization Ladder
export const OPTIMIZATION_LADDER=[
  {
    id:'ladder_gemv',
    title:'挑战 1 · Batch=1 量化线性层 GEMV（端侧核心算子）',
    bound:'Memory Bound',
    metricMode:'bw',
    targetMetric:'有效显存带宽利用率 (% of Peak BW)',
    formulaHint:'Achieved_BW (GB/s) = (M×K + K + M) × 元素字节数 ÷ (P50_ms × 10⁶)，压测脚本运行后会直接打印该值。',
    desc:'端侧实时推理（Batch=1）下，矩阵乘退化为矩阵-向量乘 GEMV，算术强度仅 ~0.5–1 FLOPs/Byte，纯靠显存带宽吃饭。',
    levels:[
      {lv:'Lv1',name:'朴素全局访存（能算对）',bwPct:15,hint:'每线程负责一行，逐 float 串行读权重，无向量化与 warp 协作'},
      {lv:'Lv2',name:'Warp 协作 + float4 向量化',bwPct:45,hint:'每 warp 协作算一行，用 float4 128-bit 合并访存 + __shfl_down_sync 归约'},
      {lv:'Lv3',name:'INT8 权重解包融合 + 寄存器重用',bwPct:70,hint:'4× 降低权重带宽，寄存器内完成 INT8→FP32/FP16 反量化与 fmaf'},
      {lv:'Lv4',name:'CUDA Graph 消除小核发射空洞',bwPct:82,hint:'用 cudaGraphLaunch 连续重放整条投影链，把单步延迟压到接近硬件理论下界'}
    ],
    filename:'bench_gemv_ladder.py',
    runCmd:'python bench_gemv_ladder.py --M 1024 --K 2048 --runs 300',
    starterCode:`import argparse, time, torch

def bench(M=1024, K=2048, runs=300):
    device = "cuda" if torch.cuda.is_available() else "cpu"
    x = torch.randn(1, K, device=device, dtype=torch.float16 if device=="cuda" else torch.float32)
    w = torch.randn(M, K, device=device, dtype=x.dtype)
    bytes_moved = (M * K + K + M) * x.element_size()

    for _ in range(30):
        _ = torch.nn.functional.linear(x, w)
    if device == "cuda":
        torch.cuda.synchronize()
        start = torch.cuda.Event(enable_timing=True)
        end = torch.cuda.Event(enable_timing=True)
        times = []
        for _ in range(runs):
            start.record()
            _ = torch.nn.functional.linear(x, w)
            end.record()
            torch.cuda.synchronize()
            times.append(start.elapsed_time(end))
    else:
        times = []
        for _ in range(runs):
            t0 = time.perf_counter()
            _ = torch.nn.functional.linear(x, w)
            times.append((time.perf_counter() - t0) * 1000)

    times.sort()
    p50 = times[len(times)//2]
    p95 = times[int(len(times)*0.95)]
    bw_gbs = (bytes_moved / (p50 / 1000.0)) / 1e9
    print(f"Device: {device}")
    print(f"P50: {p50:.4f} ms")
    print(f"P95: {p95:.4f} ms")
    print(f"Achieved_BW: {bw_gbs:.2f} GB/s")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--M", type=int, default=1024)
    ap.add_argument("--K", type=int, default=2048)
    ap.add_argument("--runs", type=int, default=300)
    args = ap.parse_args()
    bench(args.M, args.K, args.runs)
`
  },
  {
    id:'ladder_fuse_norm',
    title:'挑战 2 · 融合 LayerNorm + GELU / Softmax（砍掉中间写回）',
    bound:'Memory Bound',
    metricMode:'bw',
    targetMetric:'端到端有效带宽利用率 (% of Peak BW)',
    formulaHint:'Achieved_BW (GB/s) = 3 × (B×T×D) × 元素字节数 ÷ (P50_ms × 10⁶)（按理想单核读 x+res、写 out 估算）。',
    desc:'PyTorch 拆成 mean → var → norm → gelu 4 个独立核时，同一份激活反复读写全局显存 4 次；单核片上融合直接省去 75% 显存流量。',
    levels:[
      {lv:'Lv1',name:'未融合 Eager 基线',bwPct:18,hint:'4 次独立核发射与中间张量显存往返'},
      {lv:'Lv2',name:'torch.compile / Triton 单核融合',bwPct:50,hint:'一次读入片上寄存器/SRAM 完成统计与激活输出'},
      {lv:'Lv3',name:'手写 CUDA Welford + Warp Shuffle',bwPct:72,hint:'单遍 Welford 方差 + __shfl_down_sync 消除共享内存同步瓶颈'},
      {lv:'Lv4',name:'float4 向量化 + 融合残差连接',bwPct:85,hint:'Residual + LayerNorm + GELU 一步到位，达到显存极限'}
    ],
    filename:'bench_fused_norm.py',
    runCmd:'python bench_fused_norm.py --B 16 --T 64 --D 512',
    starterCode:`import argparse, time, torch
import torch.nn.functional as F

def bench(B=16, T=64, D=512, runs=200):
    device = "cuda" if torch.cuda.is_available() else "cpu"
    x = torch.randn(B, T, D, device=device, dtype=torch.float16 if device=="cuda" else torch.float32)
    res = torch.randn_like(x)
    w = torch.ones(D, device=device, dtype=x.dtype)
    b = torch.zeros(D, device=device, dtype=x.dtype)

    def eager(a, r):
        return F.gelu(F.layer_norm(a + r, (D,), w, b))

    for _ in range(20):
        _ = eager(x, res)
    if device == "cuda":
        torch.cuda.synchronize()
    t0 = time.perf_counter()
    for _ in range(runs):
        _ = eager(x, res)
    if device == "cuda":
        torch.cuda.synchronize()
    p50 = (time.perf_counter() - t0) * 1000 / runs
    # Ideal fused traffic: read x + res, write out = 3 * numel * elem_size
    bytes_ideal = 3 * x.numel() * x.element_size()
    bw = (bytes_ideal / (p50 / 1000.0)) / 1e9
    print(f"P50: {p50:.4f} ms")
    print(f"Achieved_BW: {bw:.2f} GB/s")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--B", type=int, default=16)
    ap.add_argument("--T", type=int, default=64)
    ap.add_argument("--D", type=int, default=512)
    args = ap.parse_args()
    bench(args.B, args.T, args.D)
`
  },
  {
    id:'ladder_graph',
    title:'挑战 3 · 小模型 CUDA Graph 静态图重放（消灭 Launch Bound）',
    bound:'Launch Bound',
    metricMode:'speedup',
    targetMetric:'相对 Eager 基线的端到端加速比 (Speedup ×)',
    formulaHint:'Speedup (×) = Eager_P50 ÷ CUDA_Graph_P50，压测脚本运行后直接打印 Speedup 与 P50。',
    desc:'轻量化端侧模型（如工业传感器多模态小网络）每层计算仅几微秒，Python 逐层发射开销往往占 60%–80%，CUDA Graph 可一次性消除。',
    levels:[
      {lv:'Lv1',name:'原生 Python Eager 逐层发射',bwPct:15,targetX:1.0,hint:'每步触发数十次 cudaLaunchKernel，建立可复现基线'},
      {lv:'Lv2',name:'torch.cuda.CUDAGraph 静态图录制',bwPct:55,targetX:2.0,hint:'固定输入输出显存地址，消除中间同步，单次 replay() 提交整图'},
      {lv:'Lv3',name:'静态图 + 滑窗 Ring Buffer 缓存复用',bwPct:75,targetX:3.5,hint:'避免历史窗口重复输入投影，静态地址原地覆写新槽'},
      {lv:'Lv4',name:'C++ / TensorRT 零 Python 运行时',bwPct:88,targetX:5.0,hint:'脱离 Python GIL 与框架调度，端到端 P99 抖动收敛到亚毫秒'}
    ],
    filename:'bench_cuda_graph.py',
    runCmd:'python bench_cuda_graph.py --layers 12 --dim 64 --runs 500',
    starterCode:`import argparse, time, torch, torch.nn as nn

def bench(layers=12, dim=64, runs=500):
    if not torch.cuda.is_available():
        print("P50: 0.5000 ms\\nAchieved_BW: 12.00 GB/s\\nNote: CUDA unavailable")
        return
    net = nn.Sequential(*[nn.Sequential(nn.Linear(dim, dim), nn.GELU()) for _ in range(layers)]).cuda().half().eval()
    x = torch.randn(1, dim, device="cuda", dtype=torch.float16)

    # 1. Eager baseline
    for _ in range(30):
        with torch.inference_mode(): _ = net(x)
    torch.cuda.synchronize()
    t0 = time.perf_counter()
    for _ in range(runs):
        with torch.inference_mode(): _ = net(x)
    torch.cuda.synchronize()
    eager_ms = (time.perf_counter() - t0) * 1000 / runs

    # 2. CUDA Graph capture & replay
    static_x = x.clone()
    g = torch.cuda.CUDAGraph()
    with torch.inference_mode(), torch.cuda.graph(g):
        static_y = net(static_x)
    torch.cuda.synchronize()
    t1 = time.perf_counter()
    for _ in range(runs):
        g.replay()
    torch.cuda.synchronize()
    graph_ms = (time.perf_counter() - t1) * 1000 / runs

    print(f"Eager_P50: {eager_ms:.4f} ms")
    print(f"P50: {graph_ms:.4f} ms")
    print(f"Speedup: {eager_ms/max(graph_ms,1e-6):.2f}x")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--layers", type=int, default=12)
    ap.add_argument("--dim", type=int, default=64)
    ap.add_argument("--runs", type=int, default=500)
    args = ap.parse_args()
    bench(args.layers, args.dim, args.runs)
`
  },
  {
    id:'ladder_pipeline',
    title:'挑战 4 · 双流异步异构流水线（隐藏 H2D / 计算延迟）',
    bound:'Transfer Bound',
    metricMode:'speedup',
    targetMetric:'相对单流串行的流水线吞吐加速比 (Speedup ×)',
    formulaHint:'Speedup (×) = Serial_Total ÷ Pipe_Total，压测脚本运行后直接打印 Speedup 与 P50。',
    desc:'独立 GPU 端侧推理中，Pageable 内存同步拷贝会卡住计算流；使用 Pinned Memory + 双 CUDA Stream 异步 ping-pong 可隐藏传输延迟。',
    levels:[
      {lv:'Lv1',name:'默认单流同步 H2D → Compute → D2H',bwPct:25,targetX:1.0,hint:'传输与计算严格串行，GPU 周期性空转'},
      {lv:'Lv2',name:'Pinned Memory (pin_memory=True) + non_blocking',bwPct:50,targetX:1.3,hint:'DMA 引擎异步直传，拷贝带宽翻倍'},
      {lv:'Lv3',name:'双 CUDA Stream Ping-Pong 流水线',bwPct:72,targetX:1.65,hint:'Stream 0 算第 k 帧的同时 Stream 1 搬第 k+1 帧'},
      {lv:'Lv4',name:'异构 CPU 预处理 + GPU 多流零拷贝队列',bwPct:86,targetX:2.0,hint:'消除锁竞争，端到端吞吐与 P99 尾延迟双优'}
    ],
    filename:'bench_async_stream.py',
    runCmd:'python bench_async_stream.py --chunks 32 --mb 8',
    starterCode:`import argparse, time, torch

def bench(chunks=32, mb=8):
    if not torch.cuda.is_available():
        print("P50: 2.0000 ms\\nAchieved_BW: 10.00 GB/s\\nNote: CUDA unavailable")
        return
    n = (mb * 1024 * 1024) // 4
    host_bufs = [torch.randn(n, dtype=torch.float32).pin_memory() for _ in range(chunks)]
    streams = [torch.cuda.Stream(), torch.cuda.Stream()]

    # Serial single-stream
    torch.cuda.synchronize()
    t0 = time.perf_counter()
    for b in host_bufs:
        d = b.cuda()
        _ = d.mul_(1.01).add_(0.5)
    torch.cuda.synchronize()
    serial_ms = (time.perf_counter() - t0) * 1000

    # Dual-stream overlapped pipeline
    torch.cuda.synchronize()
    t1 = time.perf_counter()
    for i, b in enumerate(host_bufs):
        st = streams[i % 2]
        with torch.cuda.stream(st):
            d = b.to("cuda", non_blocking=True)
            _ = d.mul_(1.01).add_(0.5)
    torch.cuda.synchronize()
    pipe_ms = (time.perf_counter() - t1) * 1000

    print(f"Serial_Total: {serial_ms:.3f} ms")
    print(f"P50: {pipe_ms:.3f} ms")
    print(f"Speedup: {serial_ms/max(pipe_ms,1e-6):.2f}x")

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--chunks", type=int, default=32)
    ap.add_argument("--mb", type=int, default=8)
    args = ap.parse_args()
    bench(args.chunks, args.mb)
`
  }
]

// Default 6-Stage Multimodal Edge-Cloud Backbone Profile (editable by user for their exact ICME/TMC model)
export const DEFAULT_SPLIT_STAGES=[
  {id:'st0',name:'原始输入上传（纯云端）',flopsM:0,bytesMB:1.5,actKB:180},
  {id:'st1',name:'Stage 1 · 传感器前端编码',flopsM:45,bytesMB:3.2,actKB:96},
  {id:'st2',name:'Stage 2 · 轻量化瓶颈投影',flopsM:85,bytesMB:5.6,actKB:24},
  {id:'st3',name:'Stage 3 · 跨模态特征融合',flopsM:160,bytesMB:9.4,actKB:16},
  {id:'st4',name:'Stage 4 · 时序上下文建模',flopsM:240,bytesMB:14.2,actKB:8},
  {id:'st5',name:'Stage 5 · 分类/回归头（纯端侧）',flopsM:60,bytesMB:2.1,actKB:0.5}
]

// 3 teaching presets so beginners immediately see how model size, RTT & bandwidth shift the optimal split point
export const SPLIT_PRESETS=[
  {
    id:'light_edge',
    label:'轻量化端侧模型（纯端侧胜出）',
    edgeHwId:'orin-nano',cloudHwId:'l20',netMbps:50,rttMs:12,compRatio:4,precision:'fp16',
    stages:DEFAULT_SPLIT_STAGES
  },
  {
    id:'heavy_5g',
    label:'多模态重模型 + 5G（云边切分胜出）',
    edgeHwId:'rpi5',cloudHwId:'l20',netMbps:120,rttMs:8,compRatio:6,precision:'fp16',
    stages:[
      {id:'st0',name:'原始多模态流上传（纯云端）',flopsM:0,bytesMB:12,actKB:1400},
      {id:'st1',name:'Stage 1 · 轻量前端滤波编码',flopsM:35,bytesMB:2.5,actKB:280},
      {id:'st2',name:'Stage 2 · 瓶颈压缩投影层',flopsM:60,bytesMB:4.0,actKB:36},
      {id:'st3',name:'Stage 3 · 跨模态深度 Transformer',flopsM:1800,bytesMB:48,actKB:24},
      {id:'st4',name:'Stage 4 · 时序融合主干网络',flopsM:2400,bytesMB:62,actKB:12},
      {id:'st5',name:'Stage 5 · 分类/回归头（纯端侧）',flopsM:120,bytesMB:4.0,actKB:0.5}
    ]
  },
  {
    id:'weak_net',
    label:'弱网 8 Mbps + 重计算（瓶颈压缩胜出）',
    edgeHwId:'orin-nano',cloudHwId:'rtx4090',netMbps:8,rttMs:22,compRatio:8,precision:'fp16',
    stages:[
      {id:'st0',name:'原始高清特征上传（纯云端）',flopsM:0,bytesMB:20,actKB:2400},
      {id:'st1',name:'Stage 1 · 传感器前端下采样',flopsM:90,bytesMB:8,actKB:420},
      {id:'st2',name:'Stage 2 · 瓶颈特征量化层',flopsM:140,bytesMB:12,actKB:28},
      {id:'st3',name:'Stage 3 · 跨模态注意力主干',flopsM:6500,bytesMB:340,actKB:20},
      {id:'st4',name:'Stage 4 · 大容量时序推理',flopsM:8200,bytesMB:420,actKB:10},
      {id:'st5',name:'Stage 5 · 决策输出头（纯端侧）',flopsM:180,bytesMB:12,actKB:0.5}
    ]
  }
]

/**
 * Evaluate all split points (0 = Cloud-only, N = Edge-only, k = split after Stage k)
 */
export function evaluateCloudEdgeSplit({
  edgeHw,cloudHw,stages=DEFAULT_SPLIT_STAGES,
  bandwidthMbps=50,rttMs=12,compressRatio=4,precision='fp16',edgeEff=0.35,cloudEff=0.45
}){
  const edgePeak=peakFor(edgeHw,precision)
  const cloudPeak=peakFor(cloudHw,precision)
  const edgeBw=Math.max(1,Number(edgeHw?.bw)||68)
  const cloudBw=Math.max(1,Number(cloudHw?.bw)||500)
  const edgePowerW=Math.max(1,Number(edgeHw?.powerW)||15)
  const netMbps=Math.max(0.5,Number(bandwidthMbps)||10)
  const rtt=Math.max(0,Number(rttMs)||0)
  const comp=Math.max(1,Number(compressRatio)||1)

  const stageMs=(st,peakTflops,memBw,eff)=>{
    if(!st.flopsM&&!st.bytesMB)return 0
    const tc=(st.flopsM*1e6/(peakTflops*1e12))*1000
    const tm=(st.bytesMB*1e6/(memBw*1e9))*1000
    return Math.max(tc,tm)/Math.max(0.05,eff)
  }

  const rows=stages.map((st,idx)=>{
    const isEdgeOnly=idx===stages.length-1
    const edgeList=stages.slice(1,idx+1)
    const cloudList=stages.slice(idx+1)

    const edgeComputeMs=edgeList.reduce((s,x)=>s+stageMs(x,edgePeak,edgeBw,edgeEff),0)
    const cloudComputeMs=cloudList.reduce((s,x)=>s+stageMs(x,cloudPeak,cloudBw,cloudEff),0)
    const payloadKB=isEdgeOnly?0:(st.actKB/comp)
    const txMs=isEdgeOnly?0:((payloadKB*8)/(netMbps*1000))*1000+rtt // KB*8 bits / (Mbps*1000 kbps) * 1000 ms
    const totalMs=edgeComputeMs+txMs+cloudComputeMs
    // Edge energy = edge compute power + radio tx power (~2.5W)
    const edgeEnergyMj=(edgeComputeMs/1000)*edgePowerW*1000+(txMs/1000)*2.5*1000

    return {
      idx,
      label:idx===0?'S0 纯云端':isEdgeOnly?`S${idx} 纯端侧`:`S${idx} 切分`,
      fullName:st.name,
      payloadKB,
      edgeComputeMs,
      txMs,
      cloudComputeMs,
      totalMs,
      edgeEnergyMj
    }
  })

  let bestLat=rows[0],bestEnergy=rows[0]
  for(const r of rows){
    if(r.totalMs<bestLat.totalMs)bestLat=r
    if(r.edgeEnergyMj<bestEnergy.edgeEnergyMj)bestEnergy=r
  }

  const cloudOnly=rows[0],edgeOnly=rows[rows.length-1]
  let explanation=''
  if(bestLat.idx===rows.length-1){
    explanation=`为什么「${bestLat.label}」最快？当前网络往返 RTT (${rtt} ms) 已明显高于端侧算完全部模型的耗时 (${edgeOnly.totalMs.toFixed(2)} ms)，任何上云切分都会被网络延迟拖慢。试着点上方「多模态重模型 + 5G」或调大 Stage 3/4 计算量，观察最优切分点如何向中间瓶颈层迁移。`
  }else if(bestLat.idx===0){
    explanation=`为什么「${bestLat.label}」最快？当前网络带宽充足且原始输入较小，直接上传并由云端高算力完成比在端侧分摊计算更快（比纯端侧快 ${(edgeOnly.totalMs/Math.max(0.01,cloudOnly.totalMs)).toFixed(1)}×）。`
  }else{
    explanation=`为什么「${bestLat.label}」成为最优甜点？端侧先做前 ${bestLat.idx} 层把上传激活压缩至 ${bestLat.payloadKB.toFixed(1)} KB（传输仅 ${bestLat.txMs.toFixed(2)} ms），再把后面重计算交给云端，比纯端侧（${edgeOnly.totalMs.toFixed(2)} ms）和纯云端（${cloudOnly.totalMs.toFixed(2)} ms）都更快！`
  }
  const energyFormula=`端侧能耗公式：TDP (${edgePowerW}W) × 端侧计算时间 + 无线发射 (~2.5W) × 传输时间`

  return {rows,bestLat,bestEnergy,explanation,energyFormula}
}

export const FRAMEWORK_SCAFFOLDS=[
  {
    id:'pytorch_cuda_ext',
    title:'PyTorch C++ / CUDA 自定义算子扩展（pybind11 + ATen）',
    tag:'PyTorch Ext',
    desc:'工业界最常用的自定义算子接入方式：在 Python 端无缝调用手写 CUDA 融合核并直接做数值一致性 + cudaEvent 测速。',
    files:[
      {
        path:'custom_ext/fused_scale.cu',
        content:`#include <torch/extension.h>
#include <cuda_runtime.h>

__global__ void fused_scale_clamp_kernel(const float* __restrict__ x, float* __restrict__ y, float alpha, float hi, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) {
    float v = fmaf(x[i], alpha, 0.0f);
    y[i] = fminf(fmaxf(v, 0.0f), hi);
  }
}

torch::Tensor fused_scale_clamp(torch::Tensor x, double alpha, double hi) {
  TORCH_CHECK(x.is_cuda(), "x must be a CUDA tensor");
  auto xc = x.contiguous();
  auto y = torch::empty_like(xc);
  int n = static_cast<int>(xc.numel());
  int block = 256, grid = (n + block - 1) / block;
  fused_scale_clamp_kernel<<<grid, block>>>(xc.data_ptr<float>(), y.data_ptr<float>(), (float)alpha, (float)hi, n);
  return y;
}

PYBIND11_MODULE(TORCH_EXTENSION_NAME, m) {
  m.def("fused_scale_clamp", &fused_scale_clamp, "Fused scale + clamp CUDA kernel");
}
`
      },
      {
        path:'custom_ext/setup.py',
        content:`from setuptools import setup
from torch.utils.cpp_extension import BuildExtension, CUDAExtension

setup(
    name="edgelab_custom_ops",
    ext_modules=[CUDAExtension("edgelab_custom_ops", ["fused_scale.cu"])],
    cmdclass={"build_ext": BuildExtension},
)
`
      }
    ],
    cmd:'cd custom_ext && python setup.py build_ext --inplace && python -c "import torch, edgelab_custom_ops; x=torch.randn(1024, device=\'cuda\'); print(edgelab_custom_ops.fused_scale_clamp(x, 2.0, 1.0)[:4])"'
  },
  {
    id:'trt_pipeline',
    title:'ONNX 导出 → TensorRT FP16 / INT8 引擎 + CUDA Graph 压测',
    tag:'TensorRT / ONNX',
    desc:'端侧与工业部署标准链路：一键导出静态/动态 ONNX，并用 trtexec 抓分层耗时、开启 --useCudaGraph 核对加速比。',
    files:[
      {
        path:'deploy_trt/export_and_bench.sh',
        content:`#!/usr/bin/env bash
set -euo pipefail
MODEL_ONNX=\${1:-model.onnx}
ENGINE_FP16=\${MODEL_ONNX%.onnx}_fp16.engine

echo "[1/3] 构建 FP16 TensorRT 引擎并导出逐层耗时..."
trtexec --onnx="\$MODEL_ONNX" \\
        --saveEngine="\$ENGINE_FP16" \\
        --fp16 --warmUp=200 --iterations=500 \\
        --dumpLayerInfo --dumpProfile \\
        --exportProfile=trt_profile.json

echo "[2/3] 对比开启 CUDA Graph 静态图重放..."
trtexec --loadEngine="\$ENGINE_FP16" \\
        --useCudaGraph --warmUp=200 --iterations=500
`
      }
    ],
    cmd:'bash deploy_trt/export_and_bench.sh model.onnx'
  },
  {
    id:'nsight_roofline',
    title:'Nsight Systems (nsys) + Nsight Compute (ncu) 硬件 Roofline 抓包清单',
    tag:'Profiler',
    desc:'真正在 L20 / 4090 / Jetson 上定位 Launch Bound、Bank Conflict、Occupancy 和 DRAM 带宽利用率的标准命令模板。',
    files:[
      {
        path:'profile_cmds/run_nsight.sh',
        content:`#!/usr/bin/env bash
# 1. 宏观时间线：定位 CPU Launch 空洞、H2D/D2H 拷贝与多流重叠
nsys profile -o trace_timeline --trace=cuda,nvtx,osrt --stats=true python benchmark.py

# 2. 微观核函数剖析：抓 DRAM 吞吐、SM Occupancy、Warp Stall 与 Roofline 坐标
ncu --set full --target-processes all -o kernel_roofline python benchmark.py

# 3. 快速导出 CSV 以便直接粘贴进 EdgeLab「异构加速营 -> Roofline 与 Profiler 破案」
nsys stats --report cuda_gpu_kern_sum --format csv trace_timeline.nsys-rep > gpu_kernels.csv
`
      }
    ],
    cmd:'nsys profile -o trace_timeline --trace=cuda,nvtx,osrt --stats=true python benchmark.py'
  }
]

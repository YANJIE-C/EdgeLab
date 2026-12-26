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

    import numpy as np
    p50, p95 = np.percentile(times, [50, 95])
    if p50 <= 0:
        raise RuntimeError("Timer resolution is insufficient. Increase the workload.")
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
      {lv:'Lv4',name:'float4 向量化 + 融合残差连接',bwPct:85,hint:'合并残差、归一化和激活，测试向量化前后的时延与访存量'}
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
    import numpy as np
    times = []
    for _ in range(runs):
        t0 = time.perf_counter()
        _ = eager(x, res)
        if device == "cuda":
            torch.cuda.synchronize()
        times.append((time.perf_counter() - t0) * 1000)
    p50, p95 = np.percentile(times, [50, 95])
    if p50 <= 0:
        raise RuntimeError("Timer resolution is insufficient. Increase the workload.")
    print(f"Device: {device} | synchronized wall time")
    print(f"P95: {p95:.4f} ms")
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
      {lv:'Lv2',name:'torch.cuda.CUDAGraph 静态图录制',bwPct:55,targetX:2.0,hint:'固定输入输出地址，单次 replay() 提交整图。数据依赖和必要的同步仍存在'},
      {lv:'Lv3',name:'静态图 + 滑窗 Ring Buffer 缓存复用',bwPct:75,targetX:3.5,hint:'避免历史窗口重复输入投影，静态地址原地覆写新槽'},
      {lv:'Lv4',name:'C++ / TensorRT 零 Python 运行时',bwPct:88,targetX:5.0,hint:'测量移除部分框架调度前后的尾延迟，保持输入和计时范围一致'}
    ],
    filename:'bench_cuda_graph.py',
    runCmd:'python bench_cuda_graph.py --layers 12 --dim 64 --runs 500',
    starterCode:`import argparse, time, torch, torch.nn as nn

def bench(layers=12, dim=64, runs=500):
    if not torch.cuda.is_available():
        print("Skipped: CUDA unavailable. No GPU result.")
        return
    net = nn.Sequential(*[nn.Sequential(nn.Linear(dim, dim), nn.GELU()) for _ in range(layers)]).cuda().half().eval()
    x = torch.randn(1, dim, device="cuda", dtype=torch.float16)

    import numpy as np

    def sample(fn):
        times = []
        for _ in range(runs):
            t0 = time.perf_counter()
            fn()
            torch.cuda.synchronize()
            times.append((time.perf_counter() - t0) * 1000)
        return np.percentile(times, [50, 95])

    # Static input. Warm up on a side stream before capture.
    g = torch.cuda.CUDAGraph()
    side = torch.cuda.Stream()
    side.wait_stream(torch.cuda.current_stream())
    with torch.inference_mode():
        with torch.cuda.stream(side):
            for _ in range(30):
                _ = net(x)
        torch.cuda.current_stream().wait_stream(side)
        with torch.cuda.graph(g, stream=side):
            graph_out = net(x)
        g.replay()
        torch.testing.assert_close(graph_out, net(x))
        torch.cuda.synchronize()
        eager_ms, eager_tail = sample(lambda: net(x))
        graph_ms, graph_tail = sample(g.replay)

    print("Device: cuda | synchronous wall time, fixed input")
    print(f"Eager_P50: {eager_ms:.4f} ms | Eager_P95: {eager_tail:.4f} ms")
    print(f"P50: {graph_ms:.4f} ms | P95: {graph_tail:.4f} ms")
    print(f"Speedup: {eager_ms/graph_ms:.2f}x")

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
    formulaHint:'Speedup (×) = 串行整批 P50 ÷ 双流整批 P50。每个样本覆盖所有分块的 H2D 与计算，不含回传。',
    desc:'使用相同的页锁定输入和异步拷贝，将单流与双流的整批耗时作对照。传输与计算能否重叠要看硬件、数据量和调度。',
    levels:[
      {lv:'Lv1',name:'单流依次 H2D → 计算',bwPct:25,targetX:1.0,hint:'每个分块依次提交到同一条流，测量整批基线'},
      {lv:'Lv2',name:'Pinned Memory (pin_memory=True) + non_blocking',bwPct:50,targetX:1.3,hint:'用时间线确认拷贝是否真的与计算重叠'},
      {lv:'Lv3',name:'双 CUDA Stream Ping-Pong 流水线',bwPct:72,targetX:1.65,hint:'Stream 0 算第 k 帧的同时 Stream 1 搬第 k+1 帧'},
      {lv:'Lv4',name:'异构 CPU 预处理 + GPU 多流零拷贝队列',bwPct:86,targetX:2.0,hint:'消除锁竞争，端到端吞吐与 P99 尾延迟双优'}
    ],
    filename:'bench_async_stream.py',
    runCmd:'python bench_async_stream.py --chunks 32 --mb 8',
    starterCode:`import argparse, time, torch

def bench(chunks=32, mb=8):
    if not torch.cuda.is_available():
        print("Skipped: CUDA unavailable. No GPU result.")
        return
    n = (mb * 1024 * 1024) // 4
    host_bufs = [torch.randn(n, dtype=torch.float32).pin_memory() for _ in range(chunks)]
    streams = [torch.cuda.Stream(), torch.cuda.Stream()]

    import numpy as np

    # One entire pass is a sample. Both versions use the same pinned data.
    def measure(active):
        torch.cuda.synchronize()
        t0 = time.perf_counter()
        for i, b in enumerate(host_bufs):
            with torch.cuda.stream(streams[i % active]):
                d = b.to("cuda", non_blocking=True)
                d.mul_(1.01).add_(0.5)
        torch.cuda.synchronize()
        return (time.perf_counter() - t0) * 1000

    for _ in range(3):
        measure(1)
        measure(2)
    serial, pipe = [], []
    for step in range(30):
        for active in ((1, 2) if step % 2 else (2, 1)):
            (serial if active == 1 else pipe).append(measure(active))
    serial_ms = np.median(serial)
    pipe_ms, p95 = np.percentile(pipe, [50, 95])
    print(f"All {chunks} chunks | H2D + compute | no D2H")
    print(f"Serial_P50: {serial_ms:.3f} ms")
    print(f"P50: {pipe_ms:.3f} ms | P95: {p95:.3f} ms")
    print(f"Speedup: {serial_ms/pipe_ms:.2f}x")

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
    level:'进阶 · 算子接入',
    desc:'把缩放与限幅合并成一次 CUDA 调用。用 pybind11 和 ATen 接到 Python，检查有限 FP32 输入上的输出误差，再用 CUDA 事件逐次计时。',
    tree:['custom_ext/','├── fused_scale.cu      # CUDA 核 + ATen 张量校验 + pybind11 导出','├── setup.py            # CUDAExtension 构建脚本（使用当前环境架构与 -O3）','└── test_and_bench.py   # 检查误差、报告延迟分位数和有效带宽'],
    whyLines:[
      {code:'TORCH_CHECK(x.is_cuda(), ...)',why:'先确认设备，再单独检查 FP32 数据类型，防止 CUDA 核读取不符合约定的地址或元素。'},
      {code:'auto xc = x.contiguous();',why:'维度置换可能产生非连续视图。这个核按连续下标读取数据，所以先取连续布局。另一种选择是让核按原始步长索引。'},
      {code:'const float* __restrict__ x',why:'当前输入和新分配的输出不重叠。这个承诺可以为编译器提供优化空间，实际访存表现要测量。'},
      {code:'PYBIND11_MODULE(TORCH_EXTENSION_NAME, m)',why:'自动与 setup.py 里 CUDAExtension("edgelab_custom_ops", ...) 的模块名对齐，避免改名后 import 报符号缺失。'}
    ],
    pitfalls:[
      {err:'nvcc 不支持目标架构',fix:'先核对目标卡的计算能力和 nvcc 支持列表。升级到支持该架构的工具链，指定 TORCH_CUDA_ARCH_LIST 不能让旧编译器自动支持新架构。'},
      {err:'ImportError: undefined symbol: _ZN3c10...',fix:'编译扩展时的 PyTorch/g++ ABI 与运行环境不一致。删掉 build/ 与 *.so 后在目标 conda 环境中重跑 python setup.py build_ext --inplace。'},
      {err:'算子结果正确但调用更慢',fix:'比较相同输入上的时间线，检查非连续张量整理、输出分配和启动成本。改变浮点近似选项需要重新验证误差。'}
    ],
    checklist:[
      '能独立手写出 CUDAExtension 的 setup.py 并指定 extra_compile_args 与目标架构',
      '能解释当前核对设备、类型和布局的要求，区分指针本身和核的索引方式',
      '会先核对最大误差和输出形状，再逐次记录 CUDA 事件并汇总分位数',
      '知道如何获取当前设备的当前流，单独检查图捕获是否兼容'
    ],
    interviews:[
      {q:'为什么不直接让 kernel 在默认流上执行？',a:'调用者可能在另一条流准备输入，默认流的依赖行为不能代替显式的流约定。先用 CUDAGuard 切到输入设备，再把当前流传入启动参数。'},
      {q:'如果输入可能是 FP16 或 FP32，ATen 扩展怎么写才不写死 float？',a:'使用 AT_DISPATCH_FLOATING_TYPES_AND_HALF(xc.scalar_type(), "fused_scale", [&]{ ... data_ptr<scalar_t>() ... }); 宏在编译期自动实例化 float/double/at::Half 模板。'}
    ],
    files:[
      {
        path:'custom_ext/fused_scale.cu',
        content:`#include <torch/extension.h>
#include <c10/cuda/CUDAStream.h>
#include <c10/cuda/CUDAGuard.h>
#include <c10/cuda/CUDAException.h>
#include <climits>
#include <cuda_runtime.h>

__global__ void fused_scale_clamp_kernel(
    const float* __restrict__ x, float* __restrict__ y,
    float alpha, float hi, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) {
    float v = fmaf(x[i], alpha, 0.f);
    y[i] = fminf(fmaxf(v, 0.f), hi);
  }
}

torch::Tensor fused_scale_clamp(torch::Tensor x, double alpha, double hi) {
  TORCH_CHECK(x.is_cuda(), "x must be a CUDA tensor");
  TORCH_CHECK(x.scalar_type() == torch::kFloat32, "expect FP32 tensor");
  TORCH_CHECK(x.numel() <= INT_MAX, "Example uses 32-bit indexing");
  TORCH_CHECK(hi >= 0.0, "Expected a nonnegative cap");
  const c10::cuda::CUDAGuard guard(x.device());
  auto xc = x.contiguous();
  auto y = torch::empty_like(xc);
  int n = static_cast<int>(xc.numel());
  if (n == 0) return y;
  int block = 256, grid = 1 + (n - 1) / block;
  cudaStream_t stream = c10::cuda::getCurrentCUDAStream().stream();
  fused_scale_clamp_kernel<<<grid, block, 0, stream>>>(
      xc.data_ptr<float>(), y.data_ptr<float>(),
      static_cast<float>(alpha), static_cast<float>(hi), n);
  C10_CUDA_KERNEL_LAUNCH_CHECK();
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
    ext_modules=[
        CUDAExtension(
            name="edgelab_custom_ops",
            sources=["fused_scale.cu"],
            extra_compile_args={
                "cxx": ["-O3", "-std=c++17"],
                "nvcc": ["-O3", "-lineinfo"],
            },
        )
    ],
    cmdclass={"build_ext": BuildExtension},
)
`
      },
      {
        path:'custom_ext/test_and_bench.py',
        content:`import torch, edgelab_custom_ops

x = torch.randn(1 << 20, device="cuda", dtype=torch.float32)
ref = torch.clamp(x * 2.0, 0.0, 1.0)
out = edgelab_custom_ops.fused_scale_clamp(x, 2.0, 1.0)
assert torch.allclose(ref, out, atol=1e-6), "Numeric mismatch!"

for _ in range(30):
    _ = edgelab_custom_ops.fused_scale_clamp(x, 2.0, 1.0)
import numpy as np
s, e = torch.cuda.Event(enable_timing=True), torch.cuda.Event(enable_timing=True)
torch.cuda.synchronize()
times = []
for _ in range(200):
    s.record()
    out = edgelab_custom_ops.fused_scale_clamp(x, 2.0, 1.0)
    e.record()
    e.synchronize()
    times.append(s.elapsed_time(e))
p50, p95 = np.percentile(times, [50, 95])
if p50 <= 0:
    raise RuntimeError("Timer resolution is insufficient. Increase the workload.")
bw = (2 * x.numel() * 4 / (p50 / 1000)) / 1e9
print(f"GPU events | P50: {p50:.4f} ms | P95: {p95:.4f} ms | Effective BW: {bw:.1f} GB/s")
`
      }
    ],
    cmd:'cd custom_ext && python setup.py build_ext --inplace && python test_and_bench.py'
  },
  {
    id:'cmake_cuda_engine',
    title:'CMake + 纯 C++17 / CUDA 独立推理工程（脱离 Python 部署）',
    tag:'CMake + CUDA',
    level:'端侧工程化 · Jetson/Linux',
    desc:'从一个缩放与激活核开始，学习 CMake 怎样组织主机和设备代码、怎样管理缓冲区，并用逐次 CUDA 事件观察延迟分布。',
    tree:['cpp_cuda_app/','├── CMakeLists.txt      # CMake 3.18+ 与目标架构配置','└── src/main.cu         # RAII 缓冲区、数值抽查和 CUDA 事件'],
    whyLines:[
      {code:'project(edge_infer LANGUAGES CXX CUDA)',why:'现代 CMake 直接把 CUDA 当一等语言，无需老旧易错的 FindCUDA.cmake，自动管理 nvcc 与 g++ 链接。'},
      {code:'-DCMAKE_CUDA_ARCHITECTURES=87',why:'87 是 Jetson Orin 系列的示例值。根据板卡和工具链选择，不要把一个设备的设置直接搬到另一个设备。'},
      {code:'~DeviceBuf()',why:'缓冲区对象在正常离开作用域时释放设备内存。这里的错误宏直接退出进程，无法指望局部对象析构处理这种退出。'},
      {code:'#define CUDA_CHECK(call) ...',why:'CUDA Runtime API 不会自动抛异常，每次 cudaMalloc/cudaMemcpy/cudaStreamSynchronize 都必须包一层错误宏第一时间暴露具体行号。'}
    ],
    pitfalls:[
      {err:'cmake 找不到 nvcc (CMAKE_CUDA_COMPILER not set)',fix:'在 Linux/Jetson 上把 /usr/local/cuda/bin 加入 PATH，或直接传参 cmake -B build -DCMAKE_CUDA_COMPILER=/usr/local/cuda/bin/nvcc。'},
      {err:'换设备后程序不能执行',fix:'先确认宿主 CPU 架构兼容。Jetson 上的 ARM 可执行文件不能直接在 x86 主机上运行。再核对 GPU 架构、驱动和 CUDA 版本。'},
      {err:'同一代码测量差异很大',fix:'确认两次构建都使用 Release，固定输入大小、预热、计时边界、功耗模式与后台负载。'}
    ],
    checklist:[
      '能看懂并修改 CMakeLists.txt 中的 CMAKE_CUDA_ARCHITECTURES、target_compile_options 和 Release 开关',
      '掌握 CUDA_CHECK 宏 + RAII 封装 cudaMalloc / cudaStream_t / cudaEvent_t',
      '会在 CMake 中链接 cublas / cudnn / nvinfer (TensorRT) 动态库',
      '理解 SASS（真机指令）与 PTX（虚拟汇编 JIT）的编译权衡'
    ],
    interviews:[
      {q:'SASS 和 PTX 有什么区别？',a:'SASS 是目标 GPU 执行的机器指令，匹配的代码可避免 PTX 即时编译。PTX 是虚拟指令表示，驱动可在兼容平台上即时编译，仍要核对驱动和架构支持。'},
      {q:'换成 C++ 一定更快吗？',a:'C++ 便于控制接口、缓冲区和同步行为。若耗时主要来自设备计算或网络，更换宿主语言未必改善端到端延迟。用同一输入和统计口径验证。'}
    ],
    files:[
      {
        path:'cpp_cuda_app/CMakeLists.txt',
        content:`cmake_minimum_required(VERSION 3.18)
project(edge_infer LANGUAGES CXX CUDA)

# Set -DCMAKE_CUDA_ARCHITECTURES=87 only for a compatible target such as Orin.
add_executable(edge_infer src/main.cu)
set_target_properties(edge_infer PROPERTIES
  CXX_STANDARD 17 CXX_STANDARD_REQUIRED ON
  CUDA_STANDARD 17 CUDA_STANDARD_REQUIRED ON)
target_compile_options(edge_infer PRIVATE $<$<COMPILE_LANGUAGE:CUDA>:-lineinfo>)
`
      },
      {
        path:'cpp_cuda_app/src/main.cu',
        content:`#include <cstdio>
#include <cstdlib>
#include <algorithm>
#include <cmath>
#include <cuda_runtime.h>

#define CUDA_CHECK(call) do {                                            \\
  cudaError_t err = (call);                                              \\
  if (err != cudaSuccess) {                                              \\
    std::fprintf(stderr, "CUDA error %s:%d: %s\\n",                      \\
                 __FILE__, __LINE__, cudaGetErrorString(err));           \\
    std::exit(1);                                                        \\
  }                                                                      \\
} while (0)

struct DeviceBuf {
  float* ptr = nullptr;
  explicit DeviceBuf(size_t n) { CUDA_CHECK(cudaMalloc(&ptr, n * sizeof(float))); }
  ~DeviceBuf() { if (ptr) cudaFree(ptr); }
  DeviceBuf(const DeviceBuf&) = delete;
  DeviceBuf& operator=(const DeviceBuf&) = delete;
};

__global__ void scale_relu(const float* __restrict__ x, float* __restrict__ y, float a, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) y[i] = fmaxf(0.f, fmaf(x[i], a, 0.f));
}

int main() {
  constexpr int N = 1 << 18;
  DeviceBuf d_in(N), d_out(N);
  cudaStream_t st; CUDA_CHECK(cudaStreamCreate(&st));
  cudaEvent_t t0, t1; CUDA_CHECK(cudaEventCreate(&t0)); CUDA_CHECK(cudaEventCreate(&t1));
  int block = 256, grid = (N + block - 1) / block;
  CUDA_CHECK(cudaMemsetAsync(d_in.ptr, 0, N * sizeof(float), st));
  float sample = 2.0f;
  CUDA_CHECK(cudaMemcpyAsync(d_in.ptr, &sample, sizeof(float), cudaMemcpyHostToDevice, st));
  for (int w = 0; w < 20; ++w) scale_relu<<<grid, block, 0, st>>>(d_in.ptr, d_out.ptr, 1.5f, N);
  CUDA_CHECK(cudaGetLastError());
  CUDA_CHECK(cudaStreamSynchronize(st));
  CUDA_CHECK(cudaMemcpy(&sample, d_out.ptr, sizeof(float), cudaMemcpyDeviceToHost));
  if (sample != 3.0f) return 2;
  float times[200]{};
  for (auto& ms : times) {
    CUDA_CHECK(cudaEventRecord(t0, st));
    scale_relu<<<grid, block, 0, st>>>(d_in.ptr, d_out.ptr, 1.5f, N);
    CUDA_CHECK(cudaGetLastError());
    CUDA_CHECK(cudaEventRecord(t1, st));
    CUDA_CHECK(cudaEventSynchronize(t1));
    CUDA_CHECK(cudaEventElapsedTime(&ms, t0, t1));
  }
  std::sort(times, times + 200);
  const double p50 = (times[99] + times[100]) * 0.5;
  const double p95 = times[189] * 0.95 + times[190] * 0.05;
  if (p50 <= 0.0) return 3;
  double bw = (2.0 * N * sizeof(float) / (p50 / 1e3)) / 1e9;
  std::printf("CUDA events | P50: %.4f ms | P95: %.4f ms | Effective BW: %.1f GB/s\\n", p50, p95, bw);
  CUDA_CHECK(cudaEventDestroy(t0));
  CUDA_CHECK(cudaEventDestroy(t1));
  CUDA_CHECK(cudaStreamDestroy(st));
  return 0;
}
`
      }
    ],
    cmd:'cd cpp_cuda_app && cmake -B build -DCMAKE_BUILD_TYPE=Release && cmake --build build -j && ./build/edge_infer'
  },
  {
    id:'triton_fused_op',
    title:'Triton 融合 RMSNorm、逐列缩放和 SiLU',
    tag:'Triton Kernel',
    level:'进阶 · 算子实验',
    desc:'每个程序处理一行，让归一化、乘权重和激活共享中间结果。先与 FP32 参考计算对照，再观察不同列宽下的性能。',
    tree:['triton_ops/','└── fused_rmsnorm_silu.py  # @triton.jit 融合核、边界保护和 PyTorch 对照'],
    whyLines:[
      {code:'row = tl.program_id(0)',why:'这个例子采用一维网格。每个程序读入一行，沿列计算平方和。'},
      {code:'cols = tl.arange(0, BLOCK_N); mask = cols < N',why:'这里的范围以 0 开始，块宽取覆盖 N 的二次幂。末尾可能多出若干位置，用掩码屏蔽越界访问。'},
      {code:'tl.load(..., mask=mask, other=0.0)',why:'给越界掩码位置显式填 other=0.0，避免垃圾值污染平方和归约 tl.sum(x * x)。'},
      {code:'triton.next_power_of_2(N)',why:'给这次编译选择能覆盖整行的块宽。行太长会增加资源压力，需要考虑分块归约。'}
    ],
    pitfalls:[
      {err:'ValueError: arange range must be power of 2',fix:'tl.arange(0, BLOCK_N) 的 BLOCK_N 必须是编译期常量 (tl.constexpr) 且为 2 的幂，用 triton.next_power_of_2(N) 传入。'},
      {err:'本机找不到合适的 triton 包',fix:'核对对应版本的操作系统、处理器架构、驱动与 GPU 支持范围。可以先在已有的 Linux CUDA 环境做练习。'},
      {err:'首次运行很慢',fix:'第一次运行可能包括即时编译。冷启动和预热后的稳态延迟分开记录，报告形状、数据类型和预热次数。'}
    ],
    checklist:[
      '理解 Triton 的 Block 级 SPMD 思维与 CUDA Thread 级思维的对应关系',
      '熟练写出 cols = tl.arange(0, BLOCK_N) + mask = cols < N + other=0.0 三件套',
      '会通过 num_warps / BLOCK_SIZE 或 @triton.autotune 自动搜最优分块',
      '知道 Triton 适合 Memory-Bound 融合，极小微秒级算子仍需配合 CUDA Graph 消发射开销'
    ],
    interviews:[
      {q:'怎样选择 Triton 或 CUDA C++？',a:'用同一组形状和误差约束比较原生库与融合实现。要快速试验按行归约时可以先写 Triton，若目标端需直接链接 C++ 或要精细控制线程协作，再评估 CUDA C++。'},
      {q:'融合总能省带宽吗？',a:'本例有机会省去中间张量的写回和重读，仍然要读取输入和权重。块宽过大可能发生寄存器溢出，真实读写量和时间都需要测。'}
    ],
    files:[
      {
        path:'triton_ops/fused_rmsnorm_silu.py',
        content:`import torch
import triton
import triton.language as tl

@triton.jit
def fused_rmsnorm_silu_kernel(X, W, Y, stride, N, eps, BLOCK_N: tl.constexpr):
    row = tl.program_id(0)
    cols = tl.arange(0, BLOCK_N)
    mask = cols < N
    x = tl.load(X + row * stride + cols, mask=mask, other=0.0).to(tl.float32)
    w = tl.load(W + cols, mask=mask, other=0.0).to(tl.float32)
    rms = tl.rsqrt(tl.sum(x * x, axis=0) / N + eps)
    y = (x * rms) * w
    y = y * tl.sigmoid(y)  # fused SiLU on-chip!
    tl.store(Y + row * stride + cols, y, mask=mask)

def fused_rmsnorm_silu(x: torch.Tensor, w: torch.Tensor, eps: float = 1e-5):
    if not (x.is_cuda and w.device == x.device and x.ndim >= 1 and x.numel() and
            w.shape == (x.shape[-1],) and x.dtype == w.dtype == torch.float16 and 0 < x.shape[-1] <= 4096):
        raise ValueError("Example expects nonempty CUDA FP16 rows up to width 4096 and matching 1D weights")
    w = w.contiguous()
    x2 = x.contiguous().view(-1, x.shape[-1])
    y = torch.empty_like(x2)
    N = x2.shape[-1]
    BLOCK_N = triton.next_power_of_2(N)
    with torch.cuda.device(x.device):
        fused_rmsnorm_silu_kernel[(x2.shape[0],)](x2, w, y, x2.stride(0), N, eps, BLOCK_N=BLOCK_N)
    return y.view_as(x)

if __name__ == "__main__":
    torch.manual_seed(7)
    for n in (48, 144, 512):
        x = torch.randn(64, n, device="cuda", dtype=torch.float16)
        w = torch.randn(n, device="cuda", dtype=torch.float16)
        out = fused_rmsnorm_silu(x, w)
        ref_rms = x.float() * torch.rsqrt(x.float().pow(2).mean(-1, keepdim=True) + 1e-5) * w.float()
        ref = (ref_rms * torch.sigmoid(ref_rms)).half()
        torch.testing.assert_close(out, ref, atol=2e-3, rtol=2e-3)
        print("Width", n, "max abs err:", (out - ref).abs().max().item())
`
      }
    ],
    cmd:'python triton_ops/fused_rmsnorm_silu.py'
  },
  {
    id:'trt_pipeline',
    title:'从 PyTorch 导出 ONNX，核对输出并测试 TensorRT',
    tag:'TensorRT / ONNX',
    level:'工业部署 · 端侧落地',
    desc:'从固定形状、浮点输入的模型开始。在 CPU 上检查 ONNX Runtime 输出，再到目标 NVIDIA 设备上构建引擎。用同一引擎比较 CUDA Graph 两种设置。',
    tree:['deploy_trt/','├── export_onnx.py         # 静态导出与 CPU 输出核对','└── export_and_bench.sh    # trtexec 构建引擎、配对测速、单独采集逐层数据'],
    whyLines:[
      {code:'model.eval() / dynamo=True',why:'先设置评估行为。用固定输入样例做导出，按实际支持情况选择 PyTorch、ONNX 和推理后端版本。'},
      {code:'np.testing.assert_allclose(actual, expected, ...)',why:'先让两种后端接收相同的数组，比较每个输出。教学示例只用一条输入，上线前还需真实验证集和设备端输出。'},
      {code:'trtexec --help',why:'常见 10.x 用 --useCudaGraph 开启图，11.x 默认开启，用 --noCudaGraph 关闭。11.x 默认不含数据传输。以本机帮助和运行日志为准。'},
      {code:'--warmUp=200 --iterations=500',why:'预热时长以毫秒计，迭代数是下限，还会受最短计时持续时间影响。比较时记录实际次数、计时范围和图捕获是否成功。'}
    ],
    pitfalls:[
      {err:'导出成功，目标端解析失败',fix:'查看 TensorRT 第一个报错节点，核对模型的 opset、类型、形状和目标版本的支持范围。通过 CPU 对照并不代表目标后端也支持。'},
      {err:'旧教程中的 --fp16 无法使用',fix:'TensorRT 11.x 移除了构建时的精度开关，需在模型中表达精度。先用浮点基线，再评估显式低精度模型的输出误差和延迟。'},
      {err:'换设备后引擎无法加载',fix:'默认序列化引擎有平台、版本和设备限制。最稳妥的是在目标环境重新构建。需要跨版本或跨设备时单独验证兼容选项和性能。'}
    ],
    checklist:[
      '解释固定输入 [1, 5, 14] 与训练批大小的区别',
      '先按相同权重核对 CPU 输出，再规划目标端验证集',
      '确认测速是否含传输、图捕获是否成功，并单独分析逐层开销',
      '区分硬件相关的引擎文件、通用交换模型和训练权重'
    ],
    interviews:[
      {q:'Host Latency 明显大于 GPU Compute Time，先看什么？',a:'在 trtexec 的口径里，Host Latency 包含 H2D、GPU 计算和 D2H。先看传输时间。要分析提交瓶颈，还要比较 Enqueue Time 和 GPU Compute Time，并结合时间线与图捕获对照。'},
      {q:'为何单独采集逐层数据？',a:'逐层分析可能改变时序。先使用同一引擎、相同形状和传输选项做两次计时，再单独导出 profile 定位热点。融合后的引擎层未必和原模型算子一一对应。'}
    ],
    files:[
      {
        path:'deploy_trt/export_and_bench.sh',
        content:`#!/usr/bin/env bash
set -euo pipefail
MODEL_ONNX=model.onnx
if (( $# )); then MODEL_ONNX="$1"; fi
ENGINE=edgelab_baseline.engine
HELP="$(trtexec --help 2>&1)"
if [[ ! -f "$MODEL_ONNX" ]]; then echo "Missing model: $MODEL_ONNX" >&2; exit 1; fi
if [[ "$HELP" == *"--noCudaGraph"* && "$HELP" == *"--includeDataTransfers"* ]]; then
    # TensorRT 11.x defaults: graph on, transfers off.
    without=(--noCudaGraph)
    with=()
elif [[ "$HELP" == *"--useCudaGraph"* && "$HELP" == *"--noDataTransfers"* ]]; then
    # TensorRT 10.x: explicitly exclude transfers in both runs.
    without=(--noDataTransfers)
    with=(--noDataTransfers --useCudaGraph)
else
    echo "Check graph and transfer flags in this build of trtexec." >&2
    exit 2
fi
trtexec --onnx="$MODEL_ONNX" --saveEngine="$ENGINE" --skipInference
echo "Graph off, no H2D/D2H"
trtexec --loadEngine="$ENGINE" --warmUp=200 --iterations=500 "\${without[@]}"
echo "Graph requested, no H2D/D2H. Check the capture log."
trtexec --loadEngine="$ENGINE" --warmUp=200 --iterations=500 "\${with[@]}"
echo "Separate layer profiling, graph off"
trtexec --loadEngine="$ENGINE" "\${without[@]}" --dumpProfile --exportProfile=trt_profile.json
`
      },
      {
        path:'deploy_trt/export_onnx.py',
        content:`import numpy as np
import onnxruntime as ort
import torch
from torch import nn

class TinyEdgeNet(nn.Module):
    def __init__(self, d=48):
        super().__init__()
        self.net = nn.Sequential(nn.Linear(14, d), nn.LayerNorm(d), nn.GELU(), nn.Linear(d, 48))
    def forward(self, x):
        return self.net(x)

torch.manual_seed(7)
model = TinyEdgeNet().eval()
dummy = torch.randn(1, 5, 14)
torch.onnx.export(
    model, (dummy,), "model.onnx", dynamo=True, external_data=False,
    input_names=["x"], output_names=["y"],
)
with torch.inference_mode():
    expected = model(dummy).numpy()
session = ort.InferenceSession("model.onnx", providers=["CPUExecutionProvider"])
actual = session.run(["y"], {"x": dummy.numpy()})[0]
np.testing.assert_allclose(actual, expected, atol=1e-5, rtol=1e-4)
print("PyTorch vs ORT CPU", actual.shape, "max abs err", np.abs(actual - expected).max())
`
      }
    ],
    cmd:'python deploy_trt/export_onnx.py && bash deploy_trt/export_and_bench.sh model.onnx'
  },
  {
    id:'nsight_roofline',
    title:'Nsight Systems (nsys) + Nsight Compute (ncu) 自动化剖析脚手架',
    tag:'Nsight Profiler',
    level:'高手破案 · 铁证采集',
    desc:'真正定位 GPU 瓶颈的黄金双剑脚手架：nsys 看宏观时间线（CPU 空洞 / 拷贝 / 多流重叠），ncu 看单核微观 Roofline（DRAM 带宽 / Occupancy / Warp Stall），一键导出 CSV 回到本平台破案。',
    tree:['profile_cmds/','├── run_nsight.sh        # nsys 宏观抓包 + ncu 微观 Roofline + CSV 导出','└── nvtx_marker_demo.py  # NVTX 区间打标模板（让时间线精准对应模型每一阶段）'],
    whyLines:[
      {code:'nsys profile --trace=cuda,nvtx,osrt --stats=true',why:'同时采集 CUDA API、GPU 核函数、你打的 NVTX 阶段标签与操作系统线程阻塞，一眼揪出 Python/同步空洞。'},
      {code:'ncu --set full --launch-skip 20 --launch-count 5',why:'ncu 逐核重放非常耗时！务必跳过前 20 次热身核、只采 5 次稳态调用，几秒内拿到完整 Roofline 与 Stall 报告。'},
      {code:'torch.cuda.nvtx.range_push("stage2_fusion")',why:'在 nsys GUI 里直接把几百个底层内核归组到你的论文模块名下，写论文消融分析极其直观。'},
      {code:'nsys stats --report cuda_gpu_kern_sum --format csv',why:'把二进制 .nsys-rep 转为纯文本 CSV，直接粘贴回 EdgeLab Tab 1 做 Roofline 诊断！'}
    ],
    pitfalls:[
      {err:'ncu 报错 ERR_NVGPUCTRPERM (Permission issue with performance counters)',fix:'Linux 驱动默认限制非 root 读取硬件计数器。联系管理员加内核参数 NVreg_RestrictProfilingToAdminUsers=0，或先用 nsys / torch.profiler。'},
      {err:'ncu 跑完整训练脚本卡死半小时不出结果',fix:'忘记加 --launch-skip 和 --launch-count（或 -k regex 过滤目标核名）导致重放成千上万个核！'},
      {err:'nsys 时间线里完全看不到自己的模块名',fix:'忘了在 Python/C++ 代码里包 torch.cuda.nvtx.range_push/pop 或漏加 --trace=nvtx 参数。'}
    ],
    checklist:[
      '分清 nsys（宏观时间线：看空洞、Launch、同步与多流）与 ncu（微观单核：看带宽、Occupancy、Bank Conflict）的分工',
      '会在关键模型阶段前后插入 NVTX 标记并配合 --capture-range=nvtx 精准抓包',
      '会使用 --launch-skip / --launch-count 控制 ncu 采集范围',
      '能把 nsys stats 导出的 CSV 直接粘贴到 Tab 1 Roofline 定位理论下界与优化空间'
    ],
    interviews:[
      {q:'给你一个推理很慢的模型，用 Profiler 排障的标准三步是什么？',a:'① 先用 nsys / torch.profiler 看宏观时间线：判断是 CPU 调度/Launch 空洞、H2D 传输卡顿，还是 GPU 算子本身慢；② 对占比 Top-3 的慢核用 ncu 拉 Roofline，看它卡在内存带宽（Memory-Bound）还是算力（Compute-Bound）；③ 对症下药（Launch→CUDA Graph，Memory→算子融合/量化/float4，Compute→FP16/INT8 Tensor Core）。'},
      {q:'ncu 里看到 Warp Stall Long Scoreboard 占比很高说明什么？',a:'说明 Warp 大量周期都在干等全局显存（DRAM/L2）读取数据返回，是典型的 Memory Latency/Bandwidth 瓶颈；应检查合并访存、提升算术强度或用 Shared Memory / 寄存器预取隐藏延迟。'}
    ],
    files:[
      {
        path:'profile_cmds/run_nsight.sh',
        content:`#!/usr/bin/env bash
set -euo pipefail
SCRIPT=\${1:-nvtx_marker_demo.py}

# 1. 宏观时间线：定位 CPU Launch 空洞、H2D/D2H 拷贝与多流重叠
nsys profile -o trace_timeline --force-overwrite=true \\
  --trace=cuda,nvtx,osrt --stats=true python "\$SCRIPT"

# 2. 快速导出 CSV，直接粘贴进 EdgeLab「异构加速营 -> Roofline 与 Profiler 破案」
nsys stats --report cuda_gpu_kern_sum --format csv trace_timeline.nsys-rep > gpu_kernels.csv
head -n 15 gpu_kernels.csv

# 3. 微观核函数剖析（跳过前 20 次热身，只抓 5 次稳态核）
# ncu --set full --launch-skip 20 --launch-count 5 -o kernel_roofline python "\$SCRIPT"
`
      },
      {
        path:'profile_cmds/nvtx_marker_demo.py',
        content:`import torch, torch.nn as nn

device = "cuda" if torch.cuda.is_available() else "cpu"
net = nn.Sequential(nn.Linear(64, 128), nn.LayerNorm(128), nn.GELU(), nn.Linear(128, 48)).to(device)
x = torch.randn(1, 64, device=device)

for _ in range(20):
    with torch.inference_mode(): _ = net(x)

if device == "cuda": torch.cuda.synchronize()
for step in range(10):
    torch.cuda.nvtx.range_push(f"infer_step_{step}")
    with torch.inference_mode():
        y = net(x)
    torch.cuda.nvtx.range_pop()
if device == "cuda": torch.cuda.synchronize()
print("NVTX profile run done:", tuple(y.shape))
`
      }
    ],
    cmd:'bash profile_cmds/run_nsight.sh profile_cmds/nvtx_marker_demo.py'
  }
]

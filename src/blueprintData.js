export const BLUEPRINT_KEY='edge:blueprint:v1'

export const GOALS=[
  {id:'research-job',label:'科研投稿 + 就业双轨'},
  {id:'job',label:'工程求职与面试导向'},
  {id:'research',label:'科研复现与实验验证'},
  {id:'foundation',label:'工科基础与代码回炉'}
]

export const WEEKS_OPTIONS=[4,8,12,16,24]
export const DAILY_OPTIONS=[30,60,90,120]

export const DOMAIN_TEMPLATES=[
  {
    id:'edge-ai',
    short:'端侧推理',
    name:'端侧轻量化推理与云边协同',
    field:'计算机 / 人工智能工程',
    focus:'轻量化知识蒸馏、静态图推理部署、手写 CUDA 算子与边缘端延迟/显存优化',
    stack:'C++17, CUDA, PyTorch, ONNX Runtime, TensorRT, Nsight',
    hardware:'GPU 服务器（如 RTX 4090 / L20）+ 边缘板卡（Jetson / 树莓派）',
    background:'C++ 高级语法有些遗忘，希望补齐内存模型、算子手写、性能分析与端侧工程能力',
    goal:'research-job',
    weeks:12,
    dailyMins:60,
    plan:[
      {id:'p1',phase:'阶段 1',title:'C++17 核心语法、内存布局与 RAII 工程基础回炉',deliverable:'完成 10 道核心实训题并能独立解释指针/引用/生命周期',done:false},
      {id:'p2',phase:'阶段 2',title:'手写关键算子（归约 / 量化线性层 / 滑窗缓存）与数值验证',deliverable:'通过本地 CPU 参考核与 GPU 真卡数值一致性核验',done:false},
      {id:'p3',phase:'阶段 3',title:'端侧静态图导出与 P50/P95/P99 延迟及四层显存口径实测',deliverable:'形成可复现的实测基准表与瓶颈归因报告',done:false},
      {id:'p4',phase:'阶段 4',title:'科研实验消融 + 面向端侧部署岗位的 90 秒项目口述沉淀',deliverable:'产出可投稿实验图表与 1 个完整开源推理 Demo',done:false}
    ],
    experiments:[
      {id:'e1',name:'基线延迟与显存测绘',objective:'测量原始 FP32 模型的 P50/P95 延迟与显存峰值作为对照基线',cmd:'python benchmark.py --dtype fp32 --warmup 20 --runs 200',metrics:'P50_ms, P95_ms, peak_vram_mb',status:'todo'},
      {id:'e2',name:'静态图 / CUDA Graph 消融对比',objective:'对比开启静态图与关闭静态图下的端到端时延与内核启动开销',cmd:'python benchmark.py --use-graph 1 --runs 200',metrics:'speedup_x, P50_ms, launch_overhead_us',status:'todo'},
      {id:'e3',name:'INT8 量化与缓存复用精度-速度权衡',objective:'验证量化/滑窗缓存后的精度损失与吞吐收益边界',cmd:'python eval_ablation.py --quant int8 --cache on',metrics:'macro_f1, P50_ms, model_kb',status:'todo'}
    ]
  },
  {
    id:'robotics-slam',
    short:'机器人 / SLAM',
    name:'机器人、SLAM 与运动控制',
    field:'控制科学与工程 / 机器人',
    focus:'视觉/激光 SLAM 后端图优化、IMU 预积分、卡尔曼滤波与 MPC 实时轨迹规划',
    stack:'C++17, Eigen, ROS2, Ceres/g2o, PCL, CMake',
    hardware:'Linux 工控机 / Jetson Orin / 仿真环境（Gazebo / Isaac）',
    background:'熟悉算法公式与 Python 原型，但缺乏实时 C++ 工程架构与矩阵计算性能优化经验',
    goal:'research-job',
    weeks:12,
    dailyMins:60,
    plan:[
      {id:'p1',phase:'阶段 1',title:'C++17 模板、内存对齐与 Eigen 零拷贝矩阵运算规范',deliverable:'掌握避免隐式临时对象与内存分配的关键写法',done:false},
      {id:'p2',phase:'阶段 2',title:'实现最小二乘状态更新、一维/多维卡尔曼增益与坐标变换实训题',deliverable:'完成 6 组以上边界/病态矩阵数值验证',done:false},
      {id:'p3',phase:'阶段 3',title:'ROS2 节点实时回调延迟分析与点云体素滤波流水线优化',deliverable:'记录端到端控制环抖动 P99 与 CPU 占用曲线',done:false},
      {id:'p4',phase:'阶段 4',title:'整理导航/定位消融实验与机器人系统架构面试讲解',deliverable:'输出开源工程仓库与核心模块源码导读笔记',done:false}
    ],
    experiments:[
      {id:'e1',name:'里程计轨迹精度与 ATE 评测',objective:'在标准序列上评测前端跟踪与后端图优化的绝对轨迹误差',cmd:'python eval_ate.py --seq euroc_mh01',metrics:'ATE_rmse_m, RPE_m, fps',status:'todo'},
      {id:'e2',name:'实时控制环 P99 抖动剖析',objective:'量化体素滤波与求解器迭代次数对帧率与长尾延迟的影响',cmd:'./build/slam_bench --iters 10 --voxel 0.1',metrics:'frame_p50_ms, frame_p99_ms, cpu_pct',status:'todo'}
    ]
  },
  {
    id:'embedded-rtos',
    short:'嵌入式 / RTOS',
    name:'嵌入式系统、RTOS 与底层驱动',
    field:'电子信息 / 自动化 / 计算机',
    focus:'中断响应延迟、DMA 环形缓冲、无锁队列、定点数运算与低功耗内存受限调度',
    stack:'C11, C++17 (no-except/no-heap), FreeRTOS/Zephyr, ARM Cortex-M, CMake, GDB',
    hardware:'STM32 / ESP32 / 树莓派 / 逻辑分析仪',
    background:'能跑通官方例程，但对 volatile、内存屏障、栈溢出与实时调度边界理解不深',
    goal:'job',
    weeks:8,
    dailyMins:60,
    plan:[
      {id:'p1',phase:'阶段 1',title:'位运算、结构体对齐、指针算术与零动态内存分配约束',deliverable:'掌握嵌入式静态缓冲与安全边界检查范式',done:false},
      {id:'p2',phase:'阶段 2',title:'实现环形缓冲区、CRC 校验、定点 Q15 乘加与溢出饱和实训题',deliverable:'覆盖回绕边界、满队/空队与负数饱和用例',done:false},
      {id:'p3',phase:'阶段 3',title:'RTOS 任务优先级反转复现与 DMA 双缓冲吞吐实测',deliverable:'记录中断延迟与 RAM/Flash 占用明细',done:false},
      {id:'p4',phase:'阶段 4',title:'沉淀驱动架构设计文档与嵌入式笔试/面试高频场景题',deliverable:'完成 10 道底层排障场景口述与自评',done:false}
    ]
  },
  {
    id:'cv-multimodal',
    short:'视觉 / 多模态',
    name:'计算机视觉与多模态部署系统',
    field:'计算机视觉 / 多媒体',
    focus:'图像前处理算子融合、多模态 Token 拼接与剪枝、批处理调度与端到端吞吐优化',
    stack:'C++17, Python, PyTorch, OpenCV, CUDA, ONNX/TensorRT',
    hardware:'多卡训练服务器 + 单卡推理环境',
    background:'熟悉模型训练和指标调优，但缺少从 PyTorch 模型到 C++ 高吞吐推理服务的闭环经验',
    goal:'research-job',
    weeks:12,
    dailyMins:60,
    plan:[
      {id:'p1',phase:'阶段 1',title:'张量步长（Stride）、NHWC/NCHW 布局与 C++ 视图封装',deliverable:'能手算任意维度的线性偏移与边界裁剪',done:false},
      {id:'p2',phase:'阶段 2',title:'实现双线性插值、IoU/NMS 过滤与跨模态 Mask 汇聚实训题',deliverable:'与 PyTorch 参考输出误差控制在 1e-5 以内',done:false},
      {id:'p3',phase:'阶段 3',title:'端到端前处理 + 推理 + 后处理流水线并发与显存峰值测量',deliverable:'定位 CPU/GPU 同步等待点并量化加速比',done:false},
      {id:'p4',phase:'阶段 4',title:'将论文核心模块封装为可复用 C++/CUDA 算子并准备技术答辩',deliverable:'完成论文复现代码与工程部署面试陈述',done:false}
    ]
  },
  {
    id:'dsp-comm',
    short:'通信 / 信号处理',
    name:'通信、雷达与数字信号处理（DSP）',
    field:'信息与通信工程 / 电子工程',
    focus:'FIR/IIR 实时滤波、滑窗 FFT、波束成形、定点量化信噪比分析与低延迟收发链路',
    stack:'C/C++17, MATLAB, FFTW, ARM NEON / AVX2, FPGA HLS',
    hardware:'本机 CPU / SDR 设备 / DSP 或 FPGA 开发板',
    background:'熟悉 MATLAB 离线仿真，需要将算法转换为可预测延迟的 C/C++ 定点实时实现',
    goal:'research-job',
    weeks:12,
    dailyMins:60,
    plan:[
      {id:'p1',phase:'阶段 1',title:'复数数组内存布局、定点数精度与截断/舍入误差分析',deliverable:'明确 Q 格式位宽选择与防溢出右移规则',done:false},
      {id:'p2',phase:'阶段 2',title:'实现滑窗卷积、FIR 滤波器、能量门限检测与窗函数加权实训题',deliverable:'通过冲激响应、直流偏置与极值溢出验证',done:false},
      {id:'p3',phase:'阶段 3',title:'SIMD 向量化加速对比与实时帧处理预算（Frame Budget）评估',deliverable:'形成浮点 vs 定点 SNR 与单帧耗时对照表',done:false},
      {id:'p4',phase:'阶段 4',title:'整理通信/雷达核心链路论文笔记与算法转工程面试题库',deliverable:'沉淀可复现 C++ 信号处理模块与实测报告',done:false}
    ]
  },
  {
    id:'hpc-compiler',
    short:'HPC / 体系结构',
    name:'高性能计算、编译器与体系结构',
    field:'计算机系统结构 / 高性能计算',
    focus:'Cache 分块（Tiling）、Roofline 性能建模、SIMD/CUDA 归约、算子融合与编译优化',
    stack:'C++17, CUDA, OpenMP, AVX2/NEON, LLVM/MLIR, Linux Perf / Nsight',
    hardware:'多核 CPU + NVIDIA GPU 节点',
    background:'了解基础并行语法，但缺乏从硬件微架构出发系统定位访存/计算瓶颈的方法',
    goal:'research-job',
    weeks:12,
    dailyMins:90,
    plan:[
      {id:'p1',phase:'阶段 1',title:'数据局部性、缓存行伪共享（False Sharing）与向量化约束',deliverable:'能通过访存模式预估 L1/L2 命中率变化',done:false},
      {id:'p2',phase:'阶段 2',title:'实现分块矩阵索引、Warp 级规约、对齐步长与 Roofline 算术强度题',deliverable:'通过边界非对齐尺寸与极大维度验证',done:false},
      {id:'p3',phase:'阶段 3',title:'结合 Perf / Nsight Compute 测量带宽利用率与 Occupancy 瓶颈',deliverable:'输出优化前后实测对比与归因分析',done:false},
      {id:'p4',phase:'阶段 4',title:'精读经典体系结构/编译论文并输出高质量源码剖析文档',deliverable:'形成个人高性能算子库与系统优化案例集',done:false}
    ]
  },
  {
    id:'auto-drive',
    short:'自动驾驶',
    name:'自动驾驶感知、融合与规控系统',
    field:'车辆工程 / 计算机 / 控制',
    focus:'点云体素化与投影、多传感器时间同步、多目标跟踪（MOT）与确定性实时规划',
    stack:'C++17, CUDA, TensorRT, Eigen, Protobuf, CMake',
    hardware:'GPU 工作站 / 车规级计算平台（Orin）或开源数据集回放',
    background:'了解感知/规控单点模块，希望打通实时工程落地、确定性延迟与异常容错',
    goal:'job',
    weeks:12,
    dailyMins:60,
    plan:[
      {id:'p1',phase:'阶段 1',title:'现代 C++ 零拷贝消息传递、时间窗口对齐与数值稳定性',deliverable:'掌握传感器丢帧/乱序场景下的安全状态机写法',done:false},
      {id:'p2',phase:'阶段 2',title:'实现体素坐标哈希、一维/二维状态预测与安全车距约束实训题',deliverable:'覆盖越界点云、时间戳回退与极值速度用例',done:false},
      {id:'p3',phase:'阶段 3',title:'回放真实序列测量端到端 P99 延迟与长尾抖动来源',deliverable:'建立模块级耗时剖析表与降级策略文档',done:false},
      {id:'p4',phase:'阶段 4',title:'准备感知/规控系统设计面试与核心算法手撕题',deliverable:'完成 12 道高频系统边界题口述复盘',done:false}
    ]
  },
  {
    id:'custom',
    short:'自定义工科',
    name:'',
    field:'',
    focus:'',
    stack:'C++17, Python',
    hardware:'本机 CPU / 实验室服务器',
    background:'',
    goal:'research-job',
    weeks:8,
    dailyMins:60,
    plan:[
      {id:'p1',phase:'阶段 1',title:'核心工具链与底层编程基础补齐',deliverable:'完成本方向前 5 个核心概念的代码验证',done:false},
      {id:'p2',phase:'阶段 2',title:'关键数学/物理/算法模块的小粒度代码实训',deliverable:'每项核心公式配备至少 6 组可手算边界用例',done:false},
      {id:'p3',phase:'阶段 3',title:'真实数据集或硬件平台的定量实测与误差分析',deliverable:'形成可复现实验脚本与关键指标记录表',done:false},
      {id:'p4',phase:'阶段 4',title:'论文精读沉淀与项目答辩/求职输出',deliverable:'输出完整技术文档与 90 秒核心取舍讲解',done:false}
    ],
    experiments:[
      {id:'e1',name:'基线方法复现与环境验证',objective:'确认数据、依赖与核心脚本可一键复现基线结果',cmd:'python run_baseline.py',metrics:'accuracy, latency_ms',status:'todo'},
      {id:'e2',name:'核心改进模块消融对比',objective:'定量验证核心改动相对于基线的增益与代价',cmd:'python run_ablation.py',metrics:'delta_metric, cost_ms',status:'todo'}
    ]
  }
]

export function normalizeExperiment(raw,i=0){
  if(!raw||typeof raw!=='object')return null
  const name=String(raw.name||raw.title||'').trim().slice(0,100)
  if(!name)return null
  return {
    id:typeof raw.id==='string'&&raw.id.trim()?raw.id.trim().slice(0,48):'exp_'+Date.now()+'_'+i,
    name,
    objective:String(raw.objective||raw.goal||raw.hypothesis||raw.desc||'').trim().slice(0,220),
    cmd:String(raw.cmd||raw.command||'').trim().slice(0,500),
    metrics:String(Array.isArray(raw.metrics)?raw.metrics.join(', '):(raw.metrics||raw.metric||'')).trim().slice(0,160),
    status:raw.status==='done'||raw.done?'done':'todo'
  }
}

export function makeDefaultBlueprint(templateId='edge-ai'){
  const t=DOMAIN_TEMPLATES.find(d=>d.id===templateId)||DOMAIN_TEMPLATES[0]
  const fallbackExps=DOMAIN_TEMPLATES[DOMAIN_TEMPLATES.length-1].experiments||[]
  const srcExps=t.experiments?.length?t.experiments:fallbackExps
  return {
    templateId:t.id,
    name:t.name,
    field:t.field,
    focus:t.focus,
    stack:t.stack,
    hardware:t.hardware,
    background:t.background,
    goal:t.goal,
    weeks:t.weeks,
    dailyMins:t.dailyMins,
    plan:t.plan.map((item,i)=>({...item,id:'m_'+(i+1)+'_'+t.id})),
    experiments:srcExps.map((item,i)=>({...item,id:'e_'+(i+1)+'_'+t.id}))
  }
}

export function loadBlueprint(){
  try{
    const raw=localStorage.getItem(BLUEPRINT_KEY)
    if(!raw)return makeDefaultBlueprint('edge-ai')
    const parsed=JSON.parse(raw)
    if(!parsed||typeof parsed!=='object')return makeDefaultBlueprint('edge-ai')
    const base=makeDefaultBlueprint(parsed.templateId||'edge-ai')
    const w=Number(parsed.weeks),m=Number(parsed.dailyMins)
    return {
      ...base,
      ...parsed,
      weeks:Number.isFinite(w)&&w>=1&&w<=200?Math.round(w):base.weeks,
      dailyMins:Number.isFinite(m)&&m>=5&&m<=960?Math.round(m):base.dailyMins,
      plan:Array.isArray(parsed.plan)?parsed.plan.filter(x=>x&&typeof x.title==='string'&&x.title.trim()).slice(0,40):base.plan
    }
  }catch{
    return makeDefaultBlueprint('edge-ai')
  }
}

export function saveBlueprint(bp){
  try{localStorage.setItem(BLUEPRINT_KEY,JSON.stringify(bp))}catch{/* ignore private storage */}
}

export function parseChecklistLines(raw){
  const lines=String(raw||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
  const items=[]
  let currentPhase='自定义'
  for(const line of lines){
    const heading=line.match(/^#{1,4}\s*(.+)$/)||line.match(/^(?:阶段\s*[0-9一二三四五六七八九十]+|Phase\s*\d+|第\s*\d+\s*周)[：:\s-]*(.*)$/i)
    if(heading){
      const label=heading[0].replace(/^#{1,4}\s*/,'').trim()
      if(label.length<=22)currentPhase=label.split(/[：:]/)[0].trim()
      if(/^#{1,4}\s/.test(line))continue
    }
    const task=line.match(/^(?:[-*+]|\d+[.)、])\s*(?:\[([ xX✓√])\]\s*)?(.+)$/)
    if(!task)continue
    const clean=task[2].replace(/\*\*/g,'').trim()
    if(clean.length<2)continue
    const split=clean.split(/\s*[|｜]\s*交付[：:]?\s*|\s*——\s*交付[：:]?\s*/)
    items.push({
      id:'imp_'+Date.now()+'_'+items.length,
      phase:currentPhase,
      title:split[0].slice(0,120),
      deliverable:(split[1]||'').slice(0,140),
      done:Boolean(task[1]&&task[1].trim())
    })
  }
  return items.slice(0,24)
}

function normalizePlanArray(arr){
  if(!Array.isArray(arr))return []
  return arr.map((item,i)=>{
    if(typeof item==='string'&&item.trim()){
      return {id:'ai_p_'+Date.now()+'_'+i,phase:'阶段 '+(Math.floor(i/2)+1),title:item.trim().slice(0,120),deliverable:'',done:false}
    }
    if(!item||typeof item!=='object')return null
    const title=String(item.title||item.task||item.name||'').trim().slice(0,120)
    if(!title)return null
    return {
      id:typeof item.id==='string'&&item.id.trim()?item.id.trim().slice(0,48):'ai_p_'+Date.now()+'_'+i,
      phase:String(item.phase||item.stage||'阶段 '+(Math.floor(i/2)+1)).trim().slice(0,24),
      title,
      deliverable:String(item.deliverable||item.output||'').trim().slice(0,160),
      done:Boolean(item.done)
    }
  }).filter(Boolean).slice(0,30)
}

// Parse any Codex / Gemini reply (or pasted JSON/Markdown) into structured project,
// learning plan, runnable experiment plan, and/or C++17 lesson JSON so EdgeLab can
// apply changes directly to the UI with zero copy-paste.
export function parseBlueprintReply(text){
  const src=String(text||'').trim()
  if(!src)return null

  let project=null
  let plan=[]
  let experiments=[]
  let lessonRaw=''

  const tryObj=(obj,rawText)=>{
    if(!obj||typeof obj!=='object'||Array.isArray(obj))return
    // Detect EdgeLab C++17 lesson JSON
    if(typeof obj.signature==='string'&&typeof obj.starter==='string'&&typeof obj.reference==='string'&&Array.isArray(obj.cases)){
      if(!lessonRaw)lessonRaw=rawText
      return
    }
    // Detect EdgeLab project / experiment plan JSON
    const hasProjFields=typeof obj.name==='string'||typeof obj.field==='string'||Array.isArray(obj.plan)||Array.isArray(obj.experiments)
    if(hasProjFields){
      const nextPlan=normalizePlanArray(obj.plan)
      const nextExps=Array.isArray(obj.experiments)?obj.experiments.map(normalizeExperiment).filter(Boolean).slice(0,20):[]
      const w=Number(obj.weeks),m=Number(obj.dailyMins)
      project={
        ...(typeof obj.name==='string'&&obj.name.trim()?{name:obj.name.trim().slice(0,100)}:{}),
        ...(typeof obj.field==='string'&&obj.field.trim()?{field:obj.field.trim().slice(0,80)}:{}),
        ...(typeof obj.focus==='string'&&obj.focus.trim()?{focus:obj.focus.trim().slice(0,400)}:{}),
        ...(typeof obj.stack==='string'&&obj.stack.trim()?{stack:obj.stack.trim().slice(0,220)}:{}),
        ...(typeof obj.hardware==='string'&&obj.hardware.trim()?{hardware:obj.hardware.trim().slice(0,220)}:{}),
        ...(typeof obj.background==='string'&&obj.background.trim()?{background:obj.background.trim().slice(0,260)}:{}),
        ...(typeof obj.goal==='string'&&obj.goal.trim()?{goal:obj.goal.trim().slice(0,120)}:{}),
        ...(Number.isFinite(w)&&w>=1&&w<=200?{weeks:Math.round(w)}:{}),
        ...(Number.isFinite(m)&&m>=5&&m<=960?{dailyMins:Math.round(m)}:{}),
        ...(nextPlan.length?{plan:nextPlan}:{}),
        ...(nextExps.length?{experiments:nextExps}:{})
      }
      if(nextPlan.length)plan=nextPlan
      if(nextExps.length)experiments=nextExps
    }
  }

  // 1. Inspect fenced code blocks first (edgelab-project / edgelab-lesson / json)
  const fences=[...src.matchAll(/```(?:edgelab-project|edgelab-lesson|json)?\s*\r?\n([\s\S]*?)```/gi)]
  for(const m of fences){
    const raw=m[1].trim()
    if(!raw.startsWith('{'))continue
    try{tryObj(JSON.parse(raw),raw)}catch{/* ignore invalid json fence */}
  }

  // 2. Fallback: direct JSON body
  if(!project&&!lessonRaw&&src.startsWith('{')){
    try{tryObj(JSON.parse(src),src)}catch{/* ignore */}
  }

  // 3. Fallback: Markdown checklist lines for plan
  if(!plan.length){
    const mdPlan=parseChecklistLines(src)
    if(mdPlan.length)plan=mdPlan
  }

  if(!project&&!plan.length&&!experiments.length&&!lessonRaw)return null
  return {project,plan,experiments,lessonRaw}
}

export const EDGELAB_LESSON_SCHEMA=`EdgeLab 单题 JSON 核验规范（core/catalog.mjs）：
- 必须是单个 JSON 对象，总长 <= 24000 字符
- 字段：id（唯一小写字母/数字/下划线，2-41位，如 dsp_fir_tap）、title（<=60字）、signature、objective、concept、principles（长度必须为 5 的字符串数组：[场景, 原理, 适用条件, 局限, 验证办法]）、request、tips（长度必须为 3 的渐进提示数组）、reason、interview、starter、reference、cases
- signature 必须为：\`(int|double) 函数名(1-6 个 int 或 double 标量参数)\`，starter 与 reference 必须包含完全一致的 signature 且实现不同
- cases 必须为 6-24 组互不重复用例：\`[{"args":[...], "expected": 数值}, ...]\`，且在 C++17 下 reference 必须全部通过、starter 必须不能全通过`

export const EDGELAB_PROJECT_SCHEMA=`EdgeLab 直接写入页面的项目与实验计划 JSON 格式（严格用 \`\`\`edgelab-project 代码块包裹，EdgeLab 会自动解析并直接创建新项目或更新页面）：
\`\`\`edgelab-project
{
  "name": "新项目 / 新研究方向名称",
  "field": "所属工科领域",
  "focus": "核心研究痛点与创新切入点",
  "stack": "C++17, Python, ...",
  "hardware": "目标硬件环境",
  "goal": "科研投稿 / 工程求职 / 复现目标",
  "weeks": 8,
  "dailyMins": 60,
  "plan": [
    {"phase": "阶段 1", "title": "具体可执行学习/工程任务", "deliverable": "可核验交付产物"}
  ],
  "experiments": [
    {"name": "实验名称", "objective": "要验证的假设或对照目标", "cmd": "可在终端直接运行的命令示例", "metrics": "核心量化指标"}
  ]
}
\`\`\``

export function buildBlueprintContext(bp){
  const goalLabel=GOALS.find(g=>g.id===bp.goal)?.label||bp.goal
  const done=bp.plan.filter(p=>p.done).length
  const planLines=bp.plan.map((p,i)=>`${i+1}. [${p.done?'x':' '}] (${p.phase}) ${p.title}${p.deliverable?' ｜ 交付：'+p.deliverable:''}`).join('\n')
  const expLines=(bp.experiments||[]).map((e,i)=>`${i+1}. [${e.status==='done'?'x':' '}] ${e.name}${e.objective?' — '+e.objective:''}${e.cmd?' | 命令: '+e.cmd:''}${e.metrics?' | 指标: '+e.metrics:''}`).join('\n')
  return [
    '=== 当前工科研究方向与实验蓝图 ===',
    `研究方向：${bp.name||'（未填写）'}`,
    `所属学科：${bp.field||'工科方向'}`,
    `细分课题与痛点：${bp.focus||'（未填写）'}`,
    `技术栈与工具链：${bp.stack||'（未填写）'}`,
    `目标导向：${goalLabel}`,
    `当前基础与薄弱项：${bp.background||'（未填写）'}`,
    `时间预算：共 ${bp.weeks} 周，每天约 ${bp.dailyMins} 分钟`,
    `可用硬件环境：${bp.hardware||'本机 CPU'}`,
    '',
    `当前阶段计划（已完成 ${done}/${bp.plan.length}）：`,
    planLines||'（暂无计划项）',
    '',
    `当前完整实验计划（共 ${(bp.experiments||[]).length} 组）：`,
    expLines||'（暂无实验设计）',
    '',
    EDGELAB_PROJECT_SCHEMA,
    '',
    EDGELAB_LESSON_SCHEMA
  ].join('\n')
}

export const BUILD_TASKS=[
  {
    id:'new-project',
    label:'AI 建新项目',
    applyMode:'create',
    hint:'直接生成全新研究方向、阶段任务与完整实验计划，并自动添加为新项目',
    prompt:bp=>`请为我设计一个全新的工科研究项目（可结合当前填写的新方向关键词「${bp.name||'请在下方补充你的新研究方向'}」，周期 ${bp.weeks} 周，每天 ${bp.dailyMins} 分钟），并**严格输出一个合法的 \`\`\`edgelab-project JSON 代码块**，EdgeLab 将直接解析它并在我的页面自动创建这个新项目：
1. 补全 \`name\`、\`field\`、\`focus\`、\`stack\`、\`hardware\`、\`goal\`、\`weeks\`、\`dailyMins\`；
2. \`plan\` 拆分 4 个阶段共 8–10 条具体可执行的实训/源码/工程任务（每条带清晰的 \`deliverable\`）；
3. \`experiments\` 设计 3–5 组完整、可落地的对照与消融实验（每组写清 \`name\`、\`objective\`、可在终端运行的 \`cmd\` 模板、以及量化 \`metrics\`，严禁捏造具体实测数值）；
4. 代码块后可用 3 句话总结这套新方向的起步建议。`
  },
  {
    id:'plan',
    label:'更新完整实验计划',
    applyMode:'update',
    hint:'为当前项目生成/升级完整学习与实验计划，并直接更新到左侧页面',
    prompt:bp=>`请结合我附上的「${bp.name||'当前项目'}」蓝图（共 ${bp.weeks} 周、每天约 ${bp.dailyMins} 分钟、硬件 ${bp.hardware||'本机'}），为我重构一份**完整学习阶段计划 + 可执行实验计划**，并**严格输出一个合法的 \`\`\`edgelab-project JSON 代码块**（EdgeLab 会直接把结果写入我的页面，无需我手动复制）：
1. \`plan\`：4 个阶段共 8–10 条可执行任务，包含每条的可核验 \`deliverable\`；
2. \`experiments\`：4–5 组完整的基线对比、消融与极限压力实验，每组给出 \`name\`、\`objective\`、可直接加载到实验台终端的 \`cmd\` 命令模板、以及观测 \`metrics\`（严禁编造实测数字）；
3. 代码块后简述第 1 周前 3 天每天 ${bp.dailyMins} 分钟的起步动作与 2 个常见避坑点。`
  },
  {
    id:'lesson',
    label:'生成并添加实训题',
    applyMode:'lesson',
    hint:'生成 C++17 实训题并自动本地编译验证，一键加入实训台课程列表',
    prompt:bp=>`请围绕我的研究方向「${bp.name||'工科方向'}」中的核心痛点（${bp.focus||'核心算法与底层工程实现'}），严格按照附带的 EdgeLab 单题 JSON 核验规范，生成 1 道 C++17 实训题，并用 \`\`\`edgelab-lesson JSON 代码块输出（EdgeLab 将自动调用本地 Clang 编译核验并让我一键加入实训台）：
- 仅输出一个完整、合法的 \`\`\`edgelab-lesson 代码块，确保 id 唯一、signature 为 1-6 个 int/double 标量参数；
- principles 必须严格包含 5 段（场景、原理、适用条件、局限、验证办法），语言像有工程经验的老师；
- 提供 8 组互不重复、可手算验证的 cases（含常规、零/边界、溢出或退化情况），并确保 reference 全通过而 starter 未全通过。`
  }
]

export function buildBlueprintMarkdown(bp){
  const goalLabel=GOALS.find(g=>g.id===bp.goal)?.label||bp.goal
  return [
    `# EdgeLab 工科方向研究蓝图：${bp.name||'未命名方向'}`,
    '',
    '> 本文件可直接发给本机 **Codex** 或 **Gemini**（配合仓库内的 `docs/DOMAIN_BLUEPRINT_GUIDE.md`），用于自动生成阶段学习计划、可编译核验的实训题 JSON 或整套工科方向课程包。',
    '',
    '## 1. 研究方向与目标画像',
    `- **研究方向**：${bp.name||'待填写'}`,
    `- **所属学科**：${bp.field||'待填写'}`,
    `- **细分课题与痛点**：${bp.focus||'待填写'}`,
    `- **技术栈与工具链**：${bp.stack||'待填写'}`,
    `- **目标导向**：${goalLabel}`,
    `- **当前基础与薄弱项**：${bp.background||'待填写'}`,
    `- **时间预算**：${bp.weeks} 周 · 每日 ${bp.dailyMins} 分钟`,
    `- **可用硬件环境**：${bp.hardware||'待填写'}`,
    '',
    '## 2. 阶段构建计划',
    ...bp.plan.map(p=>`- [${p.done?'x':' '}] **${p.phase}** ${p.title}${p.deliverable?`　｜　交付：${p.deliverable}`:''}`),
    '',
    '## 3. 完整实验计划',
    ...(bp.experiments||[]).map((e,i)=>`${i+1}. [${e.status==='done'?'x':' '}] **${e.name}**${e.objective?' — '+e.objective:''}${e.cmd?`（命令：\`${e.cmd}\`）`:''}${e.metrics?`｜指标：${e.metrics}`:''}`),
    '',
    '## 4. EdgeLab 单题导入格式约束',
    EDGELAB_LESSON_SCHEMA,
    ''
  ].join('\n')
}

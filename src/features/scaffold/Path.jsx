import {useState} from 'react'
import {ArrowRight,BookOpen,CheckCircle2,Cpu,ExternalLink,Layers,Server} from 'lucide-react'
import {Btn,cx} from '../../shared'
import {useNavigation} from '../../contexts'

const links={
  torch:['PyTorch 官方入门','https://docs.pytorch.org/tutorials/beginner/basics/quickstart_tutorial.html'],
  onnx:['ONNX 导出与验证','https://docs.pytorch.org/tutorials/beginner/onnx/export_simple_model_to_onnx_tutorial.html'],
  cmake:['CMake 教程','https://cmake.org/cmake/help/latest/guide/tutorial/index.html'],
  ort:['ONNX Runtime','https://onnxruntime.ai/docs/get-started/with-python.html'],
  trt:['TensorRT','https://docs.nvidia.com/deeplearning/tensorrt/latest/getting-started/quick-start-guide.html'],
  rk:['RKNN Model Zoo','https://github.com/airockchip/rknn_model_zoo'],
  edge:['ExecuTorch','https://docs.pytorch.org/get-started/executorch/'],
  cuda:['PyTorch 自定义算子','https://docs.pytorch.org/tutorials/advanced/cpp_custom_ops.html'],
  compile:['torch.compile','https://docs.pytorch.org/tutorials/intermediate/torch_compile_tutorial.html'],
  llama:['llama.cpp','https://github.com/ggml-org/llama.cpp'],
  vllm:['vLLM','https://docs.vllm.ai/en/stable/getting_started/quickstart.html'],
  jobs:['瑞芯微 2027 届校招 · 天津大学就业网','https://job.tju.edu.cn/recruitment/content/type/2/id/6432.html'],
  ruijie:['星网锐捷 · 福州算法工程师','https://www.zhaopin.com/jobdetail/CC139189880J40798391005.htm'],
}
function Ref({id}){
  const [text,url]=links[id]
  return <a href={url} target="_blank" rel="noreferrer">{text}<ExternalLink size={11}/></a>
}
const tracks=[
  {id:'edge',icon:Cpu,label:'端侧部署',why:'把缺失模态模型部署在两类设备上，先保证正确，再分析性能。正好接上你的轻量化和云边协同方向。',
    tools:'Jetson 用 TensorRT，树莓派先试 ARM CPU 上的 ONNX Runtime，想尝试另一条端侧路线再看 ExecuTorch。投瑞芯微方向时，补 RKNN 转换、量化和 NPU 算子支持。',
    proof:'在两台设备分别记录相同样本、批大小和精度下的准确率、峰值内存、P50 与 P95。再比较纯端、纯云和协同，列出从哪种网络条件开始值得卸载。',refs:['trt','edge','rk'],template:'trt_pipeline',next:'查看 TensorRT 模板'},
  {id:'runtime',icon:Layers,label:'推理性能优化',why:'喜欢刨根问底，想解释“小模型为什么慢”，可以把分析和优化作为第二条专长。',
    tools:'用 torch.profiler 和 Nsight Systems 定位 CPU 调度、传输或设备计算瓶颈。先对比 eager 与 torch.compile，再根据瓶颈选 CUDA、Triton 或 CUDA Graph。',
    proof:'同一设备、同一批输入和同一权重，一次只改一个因素。提交时间线截图、正确性测试和一张消融表，解释什么条件下优化会失效。',refs:['compile','cuda'],template:'nsight_roofline',next:'查看分析工具模板'},
  {id:'llm',icon:Server,label:'大模型推理',why:'如果目标岗位明确要求 LLM 部署或你想复现推测解码，这条路线可以拓宽端云协同的应用面。',
    tools:'先学分词、预填充、逐词生成与 KV 缓存。边缘侧可试 llama.cpp，服务器可试 vLLM。记录并发、上下文长度与缓存占用。',
    proof:'固定模型和输入集，分开报告首个 token 的等待时间、后续 token 的间隔和整体吞吐。推测解码还要报告草稿接受情况和网络开销。',refs:['llama','vllm']},
]
export default function Path({open}){
  const [focus,set]=useState(0),track=tracks[focus]
  const {goLab,openModal}=useNavigation()
  return <div className="scPath" data-testid="sc-map">
    <section className="scMapIntro">
      <div><span className="scTag">从一份能运行的工程开始</span>
        <h2>学会自己把模型交付出去</h2>
        <p>PyTorch 提供张量和训练工具。脚手架是你为项目搭出的文件结构、入口和检查步骤。换模型后，数据读取、测试和性能报告依然可以复用。</p></div>
      <Btn look="primary" icon={ArrowRight} onClick={()=>open(0)}>先写第一行</Btn>
    </section>
    <Btn icon={BookOpen} look="outline" data-testid="path-toolkit" onClick={()=>openModal('kit-guide')}>脚手架 · 入门与进阶</Btn>
    <ol className="scRoute">
      {[
        ['01','先会写','Python 与 PyTorch','从空函数写出数据分批、网络、训练与验证。用虚拟环境隔离依赖，用 Git 保存每次通过测试的版本。','能说清张量每一维、每个文件的用途和权重如何恢复。',['torch'],0,'写第一个函数'],
        ['02','再能交付','ONNX 与 ONNX Runtime','用显式 dynamo=True 导出固定形状模型。用相同特征比较两个后端的分数和分类结果，记录每次调用。','别人拉取工程后，能复现相同输入上的正确性检查。',['onnx','ort'],5,'写导出函数'],
        ['03','补齐工程基础','Linux、C++17 与 CMake','能写头文件和实现文件，知道编译与链接的区别。把预处理迁移到 C++，用独立测试对齐 Python。','在干净目录完成构建，解释内存归属、输入布局和端到端计时。',['cmake'],'cpp','从 C++ 基础练起'],
      ].map(([n,phase,title,body,goal,refs,index,label])=><li key={n}>
        <div><b>{n}</b><span>{phase}</span></div>
        <h3>{title}</h3><p>{body}</p>
        <div className="scGoal"><CheckCircle2 size={16}/><span>{goal}</span></div>
        <div className="scRefs">{refs.map(id=><Ref id={id} key={id}/>)}</div>
        <button type="button" onClick={()=>open(index)}>{label}<ArrowRight size={14}/></button>
      </li>)}
    </ol>
    <section className="scChoice">
      <h3>有了共同基础，再选一个就业方向</h3>
      <div className="scRoleRow">{tracks.map(({id,icon:I,label},i)=><button key={id} className={cx(focus===i&&'selected')}
        type="button" onClick={()=>set(i)} aria-pressed={focus===i}><I size={16}/>{label}{i===0&&<small>推荐</small>}</button>)}</div>
      <p>{track.why}</p><div className="scProof">
        <div><b>接着学什么</b><p>{track.tools}</p><div className="scRefs">{track.refs.map(id=><Ref key={id} id={id}/>)}</div></div>
        <div><b>作品集验收</b><p>{track.proof}</p>
          {track.template&&<Btn look="soft" icon={BookOpen} onClick={()=>goLab('mastery',track.template)}>{track.next}</Btn>}</div>
      </div>
    </section>
    <aside className="scEvidence"><b>为什么这样排 · 福州岗位样本</b>
      <p>瑞芯微的福州音频岗位提到 PyTorch 和数据验证，福州、上海的编译器岗位还看重 C++、Linux、量化与部署工具链。星网锐捷的福州算法岗位同时提到 Python、C/C++ 和多模态经验。岗位职责不同，这里按端侧就业目标排序，样本无法代表整个市场。</p>
      <div className="scRefs"><Ref id="jobs"/><Ref id="ruijie"/></div></aside>
  </div>
}

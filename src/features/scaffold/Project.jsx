import {useState} from 'react'
import {ArrowRight,CheckCircle2,Download,FileCode2,Play,Square} from 'lucide-react'
import {Btn,saveDownload} from '../../shared'
import {units} from '../../../content/scaffold.mjs'

function Summary({report:r,training}){
  const high=Math.max(...r.train_loss,0.01)
  return <div className="scSummary" data-testid="sc-report">
    <div className="scBanner"><CheckCircle2 size={18}/><strong>八个函数已连通</strong><span className="push"/>
      <Btn icon={Download} onClick={()=>saveDownload('cpu-summary.json',JSON.stringify(r,null,2),'application/json')}>下载摘要</Btn></div>
    <p>本机 CPU · 合成样本 · FP32 · 批大小 1 · 算子内 1 线程 · 种子 {r.seed}</p>
    <div className="scProof">
      <div><b>训练损失 · 每轮平均</b>
        <div className="scLoss">{r.train_loss.map((v,i)=><div key={i} title={'第 '+(i+1)+' 轮 '+v.toFixed(4)}>
          <i style={{height:(85*v/high)+'%'}}/><small>{i+1}</small></div>)}</div>
        <p>首轮 {r.train_loss[0].toFixed(4)} → 末轮 {r.train_loss.at(-1).toFixed(4)}。曲线反映拟合过程，泛化要看另一批样本。</p>
      </div>
      <div><b>验证集 · 分类正确数 / 样本数</b>
        {Object.entries({both:'两路在线',only_a:'只有 A',only_b:'只有 B'}).map(([id,text])=><div className="scEval" key={id}>
          <span>{text}</span><b>{r.validation[id].correct} / {r.validation[id].count}</b></div>)}
        <p>比较缺失组合。不同组样本很少，差异只用于理解流程。</p>
      </div>
    </div>
    <h3>同一权重，两个 CPU 后端</h3>
    <p>{r.checked_rows} 条样本 · 最大绝对误差 {r.max_abs_error.toExponential(2)} · 分类翻转 {r.class_flips} 次</p>
    <table><caption>单次调用耗时 · ms</caption>
      <thead><tr><th>后端</th><th>均值</th><th>P50</th><th>P95</th></tr></thead>
      <tbody>{[['pytorch','PyTorch'],['ort','ONNX Runtime']].map(([key,title])=><tr key={key}><th>{title}</th>
        {['mean_ms','p50_ms','p95_ms'].map(k=><td key={k}>{Number(r.timings[key][k]).toFixed(5)}</td>)}</tr>)}</tbody>
    </table>
    <p>预热 20 次，正式 200 次。仅包含输入就绪后的同步 CPU 调用和 Python 接口开销。换成板子、网络链路或其他负载需要重新测。后端版本为 torch {r.torch} 和 onnxruntime {r.ort}。</p>
    {training&&r.probe&&<details className="scWords" data-testid="probe-summary"><summary>第 22 天 · 加上预处理，还要花多久？</summary>
      <p>这里单独做一组 CPU 对照。72 条合成输入经特征和分数核验，分类翻转 {r.probe.class_flips} 次。每条路径预热 20 次，轮换顺序各测 432 次。</p>
      <table><caption>同一 ONNX Runtime 会话 · 毫秒</caption>
        <thead><tr><th>计时范围</th><th>P50</th><th>P95</th></tr></thead>
        <tbody>{[['prepared','已有特征'],['fresh','新建再填入'],['reuse','复用再填入']].map(([key,title])=>
          <tr key={key}><th>{title}</th>{['p50_ms','p95_ms'].map(k=>
            <td key={k}>{Number(r.probe.timings[key][k]).toFixed(5)}</td>)}</tr>)}</tbody>
      </table>
      <p>后两行从读数开始，到推理返回结束。同步 CPU 调用包含 Python 接口，不含加载、磁盘或网络。前一张表反复用同一条输入，不能跨表换算加速比。</p>
      <p>下载工程后用 edge_probe.py 留存原始样本，再重复两轮。复用只适用于这段串行处理，并发时要为不同请求隔离写入区。</p>
    </details>}
  </div>
}
export default function Project({state,open}){
  const {desk,busy,report,action,cancel}=state
  const left=desk.units.findIndex(r=>!r.passed)
  const [show,confirm]=useState(false)
  return <div className="scProject" data-testid="sc-project">
    <section>
      <div className="scTag">edge_starter / run.py</div>
      <h2>让八个函数一起工作</h2>
      <p>启动一个临时 CPU 进程，重新检查你的写法，再用合成样本训练、保存权重、导出 ONNX、对比输出并测量调用延迟。不会上传代码或使用导师额度。</p>
      <div className="scPlan">{units.map((u,i)=>
        <button type="button" key={u.id} disabled={Boolean(busy)} onClick={()=>open(i)}>
          <FileCode2 size={15}/><span>{u.file}</span><code>{u.id}()</code>
          {desk.units[i].passed?<CheckCircle2 size={15}/>:<ArrowRight size={14}/>}
        </button>)}</div>
      <div className="scProjectActions">
        {left>=0?<Btn look="primary" icon={ArrowRight} onClick={()=>open(left)}>继续第 {left+1} 节</Btn>
          :<Btn look="primary" data-testid="sc-integrate" busy={busy==='project'} disabled={!!busy||!desk.available} icon={Play} onClick={()=>action('project')}>{busy==='project'?'正在联调…':'运行我的工程'}</Btn>}
        {busy==='project'?<Btn icon={Square} onClick={cancel}>停止</Btn>:<Btn look="outline" icon={Download} data-testid="sc-download-own" busy={busy==='archive'} disabled={left>=0||!desk.canDownload||!!busy} onClick={()=>action('archive')}>下载我的工程</Btn>}
      </div>
      {left>=0&&<p>八节通过后解锁个人工程包。你可以提前下载下方参考工程，独立练习。</p>}
      {report&&<Summary report={report} training={!!state.project}/>}
    </section>
    <aside>
      <h3>运行环境</h3>
      <p>{desk.available?'已找到本机 Python。每次测试都会实际加载 CPU 依赖。':desk.disabled?'协作预览未开启 Python 进程。回到个人版后可以运行测试。':'需要独立的 Python 3.12 环境。按下方说明配置后刷新本页。'}</p>
      <p>练习区只解释本节允许的函数语句，按你的写法调用 PyTorch 或 NumPy。训练和部署使用固定小数据集。文件、终端和自由 Python 编程请在自己的工程里操作。</p>
      <details className="scWords" open={!desk.available&&!desk.disabled}><summary>安装依赖与排错</summary>
        <p>在 EdgeLab 根目录打开 PowerShell。以下命令新建专用虚拟环境，安装依赖需要联网。已有可用环境时请跳过。</p>
        <pre>{String.raw`py -3.12 -m venv .local\tools\torch-cpu
.\.local\tools\torch-cpu\Scripts\python.exe -m pip install -r examples\edge_starter\requirements.txt`}</pre>
        <p>也可以将 EDGELAB_TORCH_PYTHON 指向已有解释器后重启服务。其他平台需要匹配架构和 Python 版本的包。</p>
      </details>
      <h3>带到 VS Code</h3>
      <p>解压后打开 edge_starter 文件夹，按 README.md 配置解释器。先跑测试，再从命令行启动训练。</p>
      <pre>python -m unittest -v{'\n'}python run.py --epochs 8 --seed 23</pre>
      {desk.canDownload&&!show&&<Btn look="outline" icon={Download} disabled={!!busy} data-testid="sc-sample" onClick={()=>confirm(true)}>下载参考工程</Btn>}
      {show&&<div className="scReveal"><p>包含全部参考答案。不会自动填入练习或标记通过。</p>
        <Btn look="soft" busy={busy==='sample'} disabled={!!busy} data-testid="sc-sample-confirm" onClick={()=>action('sample')}>下载 ZIP</Btn>
        <Btn onClick={()=>confirm(false)}>收起</Btn></div>}
      <details className="scWords"><summary>阅读工程说明</summary><pre className="scReadme">{desk.readme}</pre></details>
    </aside>
  </div>
}

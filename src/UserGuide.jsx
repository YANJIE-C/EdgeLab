import {useMemo,useState} from 'react'
import {
  ArrowRight,BarChart3,BookOpen,BriefcaseBusiness,Code2,Columns2,Compass,
  FileCode2,FlaskConical,FolderKanban,Gauge,Keyboard,Lightbulb,Rocket,Search,
  Server,Settings,Sparkles,X
} from 'lucide-react'
import {useNavigation} from './contexts'
import {Btn,cx,Modal} from './shared'

const SHORTCUTS=[
  ['Ctrl + Enter','实训台运行代码 / 导师与 AI 输入框发送'],
  ['Ctrl + S','保存当前练习、代码库或实验台远程/本机文件'],
  ['Ctrl + K','全局搜索课程、语法、源码、文件、论文与笔记'],
  ['Ctrl + B','实训台展开或收起左侧课程目录'],
  ['Ctrl + I','实训台展开或收起右侧导师 / 语法速查抽屉'],
  ['Ctrl + Space','Monaco 编辑器内触发代码补全'],
  ['Ctrl + F','代码区页内查找'],
  ['Alt + 1 … 6','快速切换六大工作区（实训/源码/实验/论文/面试/代码库）'],
  ['F1','随时打开本使用教程与快捷键说明'],
  ['Esc','关闭弹窗、退出聚焦或收起浮窗/抽屉']
]

const CHAPTERS=[
  {
    id:'quickstart',
    title:'快速上手（3 分钟闭环）',
    short:'快速上手',
    badge:'新手必看',
    Icon:Rocket,
    tagline:'第一次打开 EdgeLab？按这 4 步就能跑通「建方向 → 做实训 / 读论文 → 跑实验 → 出图复盘」全闭环。',
    steps:[
      {title:'明确你的研究方向与项目',detail:'点左侧栏「指南针」图标，直接使用默认项目，或点「新建项目」输入你的任意工科方向（如物理引导深度学习、SLAM、嵌入式等）。新项目默认完全干净隔离，不会混入其他方向的课程。'},
      {title:'用本机 Codex / Gemini 一键生成四件套',detail:'在项目工作台右侧勾选「自动写入页面」，点「AI 建新项目全套」或「重构当前项目全套」，模型回复后会自动把阶段计划、完整实验计划、源码精读和面试题库写入页面并同步到全站。'},
      {title:'双屏并行：边读论文边跑实验',detail:'点左侧栏「双栏分屏」图标，可把「论文库」和「多项目实验台」拆成两个独立窗口分别拖到两块屏幕，进度、主题和字体实时同步。'},
      {title:'实验记录 → 自动出图 → 面试沉淀',detail:'在实验台终端运行实验后点「记入本次实验」，去「实验分析与对比」勾选多条记录一键出图，最后到「面试训练」用 90 秒计时把核心结论讲透。'}
    ],
    highlights:[
      '零外置软件也能用：内置 WASM Clang C++17 编译器和 Monaco 编辑器，不装 VS Code、Zotero 或 GPU 驱动照样跑通实训与本机实验。',
      '所有个人数据全部保存在本机（浏览器与 .local/ 目录），无任何云端上传。'
    ],
    pitfalls:[
      '切换到一个刚建好的新项目时，如果「实训台 / 源码精读 / 面试训练」显示空白是正常隔离设计——点页面上的「AI 一键生成」或切到「内置参考」即可查看示例。',
      '命令行执行 npm run doctor 可在 1 秒内自检 Node、VS Code 插件、Zotero、Codex/Gemini 和 SSH 状态。'
    ],
    action:{label:'打开多项目与研究方向工作台',run:nav=>nav.openModal('blueprint')}
  },
  {
    id:'blueprint',
    title:'多项目研究方向与全站联动（指南针）',
    short:'多项目与规划',
    badge:'总控中心',
    Icon:Compass,
    tagline:'一个软件同时管理多个不同工科方向的项目，并作为全站 6 大工作区的切换与内容生成中枢。',
    steps:[
      {title:'步骤 1：新建或切换独立项目',detail:'在最左侧「全部项目」栏点「新建项目」，选「空白自定义方向」或 7 套工科模板之一，输入项目名称即可独立建项，旧项目完好保留。'},
      {title:'步骤 2：右侧 AI 生成并自动写入页面',detail:'右侧连接你本机已登录的 Codex 与 Gemini（默认勾选「自动写入页面」）。点「AI 建新项目全套」可生成完整四件套；点「生成并添加实训题」会自动用本地 Clang 核验用例并一键加入实训台。'},
      {title:'步骤 3：中间 6 栏完整增删改查',detail:'「方向画像 / 实验计划 / 阶段任务 / 源码精读 / 面试题库 / 实训题」6 个标签页均支持新增、行内编辑、删除、搜索过滤与上下调序。'},
      {title:'步骤 4：一键跳转对应工作区',detail:'任意修改都会即时同步：实验计划的「运行」直达实验台终端，源码与面试题即时出现在对应工作区，所有 AI 自动写入均支持一键「撤销」。'}
    ],
    highlights:[
      '目标导向、计划周期（周数）、每日投入时长（分钟）全部支持自由输入自定义数字。',
      '支持「导入 JSON」直接粘贴外部生成好的 edgelab-project / edgelab-lesson JSON 或 Markdown 清单。'
    ],
    pitfalls:[
      '如果不想 AI 回复直接覆盖原内容，取消勾选「自动写入页面」，回复后点击提示条上的「新建为独立项目」或「仅追加」即可。'
    ],
    action:{label:'立即打开方向与规划工作台',run:nav=>nav.openModal('blueprint')}
  },
  {
    id:'workbench',
    title:'实训台（Alt + 1）',
    short:'实训台',
    badge:'Alt+1',
    Icon:Code2,
    tagline:'专为补齐 C++17 与工科底层编码能力设计的四段式互动实训台，内置本地编译评测与渐进提示。',
    steps:[
      {title:'选择「本项目」或「内置参考课」',detail:'左侧目录顶部可随时切换研究项目。新项目默认停留在「本项目」干净视图，点击「内置参考课」可随时刷 C++17 回炉与端侧实战课程。'},
      {title:'按四段式节奏学透每个知识点',detail:'依次浏览「任务与推演（先看问题）→ 原理与边界（为何需要/适用边界）→ 对照与判断（手算对比）→ 迁移与面试（工程表达）」。'},
      {title:'编写、运行与渐进式纠错',detail:'在右侧 Monaco 编辑器中修改 TODO，按 Ctrl + Enter 用内置 WASM Clang 编译并运行全部测试；卡住时可逐级展开 L1/L2/L3 提示或点 Ctrl + I 唤出右侧导师与语法速查。'},
      {title:'趁热默写与自建新题',detail:'通过后可点「独立默写」检验真正掌握度；点顶部「加课」或在方向工作台可让 AI 生成并通过本地 Clang 核验的自定义 C++17 题目（自建题支持随时删除）。'}
    ],
    highlights:[
      '左侧底部「自由练习」提供独立 C++17 沙盒（支持标准输入），随时验证小段算法代码。',
      '已装 VS Code 时可点编辑器右上「VS Code」在外部用你全部本地插件编辑，保存自动回传。'
    ],
    pitfalls:[
      'WASM 沙盒单次运行限时 2 秒、64 MiB 内存，不支持文件/网络 I/O；需要跑真实 Python/CUDA/大工程请使用「多项目实验台」。'
    ],
    action:{label:'前往实训台',run:nav=>nav.go('learn')}
  },
  {
    id:'source',
    title:'源码精读（Alt + 2）',
    short:'源码精读',
    badge:'Alt+2',
    Icon:BookOpen,
    tagline:'左目录 + 中代码高亮 + 右分步导读与思考题，跟随当前研究项目自动切换对应源码。',
    steps:[
      {title:'跟随项目自动切换源码',detail:'切换到包含源码的新项目时，页面会自动加载该项目专属源码与分段导读；点左上「本项目 / 内置参考」可随时对照内置 128 行 CUDA 源码。'},
      {title:'页内增删改查项目源码',detail:'点左上「+」新增一份核心源码（支持 C++/Python/CUDA 等），或点「编辑 / 删除」维护导读小节、思考题与参考解答。'},
      {title:'划选代码弹出精炼解读条 + 侧栏导师精讲',detail:'在代码区拖选任意几行，选区旁会自动弹出浮动菜单：可选 ChatGPT（聊天模式）/ Gemini（反重力）/ Codex，点「什么意思 / 怎么用」或「基本语法」直接在右侧边栏打开「导师精讲」（不弹遮挡弹窗），用 120–180 字精炼讲清含义、基本语法和最小示例；也可点「转练习」生成手算题。'},
      {title:'逐节记笔记与聚焦模式',detail:'切到右侧「源码笔记」记录自己的理解（自动按项目与行号归档）；点右上角全屏图标可隐藏左右栏专注读长代码。'}
    ],
    highlights:[
      '中间与右侧分隔线支持鼠标拖动调宽，双击分隔线恢复默认比例。',
      '每节下方「想一想」自带折叠参考答案，先猜后核对记忆最牢。'
    ],
    pitfalls:[
      '如果新项目刚建好还没有源码，页面会展示干净空态——点「AI 一键生成本项目四件套」或「手动新增源码精读」即可填充。'
    ],
    action:{label:'前往源码精读',run:nav=>nav.go('source')}
  },
  {
    id:'bench',
    title:'多项目实验台（Alt + 3 · 实验台）',
    short:'多项目实验台',
    badge:'核心科研台',
    Icon:Server,
    tagline:'全屏类 VS Code 本地与远程 SSH 实验开发台：文件树、多标签编辑、实时终端、一键免密与桌面运维集成。',
    steps:[
      {title:'本机模式：打开文件夹与新建文件/目录',detail:'切到「本机」，点「打开文件夹」弹出 Windows 原生目录框选择任意项目文件夹；资源管理器顶部支持「新建文件」「新建文件夹」「显示/隐藏 .* 文件」，悬停文件夹点 ↗ 可进入子目录。'},
      {title:'远程 SSH：任意服务器 + 一次性密码自动免密',detail:'切到「远程 SSH」，可下拉选择 ~/.ssh/config 别名，或点「+ 服务器」填入任意 IP/用户名/端口（留空沿用 config）与一次密码，勾选「连接时自动写入本机 SSH 公钥」，自动生成/写入公钥验证免密后即刻清除密码。'},
      {title:'桌面运维工作站集成（可选）',detail:'如果本机装有兼容桌面运维工具（.lnk），EdgeLab 会自动集成全部工作站（如 L20 / 4090 / 4070 SUPER / 3060），自动进入对应项目目录、使用 DPAPI 加密凭据与指定 GPU，并提供「桌面运维」快捷菜单一键开监控与 VS Code。'},
      {title:'四栏自由折叠 + 运行实验计划',detail:'编辑器标签栏右侧的四个面板图标可随时收起/展开「上栏 / 左栏 / 下栏 / 右栏」获得超大视野；左侧「实验计划」点 ▶ 直接把预设命令载入终端开跑，跑完点「记入本次实验」并交给右侧 AI 生成图表与报告。'}
    ],
    highlights:[
      '采用类 VS Code 单目录按需懒加载，完整显示文件夹与符号链接，不再被 .conda 等深层目录截断。',
      '支持一键「断开连接」彻底清空会话凭据与文件树，切换项目时也会自动隔离断开。'
    ],
    pitfalls:[
      '遇到实验室内网重装系统报 Host key changed 时，在提示条直接点「允许新指纹并重连」即可。',
      '远程文件读写依赖服务器已安装 python3（绝大多数 Linux/GPU 服务器均默认自带）。'
    ],
    action:{label:'立即进入多项目实验台',run:nav=>nav.goLab('bench')}
  },
  {
    id:'mastery',
    title:'异构边端推理高手训练营（Alt + 3 · 异构加速营）',
    short:'异构加速营',
    badge:'高手进阶',
    Icon:Gauge,
    tagline:'专为端侧轻量化推理与云边协同科研打造的四大实战模块：Roofline 性能破案、真卡阶梯打榜、云边切分评测与工业扩展脚手架。',
    steps:[
      {title:'Roofline 模型 + Profiler 破案诊断门',detail:'选择 L20 / 4090 / 4070Ti / 3060 / Jetson Orin / 树莓派 5 硬件曲线，粘贴 PyTorch Profiler、trtexec、nsys 或 CSV 日志自动拆解耗时；必须先独立提交瓶颈类型和手算理论下界，再解锁专业评分、归档记忆与导师深入剖析。'},
      {title:'真卡阶梯式性能打榜（Lv1 → Lv4）',detail:'内置 Batch=1 GEMV、Fused LayerNorm+GELU、CUDA Graph 重放、双流异步流水线 4 道真卡压测挑战，一键把 Python/CUDA 脚手架写入实验台真卡跑分，输入实测 P50 与有效带宽解锁 Lv1–Lv4 徽章。'},
      {title:'云边切分 × 带宽 × 压缩率联合评测',detail:'交互式调节边缘/云端硬件、无线带宽 (2–400 Mbps)、RTT 与特征压缩倍率，自定义各层 FLOPs/访存/激活 KB，实时输出最优时延与最低能耗切分点，并支持一键导出 IEEE TMC LaTeX 消融表或同步到项目图表。'},
      {title:'工业级框架扩展脚手架（一键写入实验台 / 源码精读）',detail:'提供 PyTorch C++/CUDA Extension (pybind11 + ATen)、ONNX → TensorRT + CUDA Graph、Nsight Roofline 采集脚本，一键写入实验台真机编译或加入当前项目的源码精读。'}
    ],
    highlights:[
      '所有分析结论与打榜记录均可一键写入当前项目的 MEMORY.md，后续跟导师讨论时自动记得你的硬件实测边界。',
      '多屏启动器支持直接以 #lab/mastery 在副屏独立打开异构加速营。'
    ],
    pitfalls:[
      '诊断门刻意隐藏答案直到你提交判断，目的是练出看一眼 Profiler 就能口算理论下界的系统直觉。'
    ],
    action:{label:'立即进入异构加速营',run:nav=>nav.goLab('mastery')}
  },
  {
    id:'analysis',
    title:'实验分析与记录（Alt + 3 · 分析 / 记录）',
    short:'实验分析与记录',
    badge:'对比出图',
    Icon:BarChart3,
    tagline:'按当前研究项目集中管理实验记录、多组指标可视化对比，并由 AI 直接重构图表与设计下一轮消融实验。',
    steps:[
      {title:'收集本项目的实验记录',detail:'来源有三种：① 在「实验台」终端运行后点「记入本次实验」；② 在「实验分析与对比」点「新增记录」手动录入或粘贴 `指标: 数值` / CSV；③ 从「记录实验」页导入 CSV 后点「写入当前项目」。'},
      {title:'自由勾选多条记录一键对比出图',detail:'在左侧「当前项目实验记录」中勾选 1 条或多条记录，点「对比所选记录」自动提取同名指标画成交互式柱状图/折线图，支持导出 SVG 矢量图和 CSV 表格，也支持对记录编辑与删除。'},
      {title:'右侧 AI 直接重构图表与设计消融实验',detail:'勾选想分析的记录，在右侧点「重构对比图」（自动刷新左侧图表）、「设计消融实验」（自动写入本项目实验计划供实验台一键运行）或「实验分析报告」（可存为项目报告或导出 .md）。'},
      {title:'设备测量与四层显存口径（记录实验 / GPU 设备）',detail:'「记录实验」页支持导入两组延迟样本自动计算 P50/P95/P99 分位数与逐窗配对核对；「GPU 设备」页可查看实验室显卡状态。'}
    ],
    highlights:[
      '在实验室标题栏下拉框可直接切换不同项目，新项目自动隐藏无关的端侧演示图表，保持界面清爽。'
    ],
    pitfalls:[
      'AI 重构图表时严格只采用你记录中存在的真实数值，不编造数据；若终端日志格式不规范，手动把核心指标写成 `NSE: 0.89` 形式识别率最高。'
    ],
    action:{label:'前往项目实验分析与对比',run:nav=>nav.goLab('analysis')}
  },
  {
    id:'papers',
    title:'论文库与划词即译（Alt + 4）',
    short:'论文库',
    badge:'Alt+4',
    Icon:FileCode2,
    tagline:'双栏/三栏科研文献阅读台：支持本地书架与 Zotero 7 深度联动，划词即出可拖动缩放的宋体译文浮窗。',
    steps:[
      {title:'无 Zotero 也能直接读，有 Zotero 自动联动',detail:'未安装 Zotero 时可使用本地书架与示例文库；已装 Zotero 7 时，在 Zotero 设置→高级中勾选「允许本机其他应用通信」，并安装仓库内置的 plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi 即可同步全部分类、PDF 与批注。'},
      {title:'开启「划词即译」+ 自动去边栏行号',detail:'打开 PDF 后，开启划词即译开关：鼠标拖选任意英文段落即自动弹出宋体译文浮窗，且内置清洗器会自动过滤 IEEE / ICME 审稿稿两侧的 1, 2, 3… 行号，不干扰翻译结果。'},
      {title:'自由拖动与缩放译文浮窗',detail:'按住浮窗标题栏可拖到屏幕任意角落不遮挡正文，拖动右下角可自由调整窗口宽高；点击浮窗内按钮可一键「记笔记」或「请导师讲」。'},
      {title:'双屏对照读论文',detail:'配合左侧「多屏 / 多窗口打开」，把论文库放在一块屏幕，另一块屏幕开实验台复现公式和代码。'}
    ],
    highlights:[
      '在「Aa 全局字体」面板中，默认保持论文译文为宋体（同时同步你的全局字号和字重），也可随时勾选「译文跟随全局字体」。',
      '支持在 Zotero 中额外安装开源插件 Translate for Zotero 获得更多在线翻译引擎，同时内置本机离线翻译兜底。'
    ],
    pitfalls:[
      '若论文库显示 Zotero 离线，请先确认 Zotero 7 客户端已启动且本地 API 开关已勾选，再点刷新。'
    ],
    action:{label:'前往论文库',run:nav=>nav.go('papers')}
  },
  {
    id:'interview_files',
    title:'面试训练 & 代码库（Alt + 5 / Alt + 6）',
    short:'面试与代码库',
    badge:'Alt+5 / 6',
    Icon:BriefcaseBusiness,
    tagline:'按当前研究方向打磨 90 秒项目口述与技术追问，并在独立代码库管理你的个人复现脚本。',
    steps:[
      {title:'面试训练：跟随当前项目的 90 秒模拟答辩',detail:'切换到自定义项目时自动展示本项目专属面试题；点右上计时器倒数 90 秒，在草稿区写下要点后点「对照要点」自查覆盖项，或点「导师追问」让 AI 扮演面试官深挖。'},
      {title:'页内增删改查面试题 & 导出复盘',detail:'点左侧「+」或题目卡片右上「编辑 / 删除」随时维护项目面试题；练习完毕点「导出面试复盘」生成结构化 Markdown。'},
      {title:'代码库（Alt + 6）：管理本机代码文件',detail:'独立管理你的练习源码与自定义脚本，支持搜索、本地编译、查看历史版本 diff、下载以及一键在 VS Code 中打开编辑。'}
    ],
    highlights:[
      '面试训练右上「智能抽题」会优先抽取你标记为「还需再练」或未作答的高价值题目。'
    ],
    pitfalls:[
      '面试自查清单仅检查是否提及关键词，真正的技术严谨性建议点「导师追问」核对逻辑漏洞。'
    ],
    action:{label:'前往面试训练',run:nav=>nav.go('interview')}
  },
  {
    id:'power_tools',
    title:'多屏并行、全局排版、AI 模型与快捷键',
    short:'效率工具与快捷键',
    badge:'效率秘籍',
    Icon:Columns2,
    tagline:'掌握左侧工具栏的 5 个隐藏效率神器，打造完全符合你个人习惯的科研工作环境。',
    steps:[
      {title:'双屏 / 多屏多窗口并行（双栏分屏图标）',detail:'点左侧工具栏分屏图标，选「独立窗口（适合拖到副屏）」或「新标签页」，一键同时打开论文库 + 实验台（或点「再开当前页」同时开两篇论文或两台服务器），支持开 2 个、3 个甚至更多页面。'},
      {title:'全局字体、字号与粗细（Aa 图标）',detail:'点击 Aa 打开实时浮窗，自由选择思源黑体 / 思源宋体 / 华文中宋 / 宋体 / 微软雅黑或输入任意本机已装字体名，支持 85%–130% 缩放与 5 档字重（实时同步到全站正文与 Monaco 代码区）。'},
      {title:'白红 / 黑蓝双主题切换（太阳 / 月亮图标）',detail:'白天清爽白红配色、夜间护眼黑蓝配色，全站面板、图表、编辑器与图标同步切换。'},
      {title:'个性化设置（齿轮）：AI 分角色选模型、VS Code 插件与桌面快捷方式',detail:'在设置中可分别为「学习导师」「方向与计划重构」「实验报告与可视化」指定默认使用 ChatGPT（聊天模式）、Codex 还是 Gemini（反重力）及具体模型；支持一键「生成桌面快捷方式」（Windows/macOS/Linux 通用），也可进入「VS Code 本地插件」一键安装/同步 ~/.vscode/extensions 里的全部推荐插件。'}
    ],
    highlights:[
      '所有全局设置（主题、字体、AI 角色分配、多项目数据）通过本地存储跨多窗口实时同步。'
    ],
    pitfalls:[
      '首次使用「独立窗口」如果被浏览器右上角拦截弹窗，点击允许本机 127.0.0.1 弹窗，或直接切为「浏览器新标签页」即可。'
    ],
    action:{label:'打开个性化设置',run:nav=>nav.openModal('settings')},
    showShortcuts:true
  }
]

export default function UserGuide({close,initialChapter='quickstart'}){
  const nav=useNavigation()
  const [activeId,setActiveId]=useState(initialChapter)
  const [query,setQuery]=useState('')

  const q=query.trim().toLowerCase()
  const filtered=useMemo(()=>{
    if(!q)return CHAPTERS
    return CHAPTERS.filter(ch=>{
      const hay=[
        ch.title,ch.short,ch.tagline,
        ...ch.steps.flatMap(s=>[s.title,s.detail]),
        ...ch.highlights,
        ...ch.pitfalls,
        ...(ch.showShortcuts?SHORTCUTS.flat():[])
      ].join(' ').toLowerCase()
      return hay.includes(q)
    })
  },[q])

  const chapter=filtered.find(c=>c.id===activeId)||filtered[0]||CHAPTERS[0]
  const curIdx=CHAPTERS.findIndex(c=>c.id===chapter.id)
  const prevCh=curIdx>0?CHAPTERS[curIdx-1]:null
  const nextCh=curIdx>=0&&curIdx<CHAPTERS.length-1?CHAPTERS[curIdx+1]:null
  const Icon=chapter.Icon

  const jump=()=>{
    if(!chapter.action?.run)return
    close()
    chapter.action.run(nav)
  }

  return <Modal width="1060px" title="EdgeLab 使用教程 · 全组件操作指南" icon={BookOpen} onClose={close} foot={<>
    {prevCh&&<Btn look="outline" onClick={()=>setActiveId(prevCh.id)}>上一章：{prevCh.short}</Btn>}
    {nextCh&&<Btn look="outline" onClick={()=>setActiveId(nextCh.id)}>下一章：{nextCh.short}</Btn>}
    <div className="push"/>
    {chapter.action&&<Btn data-testid="guide-jump-btn" look="soft" icon={ArrowRight} onClick={jump}>{chapter.action.label}</Btn>}
    <Btn look="primary" onClick={close}>我知道了</Btn>
  </>}>
    <div className="ugShell" data-testid="user-guide-modal">
      {/* Left Navigation + Search */}
      <aside className="ugNav">
        <label className="ugSearch">
          <Search size={14}/>
          <input data-testid="guide-search" type="search" placeholder="搜索功能：SSH、免密、多屏、划词…" value={query} onChange={e=>setQuery(e.target.value)}/>
          {query&&<button type="button" aria-label="清空搜索" onClick={()=>setQuery('')}><X size={13}/></button>}
        </label>

        <div className="ugNavList scroll" role="tablist" aria-label="教程章节">
          {filtered.length?filtered.map((ch,idx)=>{
            const ChIcon=ch.Icon
            const active=ch.id===chapter.id
            return <button key={ch.id} type="button" role="tab" data-testid={'guide-tab-'+ch.id}
              aria-selected={active} className={cx('ugNavItem',active&&'active')}
              onClick={()=>setActiveId(ch.id)}>
              <ChIcon size={15}/>
              <span className="ugNavText">
                <b>{idx+1}. {ch.short}</b>
                <small>{ch.badge}</small>
              </span>
            </button>
          }):<div className="ugNoMatch">未找到包含「{query}」的教程内容。</div>}
        </div>

        <div className="ugQuickFoot">
          <button type="button" onClick={()=>{setQuery('');setActiveId('power_tools')}}>
            <Keyboard size={14}/><span>查看全部快捷键</span>
          </button>
          <button type="button" onClick={()=>{close();nav.openModal('settings')}}>
            <Settings size={14}/><span>打开个性化设置</span>
          </button>
        </div>
      </aside>

      {/* Right Chapter Detail */}
      <article className="ugBody scroll" data-testid="guide-content">
        <header className="ugHero">
          <div className="ugHeroIcon"><Icon size={22}/></div>
          <div className="ugHeroMeta">
            <div className="row">
              <h2>{chapter.title}</h2>
              <span className="ugBadge">{chapter.badge}</span>
            </div>
            <p>{chapter.tagline}</p>
          </div>
        </header>

        <section className="ugSection">
          <h3><FolderKanban size={15}/>标准操作步骤</h3>
          <ol className="ugStepList">
            {chapter.steps.map((st,i)=><li key={st.title}>
              <span className="ugStepNum">{i+1}</span>
              <div>
                <b>{st.title}</b>
                <p>{st.detail}</p>
              </div>
            </li>)}
          </ol>
        </section>

        <div className="ugTwoCol">
          <section className="ugCard good">
            <h4><Sparkles size={14}/>实用技巧与亮点</h4>
            <ul>{chapter.highlights.map(t=><li key={t}>{t}</li>)}</ul>
          </section>
          <section className="ugCard tip">
            <h4><Lightbulb size={14}/>常见问题与避坑</h4>
            <ul>{chapter.pitfalls.map(t=><li key={t}>{t}</li>)}</ul>
          </section>
        </div>

        {chapter.showShortcuts&&<section className="ugSection">
          <h3><Keyboard size={15}/>全局快捷键速查表</h3>
          <div className="keyList">
            {SHORTCUTS.map(([k,v])=><div key={k}><span>{v}</span><kbd>{k}</kbd></div>)}
          </div>
        </section>}

        {chapter.action&&<div className="ugCtaBar">
          <span>边看边用学得最快：</span>
          <Btn look="primary" icon={FlaskConical} onClick={jump}>{chapter.action.label}</Btn>
        </div>}
      </article>
    </div>
  </Modal>
}

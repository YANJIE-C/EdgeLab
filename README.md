# EdgeLab · 多方向实训台

**想用自己的方向？** 完成安装后双击 [Start-Blank.cmd](Start-Blank.cmd)，或在分步学习页选择 **工具 → 从空白开始**。只填项目名，就能从零添加任务和资料。还可以继续已有项目。切换启动方式会保留原有内容。[了解启动设置和存储位置](docs/START_EMPTY.md)。

**想学工程脚手架？** 打开 **课程目录 → 脚手架** 或实训台左下角的 **脚手架**。七个方向各有入门和进阶，涵盖 PyTorch、uv、scikit-learn、ONNX Runtime、FastAPI、板端 C++ 与 CUDA / Triton。每节配练习、可运行示例和 GitHub 选读。[查看 22 个章节、安装方法与可下载的综合项目](docs/TOOLKIT.md)。

## 跟着端侧示例练习

打开 EdgeLab，先做一个小练习。点一下传感器 B，观察失联会改变哪两格，再用 Python 修改一行代码。也可以打开 **课程目录 → C++ 基础**，从为什么 5 除以 2 会得到 2 开始。

每节按 **看例子 → 动手写 → 换题验证** 进行。八个 PyTorch 函数会拼成一份能训练、导出 ONNX、比较推理结果的[小工程](examples/edge_starter/README.md)。[阅读入门说明和本机环境配置](docs/GUIDED_STUDY.md)。

原有工作区在 **工具** 里。完整实训台、论文库、代码库、源码精读、面试训练和实验台仍可独立使用。

**工具 → 完整实训台 → 项目 → 30 天端侧推理实战** 是一个独立项目。每天约两小时，先用电脑练习，从两路读数开始，最后交付有输入检查、C++ 对照、实测记录和离线协同模拟的工程。原启动页和已有项目保留。[查看项目的任务、保存和复测方式](docs/EDGE30.md)。

---

## 从一篇论文开始

在 **工具 → 论文库 → X-Ray 精读** 选取本地 PDF 或 Zotero 附件。先核对文字和页码，预览后分别向 Codex 或 Gemini 提问。读完可以逐节对照推导，跳回原文，写入笔记或转成一道练习。参见 [精读、对读和发送范围](docs/PAPER_XRAY.md) 与 [上游技能许可](plugins/nature-skills/ORIGIN.md)。

## 没有 VS Code / Zotero / Codex / GPU 也能用吗？

安装项目依赖后，使用内置 Monaco 编辑器和 WASM Clang 就能进行 C++17 实训。PyTorch 代码测试另需兼容的 Python 环境。VS Code、Zotero、双导师与远程设备按需配置。

| 使用档位 | 需要安装的软件 | 可用能力 |
| --- | --- | --- |
| **🟢 零门槛精简版（默认）** | 仅 **Node.js >= 20**（无需 g++/MSVC/VS Code/Zotero/GPU） | 全部 6 大工作区、内置 C++17 编译评测与渐进提示、内置 Monaco 编辑器、本机多项目实验台（打开/新建文件夹 + 终端 + SVG/CSV 图表）、本地书架与示例论文阅读、离线翻译、多屏多窗口并行、全局字体/主题调节 |
| **🔵 + VS Code（可选）** | VS Code + 内置推荐插件包 | 外部打开代码、本地 `~/.vscode/extensions` 插件双向同步、一键补装 C++/CMake/clangd/Python/Remote-SSH 插件 |
| **🟣 + Zotero 7（可选）** | Zotero 7 + 内置 `EdgeLab-for-Zotero-1.2.1.xpi` | 完整个人文献库分类同步、PDF 批注双向联动、自动清理 IEEE/ICME 边栏行号、可拖动缩放的**宋体划词即译浮窗** |
| **🟠 + Codex / Gemini（可选）** | 本机 Codex（桌面端或 VS Code 插件）和/或 Gemini（Antigravity CLI） | 全站 AI 导师问答、按任意工科方向重构学习计划与生成新题、实验日志一键生成结构化报告与可视化图表 |
| **🔴 + 远程 SSH / GPU（可选）** | OpenSSH（Windows 11/macOS/Linux 通常自带） | 远程 Linux/GPU 服务器懒加载文件树、在线编辑保存、一次性密码自动配置公钥免密、实时流式终端、可选桌面运维工作站一键集成 |

---

## 一键部署指南（两种方式任选）

### ⚡ 方式一：一条命令一键部署

#### 1. Windows（PowerShell 5.1 / 7 通用）

**① 极速精简开箱版（零多余软件，自动检测 Node.js、克隆、构建、生成桌面快捷方式并启动）：**
```powershell
irm https://raw.githubusercontent.com/YANJIE-C/EdgeLab/main/scripts/setup.ps1 | iex
```

**② 完全体一键部署（含 VS Code + 内置推荐插件 + Zotero 7 + 桥接插件指引 + Gemini 官方签名 CLI + 桌面快捷方式）：**
```powershell
git clone https://github.com/YANJIE-C/EdgeLab.git
cd EdgeLab
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\setup.ps1 -Full
```
> 也可以按需组合开关：`-WithVSCode`、`-WithZotero`、`-WithGemini`、`-NoShortcut`、`-NoStart`、`-DryRun`。  
> 一键部署默认自动生成桌面快捷方式（`EdgeLab.lnk`）；如果是手动克隆，也可以随时双击根目录 [`Create-Shortcut.cmd`](Create-Shortcut.cmd) 或在软件内 **个性化设置 → 生成桌面快捷方式** 一键生成。以后双击桌面快捷方式或 [`EdgeLab.cmd`](EdgeLab.cmd) 即可秒开 `http://127.0.0.1:17640/`，双击 [`Stop-EdgeLab.cmd`](Stop-EdgeLab.cmd) 停止。

#### 2. macOS / Linux

**① 极速精简开箱版：**
```bash
curl -fsSL https://raw.githubusercontent.com/YANJIE-C/EdgeLab/main/scripts/setup.sh | bash
```

**② 完全体一键部署（同步 VS Code 推荐插件 + Zotero 桥接指引）：**
```bash
git clone https://github.com/YANJIE-C/EdgeLab.git
cd EdgeLab
bash scripts/setup.sh --full
```

#### 3. 随时自检环境（人机通用）
```bash
npm run doctor          # 人类可读的逐项状态与修复提示
npm run doctor -- --json # 给 Codex / Gemini / 脚本使用的 JSON 诊断
```

---

### 🤖 方式二：发给 Codex / Gemini 的「一键部署完全体」Prompt

如果你本机已经装有 **Codex**（OpenAI Codex 桌面端 / VS Code `openai.chatgpt`）、**Antigravity** 或 **Gemini CLI**，直接把下面整段 Prompt **复制发给它**，它会帮你全自动体检、安装并部署完全体（更多变体如「精简版 Prompt」「按我的研究方向定制 Prompt」见 [`docs/ONE_CLICK_DEPLOY_PROMPT.md`](docs/ONE_CLICK_DEPLOY_PROMPT.md)）：

```text
请帮我在当前电脑上一键部署完全体版本的 EdgeLab（开源仓库：https://github.com/YANJIE-C/EdgeLab.git）。

请按以下顺序执行，并在安装系统软件或需要我账号登录时先提示确认：
1. 环境体检：检查当前系统、Git、Node.js (>=20)、pnpm/npm、VS Code、Zotero 7、OpenSSH、Codex 与 Gemini (Antigravity CLI agy)，先给我列出「已有 / 缺失」清单并确认要安装的可选组件。
2. 克隆与核心构建：克隆仓库（如已在目录内则跳过），安装依赖（优先 pnpm install --frozen-lockfile --ignore-scripts，无 pnpm 则 npm install --ignore-scripts）并运行 npm run build（已内置 WASM C++17 编译器与 Monaco）。
3. 部署完全体生态（可直接调用仓库内置 scripts/setup.ps1 -Full -NoStart 或 scripts/setup.sh --full --no-start）：
   - VS Code：如同意则安装并同步 .vscode/extensions.json 内置推荐插件（含 C++、CMake、clangd、Python、Remote-SSH、openai.chatgpt）；
   - Zotero 7：如同意则安装，并定位仓库内置桥接插件 plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi，给我清晰 3 步启用指引（开启本地通信 -> 安装 .xpi -> 可选安装 Translate for Zotero）；
   - AI 导师接入：检测到 Codex 时运行 node tools/mentor-setup.mjs --codex；Windows 上运行 tools/install-agy.ps1 安装官方签名的 Antigravity CLI 到 .local/tools/agy，并指导我登录与关联 --gemini。
4. 验收与启动：运行 npm run doctor 核对状态，启动 EdgeLab（默认 http://127.0.0.1:17640/）并检查 /health 就绪；严禁读取或上传我本机的 SSH 私钥、密码或私人论文文件。
5. 完成后给我一份简洁的组件状态表、启动地址和日常使用速览。
```

---

## 核心功能一览

- **六大集成工作区（`Alt + 1…6`）**：
  1. **实训台**：原理讲解 + 交互推演 + Monaco 代码编辑 + 内置 Clang/WASI C++17 编译评测 + 渐进提示 + 趁热默写。
  2. **源码精读**：逐段导读、行号定位、关联笔记与选中代码一键转成定制练习。
  3. **多项目实验台与性能实验室**：
     - **全屏类 VS Code 多项目实验台**：左侧多项目/多方向管理，支持 **本机文件夹（原生打开文件夹 / 新建文件夹 / 进入子目录）**、**远程 SSH（任意 IP+密码登录 / 一次性密码自动写入公钥永久免密 / `~/.ssh/config` 别名）** 及 **本地桌面运维工作站自动集成**；支持 **上栏 / 左栏 / 下栏 / 右栏** 四面自由折叠与拖拽调宽、多标签页在线编辑、实时流式终端，运行完成后交由本机 **Codex / Gemini** 一键生成结构化实验报告与可导出 SVG/CSV 的可视化图表。
     - **性能对照与记录**：缓存推演、四层显存口径对照、GPU 设备状态检查与本地 CSV/JSON 实验记录对比。
  4. **论文库（无 Zotero 可本地阅读 / 接入 Zotero 7 深度联动）**：双栏/三栏文献管理、内置 PDF 阅读器、自动清理 IEEE/ICME 边栏行号、Zotero 风格可拖动缩放的**宋体划词即译浮窗**、双向批注与笔记。
  5. **面试训练**：按岗位方向限时 90 秒口述、评分要点自评与答案导出。
  6. **代码库**：独立代码文件管理、历史版本对比、本地编译运行与 VS Code 双向同步。
- **双屏 / 多屏多窗口并行**：点击左侧活动栏 **双栏分屏图标**，可一键以 **独立窗口（适合拖到副屏）** 或 **新标签页** 同时打开 2 个、3 个或更多 EdgeLab 页面（例如主屏读论文、副屏跑实验，或双窗口对照两台服务器），主题、字体与进度自动同步。
- **多项目研究方向与 AI 重构工作台**：点击左侧活动栏 **指南针图标** 可自定义目标导向、计划周期与每日投入时长，并调用本机 Codex / Gemini 一键重构计划或生成可编译核验的 C++17 实训题 JSON。
- **全局排版系统（`Aa`）**：白天白红 / 夜晚黑蓝双主题 + 全局字体（思源黑体/思源宋体/华文中宋/宋体/微软雅黑/自定义本机字体）、字号缩放与 5 档字重粗细调节，代码编辑器实时同步。
- **AI 模型角色分配与三引擎导师**：内置 **ChatGPT（聊天模式，精炼直答）**、**Codex（工程深度分析）** 与 **Gemini（Antigravity 反重力）** 三引擎自由切换，源码精读支持**侧栏导师精讲**与**划选代码即出精炼解释**；在「个性化设置」中可分别为 **学习导师**、**方向与计划重构**、**实验报告与可视化** 指定默认引擎与具体模型，也可一键**生成桌面快捷方式**。

---

## 手动安装与可选生态详细配置

<details>
<summary><b>手动分步安装（不用一键脚本时）</b></summary>

```powershell
git clone https://github.com/YANJIE-C/EdgeLab.git
cd EdgeLab
pnpm install --frozen-lockfile --ignore-scripts   # 或 npm install --ignore-scripts
npm run build
npm start                                         # 默认 http://127.0.0.1:17640/
```

- 隔离协作预览（不调用真实账号、SSH、Zotero 或个人进度，默认端口 `17641`）：
  `node tools/preview-team.mjs` 或双击 [`Start-Gemini.cmd`](Start-Gemini.cmd)。

</details>

### 1. 接入本机 Codex（OpenAI Codex / ChatGPT）
EdgeLab 直接复用你本机已登录的 OpenAI Codex，无需在项目中写入任何 API Key：

1. 安装 **OpenAI Codex 桌面端** 或在 VS Code 中安装官方插件 **`openai.chatgpt`**，并用你的 ChatGPT 账号完成登录。
2. EdgeLab 自动探测 Windows Store 版 Codex 或 `~/.vscode/extensions/openai.chatgpt-*/bin/windows-x86_64/codex.exe`；自定义路径可设置：
   ```powershell
   $env:EDGELAB_CODEX = "C:\path\to\codex.exe"
   ```
3. 首次关联本机对话项目目录（可重复执行，安全幂等）：
   ```powershell
   node tools/mentor-setup.mjs --codex
   ```

### 2. 接入本机 Gemini（Antigravity CLI）
EdgeLab 通过官方 **Antigravity CLI（`agy`）** 连接你本机的 Gemini 模型：

1. 运行内置安装脚本（仅安装到 `.local/tools/agy/agy.exe`，自动校验 Google LLC 数字签名与 SHA-512，不污染全局 PATH）：
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File tools/install-agy.ps1
   ```
   自定义路径可设置：`$env:EDGELAB_AGY = "C:\path\to\agy.exe"`。
2. 登录 Gemini 账号并关联工作区项目：
   ```powershell
   .\.local\tools\agy\agy.exe login
   node tools/mentor-setup.mjs --gemini
   ```
   > 如已在 Antigravity 中建好专用项目，可改用：`node tools/mentor-setup.mjs --gemini-project=<项目ID>`。

### 3. 接入 VS Code 与内置推荐插件包
EdgeLab 与你本机 VS Code 共用同一份插件目录（`~/.vscode/extensions`），两边安装与更新自动同步：

- **默认内置推荐配置**：[`.vscode/extensions.json`](.vscode/extensions.json) & [`plugins/vscode/extensions.json`](plugins/vscode/extensions.json)（内置 `cpptools`、`cmake-tools`、`vscode-clangd`、`nsight`、`python`、`remote-ssh`、`errorlens`、`openai.chatgpt`）以及 [`plugins/vscode/settings.recommended.json`](plugins/vscode/settings.recommended.json)。
- **一键同步方式**：
  1. **应用内**：EdgeLab → **个性化设置 → VS Code 本地插件 → 管理与同步 → 一键安装缺失**；
  2. **命令行**：`powershell -NoProfile -ExecutionPolicy Bypass -File plugins/vscode/install-extensions.ps1`。
- **自定义路径**：`$env:EDGELAB_VSCODE = "C:\path\to\Code.exe"`。

### 4. 接入 Zotero 7 与内置桥接插件
仓库已在 [`plugins/zotero/`](plugins/zotero/README.md) 中内置开源桥接插件 **`EdgeLab-for-Zotero-1.2.1.xpi`**（源码见 [`bridge/`](bridge/)）：

1. 打开 Zotero 7 → **设置 → 高级** → 勾选 **「允许此计算机上的其他应用程序与 Zotero 通信」**（默认端口 `23119`，可用 `EDGELAB_ZOTERO_PORT` 覆盖）。
2. 打开 **工具 → 插件 → 齿轮 → Install Add-on From File...**，选择 [`plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi`](plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi)。
3. 如需体验论文阅读器中的 **「划词即译」**（自动去除 IEEE/ICME 边栏行号、可拖动缩放宋体译文浮窗），建议同时安装开源插件 [Translate for Zotero](https://github.com/windingwind/zotero-pdf-translate/releases)（详见 [`plugins/zotero/README.md`](plugins/zotero/README.md)）。

### 5. 接入远程 GPU / Linux 服务器（多项目实验台）
在 **实验室 → 实验台** 中切到 **「远程 SSH」**：

- **方式 A（界面直接添加 + 一次性密码自动免密）**：点击 **「+ 服务器」**，填入主机 IP、用户名、端口（留空则沿用 `~/.ssh/config` 或 22）与一次密码，勾选 **「连接时自动写入本机 SSH 公钥，以后永久免密登录」**，EdgeLab 会自动检测或生成 `~/.ssh/id_ed25519.pub` 写入远程 `~/.ssh/authorized_keys`、验证免密通过并立刻清除密码（永不落盘明文密码）。
- **方式 B（复用 `~/.ssh/config`）**：下拉框自动列出 `~/.ssh/config` 中的主机别名，点选即连。
- **方式 C（可选集成桌面运维工作站）**：如果本机装有兼容 `config.json + scripts/WorkstationProfile.ps1` 的桌面运维工具，EdgeLab 可自动发现或在「服务器」弹窗中绑定 `.lnk` 快捷方式，一键连接全部工作站与资源监控。

### 6. 适配到你自己的工科研究方向
- **应用内**：点击左侧栏 **指南针图标** 新建项目与研究方向，用 Codex / Gemini 生成阶段计划与可编译核验的 C++17 实训题。
- **交给 AI 整仓定制**：把 [`docs/DOMAIN_BLUEPRINT_GUIDE.md`](docs/DOMAIN_BLUEPRINT_GUIDE.md) 或 [`docs/ONE_CLICK_DEPLOY_PROMPT.md`](docs/ONE_CLICK_DEPLOY_PROMPT.md) 中的 Prompt 3 发给 Codex / Gemini 即可按规范重构。

---

## 目录导航与常用文档

| 想做的事 | 入口文档 |
| --- | --- |
| 发给 Codex / Gemini 一键部署完全体 & 定制方向 Prompt | [`docs/ONE_CLICK_DEPLOY_PROMPT.md`](docs/ONE_CLICK_DEPLOY_PROMPT.md) |
| Windows / macOS / Linux 一键部署脚本与环境自检 | [`scripts/setup.ps1`](scripts/setup.ps1) · [`scripts/setup.sh`](scripts/setup.sh) · [`tools/doctor.mjs`](tools/doctor.mjs) |
| 将 EdgeLab 适配到任意工科方向（技术规范） | [`docs/DOMAIN_BLUEPRINT_GUIDE.md`](docs/DOMAIN_BLUEPRINT_GUIDE.md) |
| 安装内置 Zotero 插件与配置划词即译 | [`plugins/zotero/README.md`](plugins/zotero/README.md) |
| 查看内置 VS Code 推荐插件清单与脚本 | [`plugins/vscode/extensions.json`](plugins/vscode/extensions.json) |
| 协作流程、测试与验证说明 | [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`docs/ENGINEERING_NOTES.md`](docs/ENGINEERING_NOTES.md) · [`docs/ACCEPTANCE.md`](docs/ACCEPTANCE.md) |
| 前端体验评测与交接 | [`GEMINI.md`](GEMINI.md) · [`docs/reviews/`](docs/reviews/) |

---

## 数据隐私与安全边界
- 本仓库仅包含应用源码、教学演示样例（`content/demo/` 与固定规则生成的教学演示数据）、构建脚本、插件配置与测试。
- **严禁提交个人数据**：`.local/`、`practice/`、个人论文 PDF、密钥、`.env` 与未公开科研目录均已列入 `.gitignore`，全部学习进度、实验日志与账号登录均保存在本机。
- 协作预览模式（`EDGELAB_TEAM_PREVIEW=1`）默认拦截所有外部执行路径（模型发送、SSH/本机终端、桌面运维集成、VS Code、Zotero 与 GPU 真卡验证）。

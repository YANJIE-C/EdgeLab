# EdgeLab · 多工科研究、实训与实验一体化本地工作台

EdgeLab 是一套面向研究生与工程开发者的**本地优先（Local-First）工科实训与科研工作台**。它默认内置「C++17 回炉 + 端侧轻量化推理」完整实训体系，并支持按**任意工科研究方向**（机器人/SLAM、嵌入式/RTOS、视觉/多模态、通信/DSP、HPC/体系结构、自动驾驶等）创建多个并行项目，直接接入你本机的 **Codex**、**Gemini**、**VS Code**、**Zotero** 与 **远程 SSH GPU/Linux 服务器**。

---

## 核心功能一览

- **六大集成工作区（`Alt + 1…6`）**：
  1. **实训台**：原理讲解 + 交互推演 + Monaco 代码编辑 + 本地 Clang/WASI C++17 编译评测 + 渐进提示 + 趁热默写。
  2. **源码精读**：逐段导读、行号定位、关联笔记与选中代码一键转成定制练习。
  3. **多项目实验台与性能实验室**：
     - **项目实验台**：左侧多项目/多方向管理，支持选择 **本机目录** 或 **远程 SSH 服务器**，直接浏览与在线编辑远程文件树、在内置实时终端运行实验命令，完成后由本机 **Codex / Gemini** 生成结构化实验报告与可导出 SVG/CSV 的数据可视化图表。
     - **性能对照与记录**：缓存推演、四层显存口径对照、GPU 设备状态检查与本地 CSV/JSON 实验记录对比。
  4. **论文库（Zotero 7 深度联动）**：双栏/三栏文献管理、内置 PDF 阅读器、自动清理 IEEE/ICME 边栏行号、Zotero 风格可拖动缩放的**宋体划词即译浮窗**、双向批注与笔记。
  5. **面试训练**：按岗位方向限时 90 秒口述、评分要点自评与答案导出。
  6. **代码库**：独立代码文件管理、历史版本对比、本地编译运行与 VS Code 双向同步。
- **多项目研究方向与 AI 重构工作台**：点击左侧活动栏 **指南针图标** 可管理多个不同工科方向的项目与阶段计划，并调用本机 Codex / Gemini 一键重构计划、生成可编译核验的 C++17 实训题 JSON 或输出整仓定制方案。
- **全局排版系统（`Aa`）**：白天白红 / 夜晚黑蓝双主题 + 全局字体（思源黑体/思源宋体/华文中宋/宋体/微软雅黑/自定义本机字体）、字号缩放与 5 档字重粗细调节，代码编辑器实时同步。
- **AI 模型角色分配**：在「个性化设置」中可分别指定 **学习导师**、**方向与计划重构**、**实验报告与可视化** 的默认引擎（Codex / Gemini）与具体模型，也可在各工作台内随时临时切换。

---

## 快速开始

### 环境要求
- **Node.js >= 20**（推荐 Node 24）
- **pnpm**（推荐 pnpm 11）或 npm
- **Git**、现代浏览器（Edge / Chrome）
- 可选增强：PowerShell 7、VS Code、Zotero 7、OpenSSH（Windows 11 已自带）、本机 Codex / Gemini CLI

### 安装与启动

```powershell
# 1. 克隆并安装依赖
git clone https://github.com/YANJIE-C/EdgeLab.git
cd EdgeLab
pnpm install --frozen-lockfile --ignore-scripts

# 2. 构建前端并启动完整模式（默认端口 17640）
npm run build
npm start
```

- **Windows 快捷方式**：
  - 双击 [`EdgeLab.cmd`](EdgeLab.cmd) 启动完整本机服务（默认 `http://127.0.0.1:17640`），双击 [`Stop-EdgeLab.cmd`](Stop-EdgeLab.cmd) 停止服务。
  - 双击 [`Start-Gemini.cmd`](Start-Gemini.cmd) 或运行 `node tools/preview-team.mjs` 启动**隔离协作预览**（`http://127.0.0.1:17641`，不调用真实账号、SSH、Zotero 或个人进度）。

---

## 工具与生态接入指南

### 1. 接入本机 Codex（OpenAI Codex / ChatGPT）
EdgeLab 直接复用你本机已登录的 OpenAI Codex，无需在项目中写入任何 API Key：

1. 安装 **OpenAI Codex 桌面端** 或在 VS Code 中安装官方插件 **`openai.chatgpt`**，并使用你的 ChatGPT 账号完成登录。
2. EdgeLab 会自动探测 Windows Store 版 Codex 或 `~/.vscode/extensions/openai.chatgpt-*/bin/windows-x86_64/codex.exe`；若安装在自定义路径，可设置环境变量：
   ```powershell
   $env:EDGELAB_CODEX = "C:\path\to\codex.exe"
   ```
3. 首次关联本机对话项目目录（可重复执行，安全幂等）：
   ```powershell
   node tools/mentor-setup.mjs --codex
   ```
4. 打开 EdgeLab → **导师面板 / 个性化设置**，即可看到实时模型列表、推理强度与额度状态。

---

### 2. 接入本机 Gemini（Antigravity CLI）
EdgeLab 通过官方 **Antigravity CLI（`agy`）** 连接你本机的 Gemini 模型：

1. 运行仓库内置的安装脚本（仅安装到本机 `.local/tools/agy/agy.exe`，校验 Google LLC 数字签名与 SHA-512，不污染全局 PATH）：
   ```powershell
   pwsh -File tools/install-agy.ps1
   ```
   若已自行安装，也可通过环境变量指定：`$env:EDGELAB_AGY = "C:\path\to\agy.exe"`。
2. 登录 Gemini 账号并关联工作区项目：
   ```powershell
   .\.local\tools\agy\agy.exe login
   node tools/mentor-setup.mjs --gemini
   ```
   > 如已在 Antigravity 中建好专用项目，可改用：`node tools/mentor-setup.mjs --gemini-project=<项目ID>`。
3. 在 EdgeLab **个性化设置 → AI 默认模型分配** 中，可分别把 **学习导师 / 方向与计划重构 / 实验报告与可视化** 设为 Codex 或 Gemini 及其具体模型。

---

### 3. 接入 VS Code 与内置推荐插件包
EdgeLab 与你本机 VS Code 共用同一份插件目录（`~/.vscode/extensions`），两边安装与更新自动同步：

- **默认内置推荐配置**：
  - [`.vscode/extensions.json`](.vscode/extensions.json) & [`plugins/vscode/extensions.json`](plugins/vscode/extensions.json)：内置 `ms-vscode.cpptools`、`cmake-tools`、`vscode-clangd`、`nvidia.nsight-vscode-edition`、`ms-python.python`、`remote-ssh`、`errorlens`、`openai.chatgpt`。
  - [`plugins/vscode/settings.recommended.json`](plugins/vscode/settings.recommended.json)：推荐的 C++/CUDA 字体、UTF-8 与自动保存配置。
- **两种同步方式**：
  1. **应用内一键同步（推荐）**：打开 EdgeLab → **个性化设置 → VS Code 本地插件 → 管理与同步**，点击 **「一键安装缺失」** 或输入任意插件 ID 安装/更新/卸载。
  2. **命令行批量安装**：
     ```powershell
     pwsh -File plugins/vscode/install-extensions.ps1
     ```
- **自定义 VS Code 路径**：若未装在默认目录，设置 `$env:EDGELAB_VSCODE = "C:\path\to\Code.exe"`。

---

### 4. 接入 Zotero 7 与内置桥接插件
仓库已在 [`plugins/zotero/`](plugins/zotero/README.md) 中内置了开源桥接插件 **`EdgeLab-for-Zotero-1.2.1.xpi`**（源码见 [`bridge/`](bridge/)）：

1. 打开 Zotero 7 → **设置 → 高级** → 勾选 **「允许此计算机上的其他应用程序与 Zotero 通信」**（默认端口 `23119`，可用 `EDGELAB_ZOTERO_PORT` 覆盖）。
2. 在 Zotero 中打开 **工具 → 插件 → 齿轮 → Install Add-on From File...**，安装 [`plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi`](plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi)。
3. 如需体验论文阅读器中的 **「划词即译」**（自动过滤 IEEE/ICME 边栏行号、可拖动缩放宋体译文浮窗），建议同时在 Zotero 中安装开源插件 [Translate for Zotero](https://github.com/windingwind/zotero-pdf-translate/releases)（详见 [`plugins/zotero/README.md`](plugins/zotero/README.md)）。

---

### 5. 接入远程 GPU / Linux 服务器（多项目实验台 SSH）
「实验室 → **实验台**」支持直接选择 **本机目录** 或 **远程 SSH 服务器** 浏览/编辑文件树并运行终端实验：

1. 确保本机已安装 OpenSSH（Windows 11 默认自带 `C:\Windows\System32\OpenSSH\ssh.exe`）且远程服务器已配置 **SSH 公钥免密登录**（`ssh-keygen` + `ssh-copy-id`），并安装了 `python3`。
2. 推荐在 `~/.ssh/config` 中为常用实验服务器配置别名（以下为脱敏示例，请替换为你的真实服务器信息）：
   ```sshconfig
   Host lab-4090
     HostName 192.168.1.100
     User your_username
     Port 22
     IdentityFile ~/.ssh/id_ed25519
   ```
3. 打开 EdgeLab → **实验室 → 实验台**：
   - 在左侧栏新建或选择一个研究项目；
   - 切换为 **「远程 SSH」**，下拉框会自动列出 `~/.ssh/config` 中的主机别名（仅读取别名，不读取任何密钥），填入远程目录（如 `~/projects/my_exp`）后点击 **「连接并读取」**；
   - 即可直接浏览/编辑远程代码、在终端运行 `nvidia-smi` 或训练评测脚本、点击 **「记入本次实验」** 并交给右侧 **Codex / Gemini** 一键生成实验报告与可视化图表。

---

### 6. 适配到你的工科研究方向
想把 EdgeLab 用在机器人/SLAM、嵌入式、通信/DSP、自动驾驶、HPC 或你自己的科研课题上？

- **应用内**：点击左侧栏 **指南针图标** 新建项目与研究方向，用本机 Codex / Gemini 生成阶段计划与可编译核验的 C++17 实训题 JSON。
- **整仓定制文档**：阅读并直接把 [`docs/DOMAIN_BLUEPRINT_GUIDE.md`](docs/DOMAIN_BLUEPRINT_GUIDE.md) 发给你的 Codex 或 Gemini，即可按规范重构课程、源码导读与面试题库。

---

## 目录导航与常用文档

| 想做的事 | 入口文档 |
| --- | --- |
| 将 EdgeLab 适配到任意工科方向（交给 Codex / Gemini 构建） | [`docs/DOMAIN_BLUEPRINT_GUIDE.md`](docs/DOMAIN_BLUEPRINT_GUIDE.md) |
| 安装内置 Zotero 插件与配置划词即译 | [`plugins/zotero/README.md`](plugins/zotero/README.md) |
| 查看内置 VS Code 推荐插件清单与脚本 | [`plugins/vscode/extensions.json`](plugins/vscode/extensions.json) |
| 协作流程、测试与六项验证说明 | [`CONTRIBUTING.md`](CONTRIBUTING.md) · [`docs/ENGINEERING_NOTES.md`](docs/ENGINEERING_NOTES.md) · [`docs/ACCEPTANCE.md`](docs/ACCEPTANCE.md) |
| 前端体验评测与交接 | [`GEMINI.md`](GEMINI.md) · [`docs/reviews/`](docs/reviews/) |

---

## 数据隐私与安全边界
- 本仓库仅包含应用源码、教学演示样例（`content/demo/` 与固定规则生成的教学演示数据）、构建脚本、插件配置与测试。
- **严禁提交个人数据**：`.local/`、`practice/`、个人论文 PDF、密钥、`.env` 与未公开科研目录均已列入 `.gitignore`，全部学习进度、实验日志与账号登录均保存在本机。
- 协作预览模式（`EDGELAB_TEAM_PREVIEW=1`）默认拦截所有外部执行路径（模型发送、SSH/本机终端、VS Code、Zotero 与 GPU 真卡验证）。

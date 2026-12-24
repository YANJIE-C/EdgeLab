# 发给 Codex / Gemini / Antigravity 的「一键部署完全体」Prompt 指南

如果你已经安装了 **Codex**（OpenAI Codex 桌面端 / VS Code `openai.chatgpt` 插件）、**Antigravity**、**Gemini CLI** 或 **Claude Code**，无需自己查文档配环境——直接把下面对应的 Prompt **整段复制发给 AI Agent**，它会一步步帮你自动检测本机环境、安装缺失工具与插件、构建并启动 EdgeLab。

> 所有自动化步骤均遵循**本地优先与安全边界**：不索要任何明文密码或 API Key，安装全局软件前先向你确认，所有个人进度与配置保存在 gitignore 保护的 `.local/` 目录。

---

## Prompt 1：一键部署「完全体」EdgeLab（推荐，适合想体验全部功能）

把下面整段内容直接发给 Codex / Gemini：

```text
请帮我在当前电脑上一键部署完全体版本的 EdgeLab（开源仓库：https://github.com/YANJIE-C/EdgeLab.git）。

请按以下顺序执行，并在需要安装系统级软件或需要我扫码/浏览器登录时清晰提示我：

1. 环境体检（先查再装）：
   - 检查当前操作系统（Windows / macOS / Linux）、Git、Node.js（要求 >= 20）、pnpm/npm、VS Code（code CLI）、Zotero 7、OpenSSH、本机 Codex 与 Gemini（Antigravity CLI agy）的安装情况。
   - 向我列出「已具备 / 缺失项」清单，并确认是否继续按完全体安装缺失的可选组件（VS Code + 推荐插件、Zotero 7 + 内置桥接插件、Gemini Antigravity CLI）。

2. 克隆与构建核心（核心零外置依赖即可运行）：
   - 如果当前目录还不是 EdgeLab 仓库，先 git clone https://github.com/YANJIE-C/EdgeLab.git 到我指定的目录（默认 ./EdgeLab）。
   - 安装依赖（优先 pnpm install --frozen-lockfile --ignore-scripts，无 pnpm 则用 npm install --ignore-scripts）并执行 npm run build（内置 @yowasp/clang WASM C++17 编译器和 Monaco 编辑器，无需手动装 C++ 编译器）。

3. 安装并同步完全体插件与生态（可优先调用仓库内置脚本 scripts/setup.ps1 -Full -NoStart 或 scripts/setup.sh --full --no-start）：
   - VS Code：如未安装且我同意，用 winget/brew 安装；随后同步安装仓库内置推荐插件清单（.vscode/extensions.json / plugins/vscode/extensions.json，包含 C++、CMake、clangd、Python、Remote-SSH、ErrorLens、openai.chatgpt 等）。
   - Zotero 7 与论文库插件：如未安装且我同意，用 winget/brew 安装；定位仓库内置的 plugins/zotero/EdgeLab-for-Zotero-1.2.1.xpi，给出清晰的 3 步开启指引（勾选「允许此计算机上的其他应用程序与 Zotero 通信」→ 安装该 .xpi → 如需划词即译则附上 Translate for Zotero 官方 release 链接）。
   - AI 导师接入（Codex & Gemini）：
     - 若检测到本机 Codex，执行 node tools/mentor-setup.mjs --codex；
     - Windows 上执行 powershell -NoProfile -ExecutionPolicy Bypass -File tools/install-agy.ps1 安装官方签名的 Antigravity CLI（仅写入 .local/tools/agy，不污染全局 PATH），然后提示我完成 login 并执行 node tools/mentor-setup.mjs --gemini。
   - 创建桌面快捷方式（Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/launch.ps1 -InstallShortcut` 或双击 `Create-Shortcut.cmd`；macOS/Linux 自动生成 `~/Desktop/EdgeLab.command` / `EdgeLab.desktop`）。

4. 诊断与启动验证：
   - 运行 npm run doctor 检查所有核心项与可选组件状态。
   - 启动 EdgeLab 服务（默认 http://127.0.0.1:17640/），用 /health 确认服务就绪。
   - 严禁修改、读取或上传我本机的 SSH 私钥、密码、私人论文库或任何密钥文件。

5. 交付结果：
   - 给我一份简洁的状态清单（每个组件 ✅/⚪）、本地访问地址、下次双击启动方式（Windows 为 EdgeLab.cmd / 桌面快捷方式），以及如何开始使用：
     - 实训台（C++17 / 端侧实战）
     - 多项目实验台（本机文件夹或远程 SSH 一键配置免密）
     - 论文库（划词即译宋体浮窗）
     - 左侧工具栏「多屏 / 多窗口打开」并行读论文与跑实验。
```

---

## Prompt 2：极速「零外部软件」精简部署（不想装 VS Code / Zotero / 任何插件）

适合电脑空间紧张、只想先快速体验 C++17 实训、本地实验台、数据可视化和基础论文阅读的用户：

```text
请帮我在当前电脑上以「精简零依赖模式」部署 EdgeLab（https://github.com/YANJIE-C/EdgeLab.git）：
1. 不要安装 VS Code、Zotero 或任何额外桌面软件，仅确保有 Git 和 Node.js >= 20；
2. 克隆仓库，运行依赖安装（pnpm 或 npm --ignore-scripts）与 npm run build；
3. 运行 npm run doctor 确认核心运行环境、内置 WASM C++17 编译器和 Monaco 编辑器全部就绪；
4. 启动本地服务（默认 http://127.0.0.1:17640/），确认 /health 返回正常，并告诉我之后如果想按需追加 VS Code 插件、Zotero 论文库或 Codex/Gemini 导师该执行哪一条命令。
```

---

## Prompt 3：部署完成后，按「我自己的工科研究方向」一键重构 EdgeLab

适用于机器人 / SLAM、嵌入式 / RTOS、视觉 / 多模态、通信 / DSP、HPC、自动驾驶、控制工程等任意工科方向：

```text
我已经部署好 EdgeLab（当前目录）。请先阅读仓库内的 docs/DOMAIN_BLUEPRINT_GUIDE.md，了解 EdgeLab 的课程包、实验台与多方向扩展规范。

我的背景与目标如下（请按我的实际情况定制）：
- 研究方向 / 岗位方向：【例如：嵌入式实时系统与机器人控制 / 激光 SLAM / 多模态端侧推理】
- 当前基础：【例如：C++ 基础略遗忘，熟悉 Python，刚开始接触硬件部署】
- 目标周期与每日投入：【例如：8 周，每天 90 分钟，兼顾论文投稿与实习面试】
- 可用硬件 / 服务器：【例如：本机 Windows + 实验室 Ubuntu 4090 服务器 + Jetson Orin】

请你：
1. 在不破坏现有前端接口与测试的前提下，先给我一份清晰的分阶段实训与实验改造方案；
2. 帮我生成第一阶段可编译核验的 C++17 实训题包 JSON（严格遵守 EdgeLab 课程校验格式）与对应面试追问清单；
3. 告诉我如何在 EdgeLab 多项目实验台里绑定我的本地目录或 SSH 服务器并一键生成实验报告与图表。
```

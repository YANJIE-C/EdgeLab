# 给 Antigravity / Gemini 的入口

在 **EdgeLab-Gemini** 目录工作。你的分支是 `gemini/frontend`，主线维护者是 Codex。用户负责启动协作与确定需求优先级。

## 可以直接粘贴的第一条任务

> 请先读 GEMINI.md 和 docs/GEMINI_HANDOFF.md，确认当前分支是 gemini/frontend。用独立预览，以一年没写 C++、想做端侧推理的学习者身份，走完一次“读引用题 → 猜输出 → 编译 → 改错 → 独立再做”。记录至多三个可复现的体验问题，优先处理最影响理解的一项。证据不足时把假设单独列出。保留 data-testid、题目语义、接口和评分逻辑。请在 docs/reviews/ 写清真实观察与模拟判断，提交到本分支，列出验证结果和交给 Codex 核对的问题。不要改 main，也不要调用真实账号、设备或论文库。

## 开始前

```powershell
git status --short --branch
git branch --show-current
node tools/preview-team.mjs
```

确认分支后在浏览器打开终端给出的地址。首次检出缺少依赖时按 [README](README.md#启动预览) 安装。另开一个终端做检查。已有改动先确认来源，保留用户现场。

### Windows 终端找不到 Node 时

已有依赖的工作区可以直接运行 `.\Start-Gemini.cmd`。本机若要在 Antigravity 终端执行其他检查，可在仓库根目录的 PowerShell 中运行以下命令。只对当前终端生效，另开终端需要再执行一次。其他电脑使用已安装的 Node 和 pnpm 即可。

```powershell
$deps = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies'
$npmBin = Join-Path $PWD '.local\team-tools\node_modules\.bin'
$env:Path = "$deps\node\bin;$deps\native\powershell;$npmBin;$deps\bin\fallback;$env:Path"
node --version
npm.cmd --version
```

## 交付前

- 以 [交接单](docs/GEMINI_HANDOFF.md) 为准，记录可复现的学习障碍、修改依据和剩余问题。
- 用 `node tools/review-frontend.mjs` 自查，静态检查通过后仍要跑相关界面测试。
- 在当前分支小步提交。只提交自己的代码和脱敏评测。把提交号、变更路径、已跑和未跑的测试交给 Codex。
- 用户决定何时开始下一轮。不要自行联系他人、改动主分支、合入或发布版本。

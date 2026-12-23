# EdgeLab 协作流程

## 各自负责什么

| 负责人 | 工作区和分支 | 工作范围 |
| --- | --- | --- |
| 用户 | 实际学习环境 | 学习目标、优先级、真实使用反馈和对外发布决定 |
| Codex | `EdgeLab` · `main` | 产品方向、后端、课程技术准确性、代码与算法（含代码雨算法）、数据保护、测试标准、审查合并与发布准备 |
| Gemini | `EdgeLab-Gemini` · `gemini/frontend` | 中文表达、信息层次、前端交互、视觉与可访问性、模拟使用评测及建议 |

先让学习者能解释一次取舍，再增加功能。每轮优先解决一个可以复现的学习困难。当前主线从 C++ 恢复训练进入端侧推理，随后练习在相同测量口径下解释延迟和内存。评测不能代替用户的真实反馈或设备实测。

## 两个目录一起工作

同一台机器使用 Git worktree。两个目录共享 Git 对象和远端引用，各自有分支、暂存区、依赖、构建产物与预览数据。用 `git worktree list` 查看位置。已有目录时直接打开即可。不要在主目录里切到 Gemini 分支。

在另一台机器重新准备环境时，从上级目录执行一次以下命令。每个目录单独安装依赖。

```powershell
git clone https://github.com/YANJIE-C/EdgeLab.git EdgeLab
git -C EdgeLab worktree add --track -b gemini/frontend ../EdgeLab-Gemini origin/gemini/frontend
```

每轮先确认 `git status --short --branch`。工作区干净时在 **Gemini 目录** 同步，遇到分叉或冲突先保留双方改动并记录。

```powershell
git fetch origin
git pull --ff-only
git merge --ff-only origin/main
```

首次分叉后，若前一轮已合入，最后一条命令会把分支快进到新基线。若仍有独立提交，先检查 `git log --oneline --left-right HEAD...origin/main`，由维护者复核是否需要合并主线。共享分支不强推、不覆盖别人未提交的工作。

## 一轮怎样结束

1. Gemini 按[交接单](docs/GEMINI_HANDOFF.md)把修改、相关测试和一份评测提交到自己的分支，执行 `git push origin gemini/frontend`。需要 GitHub 审查时，选 `main` 为目标。若只在本机交接，明确给出本地提交号，防止审查到旧版本。
2. Codex 在主目录更新远端引用，审查 `git diff origin/main...origin/gemini/frontend` 与评测，在 Gemini 工作区运行 `node tools/review-frontend.mjs`。确认本地与远端提交号一致。对新接口、数据变更或术语准确性单独核验。
3. 合入前在干净的临时工作树中组合**最新主线与待审提交**并跑完六项验证。在主线继续前进时重新验证组合结果。只有测试通过且差异与审查范围一致，才把相同的树合到 `main`，核对提交后推送。保留合并历史，方便下轮快进和按提交回退。
4. 汇报主线提交、验收结果、真实使用仍需确认的地方。合并不会自动改动个人安装目录。若需要更新已在使用的本地版本，先备份并核对个人数据，按模块迁移，保留本机配置和材料。

## 合入验证

同一台机器一次运行一组。部分浏览器用例占用固定的本机端口，两套工作树并跑可能冲突。

```powershell
pwsh -NoProfile -File tools/verify.ps1
```

脚本优先使用本目录的本地 npm，其次使用系统 npm 或 pnpm。依次执行以下任务，失败时停在首个失败项。日志和 `checks.json` 只保存在 `.local/checks/`。

| 命令 | 主要检查 |
| --- | --- |
| `npm run lint` | 代码规则、无未用导入 |
| `npm run build` | 生产构建、编辑器和 PDF 工作线程 |
| `npm run test` | 服务、学习策略、课程与演示材料、预览隔离 |
| `npm run test:ui` | 主导航、编辑、保存与故障恢复、阅读和成长页 |
| `npm run test:cpp-ui` | C++ 读写、起点小测、工程讲解与真实编译反馈 |
| `npm run test:desk` | 文库、翻译交互、分类和文件管理 |

Edge 不在默认位置时设置 `EDGELAB_EDGE` 指向其可执行文件。额外检查可用 `pnpm run test:cpp`、`pnpm run test:mentors`、`pnpm run test:demo`。导师界面测试使用模拟响应。在测试目录中生成的临时资料、截图和日志保留在本机。

## 提交范围

使用 `git add -- <明确文件>`，复核 `git diff --cached --stat`、`git diff --cached` 和 `git diff --cached --check`。不要提交凭据、真实设备路径、学员档案、账号信息、研究原稿、真实论文附件或实验原始数据。可复现的演示请用自建数据，注明假设与单位。

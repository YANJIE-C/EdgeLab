# EdgeLab

一套面向端侧推理岗位的本地实训台。从读懂一段 C++ 到解释一次性能取舍，沿着同一条路径练习。

**第一节可以试一件事**　有两个整数，先改副本，再通过引用改原值。预测程序会打印什么，在本地编译，然后找到能说明“为什么”的那一行代码。

| 想做的事 | 从哪里进 |
| --- | --- |
| 预览课程、编辑代码、读懂诊断 | [启动预览](#启动预览) |
| 适配到任意工科研究方向（交给 Codex / Gemini 定制计划与题库） | [多工科方向与构建指南](docs/DOMAIN_BLUEPRINT_GUIDE.md) |
| 让 Gemini 参与下一轮体验改进 | [给 Antigravity 的入口](GEMINI.md) · [首轮任务](docs/GEMINI_HANDOFF.md) |
| 维护后台、审核合并、复现验证 | [协作流程](CONTRIBUTING.md) · [技术核对表](docs/ENGINEERING_NOTES.md) · [首次验收](docs/ACCEPTANCE.md) |
| 记录体验问题 | [模拟评测模板](docs/reviews/TEMPLATE.md) |

## 启动预览

已准备好依赖的 Windows 工作区可以双击 [Start-Gemini.cmd](Start-Gemini.cmd)。这个命令只构建和启动 EdgeLab，终端会给出访问地址。它不会启动 Antigravity 或向模型发送消息。

新检出建议使用 Node.js 24、pnpm 11、PowerShell 7、Git 和 Microsoft Edge。安装依赖后从仓库根目录运行以下两条命令。

```powershell
pnpm install --frozen-lockfile --ignore-scripts
node tools/preview-team.mjs
```

打开 [本机预览 · 引用与副本](http://127.0.0.1:17641/#learn/cpp_ref)。按 `Ctrl+C` 停止服务。修改前端源码后重新运行预览，再刷新页面。更换端口时先设置 `$env:EDGELAB_TEAM_PORT = '17642'`。

- 预览有独立的 `.local/team-preview/` 学习空间。首次打开从空白记录开始，后续重启保留自己的练习。
- 课程示例可在本机用 Clang / WASI 编译。预览阻止模型发送、真机任务、打开外部编辑器和读写原生文库等操作。请只使用演示文本和自建样例。
- 完整模式由 `EdgeLab.cmd` 启动，默认使用本机端口 `17640`。它可以连接本机另行配置的工具。前端验收用上面的独立预览即可。

## 学习路径

1. **补基础**　在起点小测里确定入口。用引用、指针、对象寿命和容器练习从调用处判断谁会被修改。
2. **做取舍**　在工程讲解里看场景、原理和反例。先猜输出，再用独立程序验证，最后回到编辑器自己写。
3. **看执行过程**　把线程编号、缺失输入、历史重用和内存口径对应到 [SENSORLAB 教学源码](content/demo/stream.cu)。区分手算、编译验证和硬件实测。
4. **整理证据**　用代码库保存变体，把问题写成面试讲解或下一次复习任务。完整模式可按需连接本地论文库和导师。

## 范围与数据

本仓库单独保存应用源码、课程、演示材料和测试。SENSORLAB 是专门编写的教学样例，[图表数据](core/materials.mjs)按固定规则生成，不能用来报告真实延迟、准确率或科研结果。仓库不携带个人论文、实验目录、设备访问配置、账号凭据和学习档案。

`main` 由 Codex 维护，`gemini/frontend` 用于界面、文案与模拟评测。两个目录各自构建，分别保存未提交的改动。合入以代码审查、[六项验证](CONTRIBUTING.md#合入验证)和学习任务是否可完成为准。

当前为私有协作仓库，尚未选择公开发行许可。

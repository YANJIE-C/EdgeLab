# Gemini 前端交接单

**第一轮只改一个真实障碍。** 让一年没写 C++ 的人，能从一道引用题说清哪次写入改了原对象，什么时候应该按值传参，并能自己修正一次错误。

当前应用版本为 1.4.0。先前 v2.1 设计的导航、实训台、成长页和工程讲解已经进入应用。以本仓库运行结果和测试为准。后续以小提交迭代现有界面。

## 1　从这里开始

在 Antigravity 中打开 `EdgeLab-Gemini`，先看 [角色约定](../CONTRIBUTING.md)，再检查下列输出。

```powershell
git status --short --branch
git branch --show-current
git rev-parse --short HEAD
node tools/preview-team.mjs
```

当前分支应为 `gemini/frontend`。打开 [传值与引用](http://127.0.0.1:17641/#learn/cpp_ref)。未安装依赖时看 [README](../README.md#启动预览)。若终端找不到 Node，按 [Windows 终端说明](../GEMINI.md#windows-终端找不到-node-时) 运行。此模式使用独立练习区。只使用合成样例，请勿接入真实导师、GPU、文库或个人目录。

## 2　实走一次学习流程

先按正常方式尝试，记录第一次不知道下一步该做什么的位置。完成后再对照右侧观察点。不要把文档里给出的预期直接当成测试结果。

| 步骤 | 观察点 |
| --- | --- |
| 首次进入 `cpp_ref`，先读编程任务 | 首屏能否找到要改的函数和观察的变量？能否说出调用者希望谁变化？ |
| 在“原理与边界”中找到“编译验证” | 先预测一次错误选项。看到 `15 15` 后，能否解释为什么相等的数值对应两个对象？ |
| 回到编辑器，保留能编译但只改副本的一版 | 区分编译失败、测试未通过和预测不一致。结果里能否看出实参调用前后的值？ |
| 只看一级提示，修正后提交 | 提示是否给出思考方向？该轮已有失败，复习间隔应回到 1 天。 |
| 通过后选择“趁热默写” | 原答案应保留。遮住示例，能否在新区域重写并解释何时改用返回值？ |
| 迁移到 `thread_index`，从“项目”进入教学源码 | 能否对应块编号、块内线程和输出行？是否清楚哪些数据是示例？ |

桌面先用 1440 × 900，窄屏再用 390 × 844，必要时复核 320 像素宽度。深浅色各看一次，试用键盘切换栏目、选择答案、执行和返回。记录遮挡、焦点丢失、错误反馈消失或重复阅读的地方。可量化时使用真实点击数、视口和复现路径。

## 3　如何选第一项改动

- 先列出至多三个问题。只有一个可复现的问题也可以，额外推测须注明待验证。优先修复挡住完成任务或导致概念误解的问题。
- 先说明学习者已经知道什么、还缺哪条线索。文字优先用动词和具体对象。比如“第二次写入改的是谁？回到调用处，看哪个变量被传进来。”技术条件参照[核对表](ENGINEERING_NOTES.md)。
- 保留现有信息层次、编辑器可用宽度、焦点、暗色和浅色可读性。移动端可调整排列。不要靠颜色传达唯一状态。
- 真实导师响应、设备运行、论文读写只允许使用模拟状态做设计对照。接口缺口写在评测末尾，给出输入、输出和失败状态，交给 Codex 处理。

## 4　从哪里读源码

| 范围 | 入口 |
| --- | --- |
| 页面布局、公共状态、导航 | [Workbench](../src/Workbench.jsx) · [Contexts](../src/contexts.jsx) · [Top](../src/shell/Top.jsx) |
| 任务区、代码区、提示和结果 | [Learning](../src/features/workbench/Learning.jsx) · [CodePane](../src/features/workbench/CodePane.jsx) · [Output](../src/features/workbench/Output.jsx) |
| 讲解、预测、对照和教学数据 | [Engineering](../src/features/Engineering.jsx) · [内容索引](../src/data/engineering.js) · [C++ 文案](../src/data/cppGuides.js) · [端侧文案](../src/data/edgeGuides.js) |
| 源码阅读、成长页、导师侧栏 | [Source](../src/Source.jsx) · [Skills](../src/features/Skills.jsx) · [AssistantDock](../src/features/workbench/AssistantDock.jsx) |
| 字号间距、主题、响应式样式 | [Tokens](../src/styles/tokens.css) · [工程讲解](../src/styles/engineering.css) · [响应式](../src/styles/responsive.css) |

**直接修改范围**　`src/` 的界面、文字和交互，`docs/reviews/` 的评测，以及相应的 Playwright 用例。`src/` 中和存储、评分、运行调用、题意相关的变化单列给维护者。`core/`、`server.mjs`、`content/`、`gpu/`、`bridge/`、依赖和脚本由 Codex 维护。需要修改时在交接里描述可复现的原因。

## 5　交付和检查

1. 从 [模板](reviews/TEMPLATE.md) 复制一份 `docs/reviews/日期-主题.md`。在修改前和修改后各跑一次相同路径，附提交号、屏幕宽度、复现步骤和限制。不要把模拟身份写成真实用户访谈。
2. 保留 `learning-pane`、`task-brief`、`lesson-why`、`guide-question`、`guide-run`、`guide-output`、`case-table`、`hint-policy`、`start-recall` 等现有 `data-testid`。选择器约定发生变化时，列明前后对应关系，同时更新测试。不要通过删断言或跳过用例获得通过。
3. 在第二个终端运行 `node tools/review-frontend.mjs`。它从与 `origin/main` 的共同祖先检查已提交和未提交的差异，列出越界文件与消失的静态 ID。它无法检查动态 ID、可见性或真实行为。若缺少远端引用先执行 `git fetch origin`。
4. 优先跑 `npm.cmd run lint` 和 `npm.cmd run test:cpp-ui`（也可使用 pnpm）。完整合入还需满足[六项验证](../CONTRIBUTING.md#合入验证)。若资源被占用，记录尚未执行的项并与维护者错开时间。
5. 按文件提交，确认仍在 `gemini/frontend`。交接时给出提交号、可复现路径、已验证和未验证的部分、待 Codex 核对的问题。合并由 Codex 负责。

### 下一轮候选

优先从第一轮失败路径中选题。若基础课已顺畅，可以检查“指针的 const 在约束谁”、源代码定位后如何回到练习，以及端侧实验页能否一眼区分权重、活跃张量峰值与进程显存。

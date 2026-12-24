# 模拟使用评测 · 编译验证与助手抽屉键盘焦点连续性（第 2 轮）

> 说明：本报告基于独立隔离预览的真实键盘交互观察与 Playwright 自动化回归结果；模拟学习者认知影响均标明「推测」，未调用真实账号、设备、模型或个人论文库。

| 复现条件 | 记录 |
| --- | --- |
| 分支、修改前提交、修改后代码提交或工作区差异 | 分支 `gemini/frontend`；修改前提交 `b352c6b`（相对主线基线 `852b5e3`）；修改后代码提交 `fbe01d6`（改动 5 文件：`src/features/Engineering.jsx`、`src/styles/engineering.css`、`src/features/workbench/AssistantDock.jsx`、`tests/engineering-ui.mjs`、`tests/studio-ui.mjs`，`+26/-11`） |
| 应用版本、浏览器、视口、主题、输入方式 | EdgeLab `1.4.0`；内置 Chromium 浏览器与本机 Playwright + Edge；视口 `1440×900`、`320×770`；深色与浅色主题；键盘（`Tab`、`Enter`、`Ctrl+I`、`Esc`）与鼠标混合 |
| 示例课程、初始进度、预览模式 | `cpp_ref`（及 `engineering-ui.mjs` 覆盖的 7 课编译验证示例）；独立隔离预览 `node tools/preview-team.mjs`（`http://127.0.0.1:17641`） |
| 模拟角色及任务 | 习惯用键盘推进「先预测 → 编译 → 重试」与 `Ctrl+I` 呼出导师/语法速查的学习者 |
| 能判定任务完成的观察结果 | 触发 `本地编译运行` 后焦点落到 `[data-testid="guide-output"]`；触发 `再试一次` 后焦点回到首个 `[data-testid="guide-pick"]`；按 `Ctrl+I` 打开右侧助手后焦点进入抽屉内控件，按 `Esc` 收起后焦点回到原触发控件 |

## 最值得解决的问题

**P1（本轮已修复，承接第 1 轮遗留）**：在「原理与边界 → 编译验证」中点击 `本地编译运行` 或 `再试一次` 时，原按钮会被条件渲染卸载替换，导致键盘焦点直接掉回 `document.body`；按 `Ctrl+I` 打开右侧学习助手抽屉时，虽然关闭时记录了返回焦点，但打开时并未将焦点移入抽屉。

| 观察或假设 | 复现路径 | 实际证据 | 对学习的影响 | 建议与代价 |
| --- | --- | --- | --- | --- |
| **已观察（P1，本轮已修）**<br>`guide-run` 与 `guide-retry` 点击后焦点丢失 | `#learn/cpp_ref` → `原理与边界` → `编译验证` → 选 `A 12 15` → 点 `本地编译运行` → 点 `再试一次` | 第 1 轮改前两次操作后 `focusedCount` 均降至 `0`（`document.activeElement` 回退 `body`） | **推测**：键盘学习者在预测错误后无法顺畅继续按 `Tab`/`Enter` 重选选项，读屏器用户也会丢失当前结果区位置 | 给 `guide-output` 加 `tabIndex={-1}` 并在结果到达时 `.focus({preventScroll:true})`；`guide-retry` 在 `<fieldset>` 解除禁用后把焦点移回首个 `guide-pick`。改动极小 |
| **已观察（P1，本轮已修）**<br>`Ctrl+I` 打开 `AssistantDock` 未移入焦点 | 在 `#learn/cpp_ref` 页按 `Ctrl+I` 打开右侧学习助手，随后按 `Esc` 收起 | 改前 `Ctrl+I` 展开 `[data-testid="assistant"]`，但 `activeElement` 仍停留在页头旧控件 | **推测**：键盘用户按快捷键打开导师/语法/源码抽屉后仍需多次 `Tab` 才能进入面板切换标签 | 在 `AssistantDock` 打开后的 `requestAnimationFrame` 中，仅当焦点尚未落入抽屉内（保留 `SyntaxHelp` 搜索框自动聚焦）时聚焦当前活动标签按钮 |

## 本轮只解决的一项

- **改动前的原文、组件与触发条件**
  - `src/features/Engineering.jsx`：`guide-output` 无 `tabIndex` 且仅调用 `scrollIntoView`；`guide-retry` 仅调用 `show(null); choose(null)`。
  - `src/features/workbench/AssistantDock.jsx`：`open` 为 `true` 时只保存 `back.current = document.activeElement`，未聚焦抽屉内部控件。
- **调整后的原文或行为，保留了哪些技术条件**
  - `Engineering.jsx`：为 `guide-output` 增加 `tabIndex={-1}` 与 `:focus-visible` 样式，结果返回时调用 `response.current.focus({preventScroll:true})`；点击 `guide-retry` 置位 `retryFocus` 标志，待 React 提交并解除 `<fieldset disabled>` 后聚焦首个 `guide-pick`（首次进入页面不抢焦点）。
  - `AssistantDock.jsx`：新增 `dock` 引用与 `activeTab` 引用（保持 `useEffect([open])` 依赖不变，切换内部 Tab 不重触发开闭逻辑），在 `open` 变 `true` 时若抽屉内尚未获得焦点，则聚焦 `[data-testid="assistant-<tab>"]`；保留 `SyntaxHelp` 自身聚焦输入框的行为以及 `Esc` 返回 `back.current` 的原有逻辑。
- **为什么选这个方案，可能引入什么误解**
  - 方案不改动任何课程文案、判题结果或现有 `data-testid`，且通过 `retryFocus` 标志和 `dock.current.contains(document.activeElement)` 判断避免误抢初始焦点或搜索框焦点。
  - 局限：若抽屉被打开后用户在 `requestAnimationFrame` 之前立即切换工作区，`dock.current` 已卸载或隐藏时调用会被安全跳过。
- **如何在同一份示例上撤回并对照**
  - 执行 `git checkout b352c6b -- src/features/Engineering.jsx src/styles/engineering.css src/features/workbench/AssistantDock.jsx tests/engineering-ui.mjs tests/studio-ui.mjs` 后在 `#learn/cpp_ref` 重跑相同键盘路径即可复现改前丢焦行为。

| 复核步骤 | 改前实际结果 | 改后实际结果 | 结论与证据 |
| --- | --- | --- | --- |
| 找到任务和输入输出 | 正常 | 正常，无改动 | 无回归 |
| 预测、编译、定位错误 | 点击 `本地编译运行` 后 `activeElement` 掉回 `body`（`focusedCount = 0`） | 点击 `本地编译运行` 后焦点直接落在 `[data-testid="guide-output"]`（`outFocused: 1`, `bodyFocused: 0`） | **通过**；预览实测 + `tests/engineering-ui.mjs` 7 课全断言通过 |
| 看提示、修改、重练 | 点击 `再试一次` 后 `activeElement` 掉回 `body` | 点击 `再试一次` 后焦点自动回到首个选项 `A 12 15`（`[data-testid="guide-pick"]`, `bodyFocused: 0`） | **通过**；预览实测 + `tests/engineering-ui.mjs` 通过 |
| 桌面与窄屏、深浅色、键盘 | `Ctrl+I` 打开右侧助手后焦点停留在页头旧控件 | `Ctrl+I` 将焦点移入 `[data-testid="assistant-coach"]`，按 `Esc` 收起抽屉并把焦点还原到原触发项 `A 12 15` | **通过**；预览实测 + `tests/studio-ui.mjs` 通过 |
| 刷新后恢复内容 | 正常 | 刷新与原有状态持久化无变化 | 无回归 |

## 交给 Codex

- **提交号和修改文件**：`fbe01d6`（`src/features/Engineering.jsx`、`src/styles/engineering.css`、`src/features/workbench/AssistantDock.jsx`、`tests/engineering-ui.mjs`、`tests/studio-ui.mjs`）。
- **选择器是否变化**：基线 `144` 个静态 `data-testid` 全部保留（`missing: []`）；新增回归断言均基于现有静态 ID。
- **已执行命令**：`node tools/review-frontend.mjs`、`npm.cmd run lint`、`npm.cmd run build`、`node tests/engineering-ui.mjs`、`node tests/studio-ui.mjs`（全部 exit 0）。
- **未执行项目**：全量 `pwsh -NoProfile -File tools/verify.ps1` 留待本批多轮合入前由 Codex 串行执行。
- **留给下一轮的问题**：从 C++ 课程跳入「源码精读」后缺少返回原练习的直接路径（已在第 3 轮处理）。

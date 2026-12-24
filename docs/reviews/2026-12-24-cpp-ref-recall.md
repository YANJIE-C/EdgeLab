# 模拟使用评测 · 传值与引用首轮学习与趁热默写体验

> 说明：本报告基于独立预览环境的真实交互操作与自动化测试输出；所有模拟学习者心理判断均显式标注为「推测」，不代表真实用户访谈结论。未调用真实账号、真实显卡、外部模型或个人论文库。

| 复现条件 | 记录 |
| --- | --- |
| 分支、修改前提交、修改后代码提交或工作区差异 | 分支 `gemini/frontend`；修改前基线 `852b5e3`；修改后代码提交 `26a167a`（改动 4 文件：`src/data/engineering.js`、`src/features/workbench/Learning.jsx`、`src/cpp.css`、`tests/studio-ui.mjs`，`+22/-4`） |
| 应用版本、浏览器、视口、主题、输入方式 | EdgeLab `1.4.0`；内置 Chromium 浏览器与本机 Playwright + Edge；视口 `1440×900`、`390×844`、`320×700`；深色与浅色主题均实测；鼠标点击 + 键盘操作（`Tab`、`Enter`、`Ctrl+Enter`、`Ctrl+B`、`Ctrl+I`、`Esc`） |
| 示例课程、初始进度、预览模式 | `cpp_ref`（传值与引用）、`cpp_const`（只读引用与拷贝）、`thread_index`（线程的全局索引）及 `stream.cu` 教学源码；初始 0/24；独立隔离预览 `node tools/preview-team.mjs`（`http://127.0.0.1:17641`，`EDGELAB_HOME=.local/team-preview`） |
| 模拟角色及任务 | 一年未写 C++、准备切入端侧推理岗位的学习者；在 `cpp_ref` 完成「读任务 → 预测编译 → 运行错误初稿 → 看 L1 提示修正 → 趁热默写并解释何时改用返回值」，再迁移至 `thread_index` 与 `stream.cu` |
| 能判定任务完成的观察结果 | 能从界面区分值拷贝与引用绑定；编译验证输出 `15 15`；修正 `int& total` 后通过全部测试；点击「趁热默写」后原答案完整保留、空白骨架与任务指令一致、可独立写通并核对何时改用按值返回；窄屏与刷新均无异常 |

## 最值得解决的问题

**P0（本轮已修复）**：在 `cpp_ref` 通过后点击「趁热默写」进入独立默写模式时，编辑器会载入清空函数体的 `blank` 骨架（`void addTime(int total, int delta) {\n}`），但顶部固定任务卡 `task-brief` 仍原样显示正常模式要求「`只改 total 的形参声明，让调用者读到 15。保留 void、delta 和函数体。`」（同结构问题也出现在 `cpp_const`，其 `blank` 把函数体改为 `{ return 0; }`，卡片仍写「`只改 readLimit 的形参`」），且折叠态 `.independentGuide` 未提示写完后自查「何时改用按值返回」。该矛盾直接阻断独立默写完成，并可能让刚重建引用概念的新手误以为引用声明失效，因此列为第一优先修复。

| 观察或假设 | 复现路径 | 实际证据 | 对学习的影响 | 建议与代价 |
| --- | --- | --- | --- | --- |
| **已观察（P0，本轮已修）**<br>默写模式任务指令与空白骨架矛盾，且缺少概念边界自查 | 1. `#learn/cpp_ref` 通过后点击 `趁热默写`（`[data-testid="start-recall"]`）<br>2. 对照左侧 `task-brief` 与右侧编辑器源码<br>3. 在 `#learn/cpp_const` 通过后同样点击 `趁热默写` | 改前 `cpp_ref` 编辑器载入 3 行空白函数体 `void addTime(int total, int delta) {\n}`，左侧 `task-brief` 仍显示 `动手试试 只改 total 的形参声明，让调用者读到 15。保留 void、delta 和函数体。`；`cpp_const` 编辑器变为 `{ return 0; }`，卡片仍写 `只改 readLimit 的形参`；`.independentGuide` 仅显示 `先独立写一次。原答案保留在练习版里。` | **推测**：一年未写 C++ 的学习者若字面遵守「只改形参声明、保留函数体」只补 `&`，运行仍返回 `12` 并看到 `先看形参 total 和调用者的 total 是不是同一个对象`，会动摇对引用绑定的理解，也不易主动复盘何时改用按值返回 | 在 `src/data/engineering.js` 新增独立导出 `recallBriefs`（不改动 `briefs` 键集合），并在 `Learning.jsx` 按 `review` 切换 `独立默写` 文本、在 `.independentGuide` 复用已核验的 `l.transfer` 提示自查边界。改动小（4 文件 `+22/-4`）、零接口变更 |
| **已观察（P1，留给下一轮）**<br>「原理与边界 → 编译验证」运行与重试后键盘焦点丢失，`Ctrl+I` 未把焦点移入助手抽屉 | 1. `#learn/cpp_ref` 切到 `原理与边界` → 点 `编译验证`<br>2. 选 `A 12 15` → 点 `本地编译运行`（`guide-run`）<br>3. 点 `再试一次`（`guide-retry`）<br>4. 在页头按 `Ctrl+I` 打开助手抽屉 | 点击 `本地编译运行` 与 `再试一次` 后按钮被卸载替换，焦点均掉回 `document.body`（`focusedCount = 0`）；按 `Ctrl+I` 打开 `[data-testid="assistant"]` 后焦点仍停留在页头旧控件，未进入抽屉 | **推测**：键盘流学习者在错误预测后需重新用 `Tab` 逐项找回输出或选项位置；打开右侧助手也无法直接键盘切换标签或输入提问 | 下一轮给 `guide-output` 增 `tabIndex={-1}` 并在结果到达时 `.focus({preventScroll:true})`，点 `guide-retry` 后把焦点移回首个 `guide-pick`，打开 `AssistantDock` 时聚焦当前活动标签按钮。代价低，需补键盘焦点回归用例 |
| **已观察（P1，涉及 `content/` 与路由，交 Codex 核对）**<br>L1 提示按钮名与界面不一致、默写注释遗漏函数体、`stream.cu` 跳转后 URL 未同步 | 1. `#learn/cpp_ref` 运行初始代码失败 → 打开 `分步提示` → 点 `查看第 1 条提示`<br>2. 进入 `趁热默写` 查看编辑器第 1 行注释<br>3. `#learn/thread_index` → `原理与边界` → `07` → 点 `查看 stream.cu · 第 11–16 行` | 1. L1 显示 `点开“测试怎样调用”。函数执行完，哪一个对象还在？`，但左侧按钮实际为 `查看判题方式与调用代码`<br>2. `content/cpp-borrow.mjs:25` 默写注释为 `// TODO 补全形参，让调用者观察到累计结果`<br>3. 切入 `源码精读` 后地址栏仍保留 `#learn/thread_index` | **推测**：新手按 L1 字面寻找「测试怎样调用」会产生短暂寻路摩擦；从源码页刷新浏览器会意外跳回练习页而非留在 `stream.cu` | `content/` 属 Codex 维护边界，本轮不越界改动，在文末列出具体文件行号与建议由 Codex 统一对齐 |

## 本轮只解决的一项

- **改动前的原文、组件与触发条件**
  - 组件：`src/features/workbench/Learning.jsx`（第 67、77、91 行）、`src/data/engineering.js`（第 6–35 行）、`src/cpp.css`（第 193 行）。
  - 触发条件：在 `cpp_ref` 或 `cpp_const` 通过后点击 `趁热默写`（`work.doc.review === true`），左侧 `task-brief` 渲染 `brief.request`（`cpp_ref` 为 `只改 total 的形参声明，让调用者读到 15。保留 void、delta 和函数体。`；`cpp_const` 为 `只改 readLimit 的形参……`），同时 `.independentGuide` 仅渲染 `先独立写一次。原答案保留在练习版里。` + `展开讲解`。
- **调整后的原文或行为，保留了哪些技术条件**
  - 在 `src/data/engineering.js` 新增独立导出 `recallBriefs`（保留 `Object.keys(briefs)` 7 键不变，完全兼容 `tests/engineering.mjs`）：
    - `cpp_ref`：`补全 total 的形参声明和函数体内的累加语句，让调用者读到 15。保留 void 和 delta。`
    - `cpp_const`：`补全 readLimit 的形参声明并返回 threshold，让它能接收只读的 Config 且不触发复制。保留结构体和计数器。`
  - 在 `src/features/workbench/Learning.jsx` 中：默写态下 `task-brief` 粗体标签切为 `独立默写` 并优先读取 `recallBriefs[l.id]`；点击 `回原题`（`review === false`）立刻恢复 `动手试试` 与原 `brief.request`。
  - 在 `.independentGuide` 中保留 `.independentGuide .btn`（`展开讲解`）与原答案保留说明，并补充基于已有 `l.transfer` 的 `写完后自查边界` 区块（`cpp_ref` 显示：`把函数改成只计算新总和并返回，调用方保留旧总和。说出这种接口更适合做哪类实验。`；`cpp_const` 显示：`把 Config 换成一个单独的 int。重新判断是否还要使用引用。`）。
  - 保留的技术边界（对照 `docs/ENGINEERING_NOTES.md`）：不提前泄露 `&` 或 `const Config&` 写法；不改变原题语义、判题逻辑、复习间隔策略或任何 `data-testid`。
- **为什么选这个方案，可能引入什么误解**
  - 选择原因：直接消除 `cpp_ref` / `cpp_const` 在默写模式下的硬性指令冲突，同时在最需要巩固「何时按值返回」的节点（默写卡）直接复用仓库中已核验的 `l.transfer` 文案，零新增技术风险。
  - 潜在局限 / 误解点：
    1. 未列入 `recallBriefs` 的其他课程在默写模式仍沿用 `brief.request`（已脚本扫描全部 44 节主课，仅 `cpp_ref` 与 `cpp_const` 存在「`request` 要求只改形参/保留函数体，但 `blank` 清空或改写了函数体」的矛盾；若后续 `content/` 调整其他课 `blank`，需同步补充 `recallBriefs`）。
    2. `cpp_ref` 默写区第 1 行编辑器注释（`content/cpp-borrow.mjs:25`）仍写 `补全形参`，待 Codex 核对同步，否则注释颗粒度仍略窄于任务卡。
- **如何在同一份示例上撤回并对照**
  - 执行 `git checkout 852b5e3 -- src/data/engineering.js src/features/workbench/Learning.jsx src/cpp.css tests/studio-ui.mjs`，重新运行 `node tools/preview-team.mjs`，在 `#learn/cpp_ref` 通过后点击 `趁热默写` 即可直接对比 `task-brief` 与 `.independentGuide` 的改前/改后差异。

| 复核步骤 | 改前实际结果 | 改后实际结果 | 结论与证据 |
| --- | --- | --- | --- |
| 找到任务和输入输出 | `cpp_ref` 首屏 0 点击可见 `addTime`、`total` 与 `12 -> 15`；进入 `趁热默写` 后编辑器清空函数体，但 `task-brief` 仍显示 `只改 total 的形参声明……保留 void、delta 和函数体` | 正常模式保持 `动手试试 只改 total 的形参声明……保留 void、delta 和函数体`；进入 `趁热默写` 后立刻切为 `独立默写 补全 total 的形参声明和函数体内的累加语句，让调用者读到 15。保留 void 和 delta。`；`cpp_const` 同步切为补全形参并返回 `threshold` | **通过**；改后在 `cpp_ref` / `cpp_const` 预览实测一致，并新增 `tests/studio-ui.mjs` 断言覆盖切换与回原题恢复 |
| 预测、编译、定位错误 | `原理与边界 → 编译验证` 选错 `A 12 15` 编译输出 `15 15` 并解释两对象独立；初始代码运行返回 `1 / 8 通过`（`01: 12, 3 -> 预期 15 / 实际 12`）；编译运行与重试按钮存在焦点丢失 | 未改动预测与编译逻辑，运行 `tests/engineering.mjs` 与 `tests/engineering-ui.mjs` 全部通过（7 课真实本地编译、错误预测、重试与另存均通过） | **无回归**；焦点丢失留作下一轮专项处理 |
| 看提示、修改、重练 | 初始失败后仅看 L1（提示文案提到旧名「测试怎样调用」），改 `int& total` 后通过并排期 `1 天后再默写一次`；进入默写后无边界追问 | `cpp_ref` 默写区直接显示 `写完后自查边界`（`l.transfer`），按更新后的默写指令独立写出 `int& total` 与 `total += delta;`，`Ctrl+Enter` 编译通过（`10 / 10 通过`）；点 `回原题` 后原答案与正常任务卡完整恢复 | **通过**；`tests/studio-ui.mjs` 与 `tests/cpp-ui.mjs` 全通过 |
| 桌面与窄屏、深浅色、键盘 | `1440×900`、`390×844`、`320×700` 深浅色均 0 横向溢出；`Ctrl+B` 焦点正常，`Ctrl+I` 未移入焦点 | 默写模式在 `1440×900`、`390×844`、`320×700` 深色与浅色下均 `0` 溢出、`.independentGuide`/`.independentRow`/`.recallCheck` 自动换行无遮挡；键盘聚焦 `展开讲解` 按 `Enter` 正常展开推演 | **通过**；预览实测 + `tests/cpp-layout.mjs`（`1440/1070/390/320` 均 `checked 0`） |
| 刷新后恢复内容 | 刷新保留主题、通关状态、默写态与原答案，但刷新后仍呈现矛盾指令 | 在 `cpp_ref` 默写态刷新页面后，正确恢复 `独立默写` 任务卡、已保存的默写代码、`10 / 10 通过` 与浅/深色主题；点 `回原题` 再次确认原答案逐字节完好 | **通过**；预览实测 + `tests/cpp-ui.mjs`（`blank review and reload OK`） |

## 交给 Codex

- **提交号和修改文件**
  - 代码与测试提交：`26a167a`（分支 `gemini/frontend`，基于 `852b5e3`）
  - 评测报告提交：本文件 `docs/reviews/2026-12-24-cpp-ref-recall.md`（紧随 `26a167a` 提交）
  - 修改文件清单：
    - `src/data/engineering.js`（新增导出 `recallBriefs`，不改动 `briefs`）
    - `src/features/workbench/Learning.jsx`（默写态切换 `task-brief` 文本，在 `.independentGuide` 展示 `l.transfer` 边界自查）
    - `src/cpp.css`（调整 `.independentGuide` 纵向布局，新增 `.independentRow` 与 `.recallCheck`）
    - `tests/studio-ui.mjs`（补充默写态 `task-brief`、`.independentGuide` 与 `回原题` 恢复断言）
    - `docs/reviews/2026-12-24-cpp-ref-recall.md`（本评测报告）
- **选择器是否变化，涉及哪些测试**
  - **无变化**：`node tools/review-frontend.mjs` 验证 `baselineSelectors: 144`、`currentSelectors: 144`、`missing: []`、`needsOwnerReview: []`。
  - 涉及测试：新增断言在 `tests/studio-ui.mjs`；兼容 `tests/engineering.mjs`、`tests/cpp-ui.mjs`、`tests/cpp-layout.mjs`、`tests/engineering-ui.mjs` 与 `tests/live-cpp.mjs`（保留 `.independentGuide .btn`）。
- **实际执行的命令、结果和未执行的项目**
  - 已执行并全部通过（exit 0）：
    - `node tools/review-frontend.mjs`（`filesChanged: 4`，`needsOwnerReview: []`，`144/144` 选择器保留；报告落盘后将再跑一次核对 5 文件）
    - `npm.cmd run lint`（0 warning / 0 error）
    - `npm.cmd run build`（`Built 20 outputs · 1841 kB client`）
    - `node tests/engineering.mjs`（54 份讲解 + 7 课独立 C++17 编译通过）
    - `node tests/studio-ui.mjs`（含新增默写指令与边界自查断言，通过）
    - `npm.cmd run test:cpp-ui`（`cpp-ui`、`cpp-reading`、`cpp-copy-ui`、`cpp-layout` 4 档宽度 0 溢出、`visual-studio`、`placement-ui`、`engineering-ui` 全部通过）
  - 未执行的项目（建议 Codex 合入前在 `pwsh -NoProfile -File tools/verify.ps1` 中补跑）：
    - `npm run test` 全集（本轮单跑了 `tests/engineering.mjs`，其余 12 个后端/策略脚本未改未重跑）
    - `npm run test:ui` 其余子项（本轮单跑了 `tests/studio-ui.mjs`）
    - `npm run test:desk`、`test:cpp`、`test:mentors`、`test:ptx`、`test:zotero`
- **需要核对的工程结论或接口/内容建议**
  1. **`content/cpp-borrow.mjs:33`（L1 提示按钮名不一致）**：
     - 输入：在 `#learn/cpp_ref` 打开 `分步提示` 并点击 `查看第 1 条提示`。
     - 当前表现：显示 `点开“测试怎样调用”。函数执行完，哪一个对象还在？`，而 `src/CppLesson.jsx:109` 的界面控件名称为 `查看判题方式与调用代码`。
     - 预期输出：建议由 Codex 将 L1 提示更新为 `点开“查看判题方式与调用代码”。函数执行完，哪一个对象还在？`（或统一双方措辞）。
  2. **`content/cpp-borrow.mjs:25`（`cpp_ref` 默写骨架注释范围过窄）**：
     - 输入：在 `#learn/cpp_ref` 点击 `趁热默写`。
     - 当前表现：编辑器第 1 行注释为 `// TODO 补全形参，让调用者观察到累计结果`，函数体为空 `{}`。
     - 预期输出：建议同步改为 `// TODO 补全形参和函数体，让调用者观察到累计结果`，与前端 `recallBriefs.cpp_ref` 完全对齐。
  3. **从练习跳入源码精读时 URL hash 未同步（交互/路由一致性）**：
     - 输入：在 `#learn/thread_index` → `原理与边界` → `07` 点击 `查看 stream.cu · 第 11–16 行`。
     - 当前表现：工作区已切换至 `源码精读`（`stream.cu` L11–16），但 `window.location.hash` 仍停留在 `#learn/thread_index`；若用户此时刷新页面，会回到练习页而不是源码页。
     - 预期输出：进入源码精读时是否应同步 hash（如 `#source` 或带行号参数），请 Codex 结合现有路由恢复策略评估。
  4. **开发预览重启后的 403 提示观察**：重启 `preview-team.mjs` 后若已有旧标签页未刷新，首次 `POST /api/review` 返回 `403`（`本机连接已更新，请刷新页面后重试。`），刷新后恢复正常——符合预期 CSRF/token 防护机制，记录备查。
- **留给下一轮的一个问题和最低成本的验证方法**
  - 问题：「原理与边界 → 编译验证」（`src/features/Engineering.jsx`）点击 `本地编译运行` 与 `再试一次` 后的键盘焦点丢失，以及 `Ctrl+I` 打开 `AssistantDock` 后焦点未进入抽屉。
  - 最低成本验证方法：在 `#learn/cpp_ref` 打开「原理与边界 → 编译验证」，纯键盘选中选项 A 后按 `Enter` 触发编译，验证 `document.activeElement` 落在 `[data-testid="guide-output"]`；再按 `Tab`/`Enter` 点击 `guide-retry`，验证焦点回到首个 `[data-testid="guide-pick"]`；在编辑页按 `Ctrl+I` 验证焦点进入 `[data-testid="assistant"]` 内控件，按 `Esc` 恢复到触发前控件。

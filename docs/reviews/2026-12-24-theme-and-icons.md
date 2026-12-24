# 模拟使用评测 · 白红/黑蓝双主题与定制图标重构（第 5 轮）

> 说明：本轮基于用户明确提出的视觉偏好（白天白红、晚上黑蓝、重新设计图标）与实机双主题截图验收完成，同时针对用户提出的「本地 VS Code 插件功能与同步更新」给出后端架构边界说明与交接建议。

| 复现条件 | 记录 |
| --- | --- |
| 分支、修改前提交、修改后工作区范围 | 分支 `gemini/frontend`；修改前基线 `fd56bf3`；改动均限定在 `src/` 与 `docs/reviews/`（零越界文件，`148/148` 静态 `data-testid` 全保留） |
| 应用版本、浏览器、视口、主题、输入方式 | EdgeLab `1.4.0`；Playwright + Edge `1440×900` 实机截屏验收（实训台 + 推理实验室），并执行全量 6 项 `tools/verify.ps1`（覆盖 `320–1920px` 32 档布局与深浅主题） |
| 示例课程、预览模式 | `cpp_ref`（实训台）、`推理实验室 → 性能对照`；隔离测试环境 |
| 目标与完成判据 | 夜间呈现高对比黑蓝（曜石黑 + 钴蓝），日间呈现纯粹白红（瓷白 + 瑞士深红），无残留青绿硬编码光晕；品牌图标与 6 个工作区导航图标重构并自适应主题；不破坏任何既有尺寸契约、对比度与自动化测试 |

## 视觉重构清单

1. **双身份配色体系（`src/styles/tokens.css` + `src/app.jsx` + `src/index.html`）**：
   - **夜晚黑蓝（`:root`）**：曜石黑阶梯底色（`#06080c` → `#0a0d14` 编辑器 → `#101520` 画布 → `#151c2b` 浮层）搭配高可读钴蓝主色（`--accent: #4d97ff`、主按钮深墨文字 `#040d1f`，实测对比度 >5.5:1），同步更新 3D 推演图与 Monaco 深色语法配色。
   - **白天白红（`[data-theme="light"]`）**：纯净白/微暖瓷白底色（`#ffffff` / `#faf8f8` / `#f5f2f2`）搭配瑞士深红主色（`--accent: #c81e2b`、白字主按钮，对比度 5.77:1），行内代码改为克制宝石红胶囊，次级辅助色收敛为建筑深岩灰（`#475061`）避免无关亮蓝干扰白红整体感，同时保留翡翠绿（`#047857`）通过状态与明确图标区分报错态。
   - **彻底清理残留青绿硬编码**：移除 `base.css`、`cpp.css`、`files.css`、`hub.css`、`library.css`、`pages.css`、`visual.css` 中 13 处旧版 `#4adabb` / `#54e2c9` / `#365851` 等青绿阴影与边框，全部收敛为语义 token；修正 `.label.mint` 仅在含通过图标（`:has(svg)`）时走 `--success`，普通主色胶囊与主题主色保持一致。
2. **定制图标重构（`src/mark.svg`、`src/shared.jsx`、`src/shell/Icons.jsx`、`src/shell/Top.jsx`、`src/styles/shell.css`）**：
   - 全新几何「精密边缘芯片 E」品牌标志：静态 `src/mark.svg`（favicon 与桌面 `.ico` 源）与主题自适应内联 `<Mark/>`（白天自动白红、夜晚自动黑蓝）。
   - 新增 `src/shell/Icons.jsx` 定制 6 枚双色几何工作区图标（实训台、源码精读、实验室、论文库、面试训练、代码库），激活态带微透明双色填充与左侧主色光条；重绘 `<CppIcon/>` 为主题协调的圆角芯片徽标。
3. **VS Code 工作区提示优化（`src/Dialogs.jsx`）**：
   - 在设置面板明确说明内置编辑器与本机 VS Code 插件的衔接方式（点击「VS Code」直接唤起本机 VS Code 与全部已装插件，首次打开信任工作区后保存即同步回实训台）。

## 交给 Codex 的后端协作建议：本地 VS Code 插件同步管理

- **现状与技术边界**：EdgeLab 页面内的代码框基于浏览器端 **Monaco Editor**，无法直接加载桌面 VS Code 的 Node.js 扩展宿主（`.vsix` 插件）；点击「VS Code」按钮调用 `core/vscode.mjs` 启动本机 `Code.exe` 时，本身**未隔离插件目录**（直接共享用户本机 `~/.vscode/extensions`），若打开时插件未激活通常是工作区处于 VS Code 受限模式（Workspace Trust）。
- **建议由 Codex 评估的新增后端能力（如需在 EdgeLab 内统一查看/下载并与本机 VS Code 双向同步插件）**：
  1. `POST /api/vscode-extensions`（只读）：调用 `code --list-extensions --show-versions`（或读取 `~/.vscode/extensions/extensions.json` 元数据），返回 `{ ok, extensions: [{ id, version }] }`，供 EdgeLab 在设置/代码库展示已装插件及同步状态；失败时返回 `{ ok: false, error }` 且不影响离线编辑。
  2. `POST /api/vscode-extension-install`（显式用户确认触发）：校验合法扩展 ID 格式（`/^[a-z0-9-]+\.[a-z0-9-]+$/i`），调用 `code --install-extension <id>` 直接写入用户真实 `~/.vscode/extensions`，从而实现「在 EdgeLab 下载 → 本机 VS Code 立即可用；在本机 VS Code 下载 → EdgeLab 刷新立即可见」的同源同步。
  3. 同步更新 `tools/icon.mjs` 以直接渲染新版 `src/mark.svg` 生成 `assets/EdgeLab.ico`（移除旧版针对 `<path d="M24 2` 的字符串替换）。

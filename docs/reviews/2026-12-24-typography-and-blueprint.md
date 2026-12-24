# 2026-12-24 迭代报告：全局字体粗细排版系统与多工科研究蓝图构建台

## 1. 问题背景（实际观察）
- **长时间阅读字形偏细**：在 Windows 默认白红浅色主题下，`Microsoft YaHei UI` 以 `14px`、`400` 字重且 `:root` 开启 `font-synthesis: none` 渲染，笔画偏细导致阅读疲劳；同时用户希望能自由切换字体、调节字号大小与粗细并应用到全局。
- **跨工科方向扩展需求**：用户希望 EdgeLab 不仅服务于端侧推理方向，还能让任意工科方向的研究生/开发者按自身课题设定研究方向与阶段计划，通过本机 **Codex** 或 **Gemini** 直接生成学习计划、可导入核验的实训题 JSON 及整仓改造方案，并提供配套开源指南文档。

## 2. 本轮改动清单
- **全局字体、字号与粗细系统**：
  - 新增 [`src/typography.js`](../../src/typography.js)：提供 10 套精选字体（含 Windows 原生可变字重 `Noto Sans SC` / `Noto Serif SC`、华文中宋、经典宋体、微软雅黑、等线、楷体、仿宋、黑体及自定义本机字体）、5 套代码字体、5 档正文字重（`350/400/450/500/600`）、3 档代码字重（`400/500/600`）、`85%–130%` 全局缩放与 4 套一键预设（默认 / 清晰黑体 / 护眼宋体 / 大字加粗）。持久化存于 `localStorage`（`edge:typography`），默认状态下与原布局像素一致。
  - 新增 [`src/TypographyPopover.jsx`](../../src/TypographyPopover.jsx) 与 [`src/styles/typography.css`](../../src/styles/typography.css)：在左侧活动栏提供非遮挡实时 `Aa` 排版浮层（`data-testid="typography-toggle"` / `typography-popover`），并嵌入「个性化设置」弹窗；默认保留论文译文为宋体，支持按需勾选「译文跟随全局字体」。
  - 更新 [`src/Editor.jsx`](../../src/Editor.jsx)：订阅 `edgelab:typography` 事件，实时向所有挂载的 Monaco 编辑器同步 `fontFamily` 与 `fontWeight`。
- **多工科「研究方向与构建计划」工作台（接入本机 Codex / Gemini）**：
  - 新增 [`src/blueprintData.js`](../../src/blueprintData.js)、[`src/DomainBlueprint.jsx`](../../src/DomainBlueprint.jsx) 与 [`src/styles/blueprint.css`](../../src/styles/blueprint.css)：内置 8 套典型工科方向模板（端侧推理、机器人/SLAM、嵌入式/RTOS、视觉/多模态、通信/信号处理、HPC/体系结构、自动驾驶、自定义工科），支持结构化研究画像、阶段清单勾选/增删/Markdown 批量导入、导出 `.md` 蓝图，并在右侧直接挂载本机 Codex / Gemini `<Coach />` 提供「生成阶段计划 / 生成实训题 JSON / 整仓定制方案」三个一键提示词入口（附带蓝图与 `core/catalog.mjs` 单题校验规范，预览确认后发送）。
  - 更新 [`src/Coach.jsx`](../../src/Coach.jsx)、[`src/Workshop.jsx`](../../src/Workshop.jsx)、[`src/Dialogs.jsx`](../../src/Dialogs.jsx)、[`src/Hub.jsx`](../../src/Hub.jsx) 与 [`src/shell/Top.jsx`](../../src/shell/Top.jsx)：打通活动栏指南针入口（`data-testid="open-blueprint"`）、`Ctrl+K` 搜索入口及「导入生成的题目 JSON」直达 `Workshop` 导入页；修复 `Coach` 首次加载 `mentor-library` 时预填提示词竞态。
- **视觉细节修正**：
  - 更新 [`src/base.css`](../../src/base.css)：将 `.toast` 背景改为不透明混色 `color-mix(in srgb, var(--accent) 12%, var(--surface-elevated))`，避免浮层提示压在弹窗底部按钮上产生文字透叠。
- **自动化回归与截图验证**：
  - 扩充 [`tests/studio-ui.mjs`](../../tests/studio-ui.mjs) 覆盖全局排版切换/字重/缩放/重置与研究方向蓝图模板切换及提示词装填（不触发真实模型发送）。

## 3. 验证记录
- `node tools/review-frontend.mjs`：`needsOwnerReview: []`，基线 `152` 个 `data-testid` 零缺失（新增 12 个测试选择器）。
- `npm run lint`（`--max-warnings 0`）与 `npm run build` 全部通过。
- Playwright 实测：`tests/studio-ui.mjs`、`tests/layout.mjs`（32 档宽度 320–1920px）、`tests/mentors-ui.mjs`（27 场景）及白红/黑蓝多字重与蓝图弹窗视觉截图验收通过。

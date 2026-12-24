# EdgeLab for Zotero 插件与论文库配置指南

本目录内置了可直接安装的 **EdgeLab for Zotero** 桥接插件（源码位于仓库 [`bridge/`](../../bridge) 目录，由 [`tools/build-bridge.ps1`](../../tools/build-bridge.ps1) 构建，完全开源、仅监听本机回环地址 `127.0.0.1`）。

## 一、安装步骤（Zotero 7 / 10）

1. **开启 Zotero 本地 API**：
   - 打开 Zotero → **编辑 / 设置（Settings）** → **高级（Advanced）**；
   - 勾选 **「允许此计算机上的其他应用程序与 Zotero 通信（Allow other applications on this computer to communicate with Zotero）」**。
2. **安装内置桥接插件**：
   - 打开 Zotero → **工具（Tools）** → **插件（Plugins / Add-ons）**；
   - 点击右上角齿轮 → **Install Add-on From File...**；
   - 选择本目录中的 **`EdgeLab-for-Zotero-1.2.1.xpi`**（或自行运行 `pwsh -File tools/build-bridge.ps1` 重新打包）。
3. **验证连接**：
   - 保持 Zotero 开启，在 EdgeLab 中切换到 **「论文库」**，点击刷新即可看到你的个人分类树、PDF 附件、高亮批注，并支持双向同步与分类管理。

## 二、推荐搭配的开源 Zotero 插件

| 插件名称 | 用途 | 获取方式 |
| --- | --- | --- |
| **EdgeLab for Zotero**（内置） | 桥接 EdgeLab 论文库：分类同步、PDF 导入、触发 Zotero 翻译与 PDF2zh | 本目录 `EdgeLab-for-Zotero-1.2.1.xpi` |
| **Translate for Zotero** (`zotero-pdf-translate`) | 划词翻译与多引擎翻译；安装后可在 EdgeLab 论文阅读器中开启 **「划词即译」**（自动去除 IEEE/ICME 边栏行号、以宋体浮窗展示并支持拖动和缩放） | https://github.com/windingwind/zotero-pdf-translate/releases |
| **Better BibTeX for Zotero** | 生成规范 Citation Key 与自动导出 `.bib` 参考文献，方便论文写作 | https://github.com/retorquere/zotero-better-bibtex/releases |
| **PDF2zh（可选）** | 整篇学术 PDF 双语对照翻译（保留公式与排版） | https://github.com/Byaidu/PDFMathTranslate |

## 三、离线翻译备选
若不启用 Zotero 在线翻译，EdgeLab 论文阅读器同样支持「本机离线」翻译与选中段落直接发送给本机 Codex / Gemini 导师精讲。

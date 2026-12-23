# EdgeLab Open

面向本机的论文与代码工作区，当前是发布前候选版。包含 Zotero 个人文库、PDF 阅读、划词翻译、按页笔记、代码文件树、Monaco 编辑器和单文件 C++17 运行器。可以完全在本地保存资料。

## 运行

在项目根目录使用 Node.js 24 和 pnpm 11。以下命令在 Windows 上验收。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build
pnpm test
pnpm start
```

打开 [本机页面](http://127.0.0.1:17439/)。如需改端口，启动前设置 `EDGELAB_PORT`。服务只绑定本机回环地址。请保留同源校验，不要直接将服务转发到公网。退出时在启动终端按 Ctrl+C。

## 论文

- 点击「新建分类」并选择 EdgeLab 本地，可用多层分类整理文章。选择多篇后点「归类」，可以添加、移动或移出。右键分类可修改名称或移动层级。
- 左侧放大镜能按名称查找嵌套分类和标签。选中文献行后用上下键移动，Shift 连选，Ctrl+A 全选，F2 编辑。Delete 会先弹出确认框。双击侧栏分隔线还原宽度。
- 「导入 PDF」会保留副本，每个文件上限 128 MiB。「临时打开」不保留文件副本。扫描件没有文本层时不能直接划词。夜间阅读会改变图表颜色，可切回原色。
- 使用 Zotero 时，在桌面端高级设置里打开本地 API。服务默认连接 `127.0.0.1:23119`，可通过 `EDGELAB_ZOTERO_PORT` 指定 Zotero 的本地端口。打开文库即可读取个人条目、分类和附件信息。[本地 API 说明](https://www.zotero.org/support/dev/web_api/v3/local_api)
- 桥接插件可选，面向 Zotero 10。在 PowerShell 7 执行 `./tools/build-bridge.ps1`，从 Zotero 的「工具 → 插件」中选择从文件安装输出的 XPI。刷新文库，在「插件与连接」核对状态。可在同一窗口禁用或卸载。候选包没有在线更新服务，清单内使用保留的 .invalid 域名。
- 确认写入 Zotero 时会直接修改个人库，后续同步遵循 Zotero 设置。插件通过 Zotero 的[客户端接口](https://www.zotero.org/support/dev/client_coding/javascript_api)工作。删除只移入回收站。删除分类前先移走子分类，普通条目与其他分类保留。新增的 PDF 可以独立存放，也可以作为普通条目的附件。
- 本地插件必须安装在 Zotero 内。选段翻译可调用 [Translate for Zotero](https://github.com/windingwind/zotero-pdf-translate)。全文翻译可交给 [PDF2zh](https://github.com/guaguastandup/zotero-pdf2zh)。在「本次服务」可临时切换选段翻译服务，保留原先偏好。点击发送前核对选段或整份 PDF、服务和授权。第三方可能收到数据并计费。全文接口依赖插件内部实现，升级后请再次测试，必要时回到 Zotero 阅读页操作。

## 阅读已有的 Zotero 批注

从个人库打开 PDF，点击右上「批注」后才会读取这个附件的标注，使用本机 [Zotero API](https://www.zotero.org/support/dev/web_api/v3/local_api)。可按页、颜色、文字或标签筛选。点击摘录定位页面，点击「加入笔记」保留文字与回跳链接。「送到翻译框」只填入选段。位置跟随 PDF 页面缩放，图像与手写内容请回原生阅读器查看。笔记由应用保存在本地，不会写回 Zotero。

## 可选离线翻译

```sh
cd offline
pnpm install --ignore-scripts --frozen-lockfile
python fetch_model.py
cd ..
```

Python 3.10 或更新版本即可。安装会联网下载并校验约 120 MB 的 [OPUS-MT 英译中 ONNX 模型](https://huggingface.co/Xenova/opus-mt-en-zh) 及分词文件。权重没有放进本仓库。原模型及训练说明见 [Helsinki-NLP](https://huggingface.co/Helsinki-NLP/opus-mt-en-zh)。刷新论文库后，选中英文打开「翻译 → 在本机翻译」。只加载本机模型，最多 1,600 字符。机器译文有误差，术语请核对原文。

## 代码

- 在「代码库」新建子目录、文件或导入 UTF-8 文本，单个文件限 512 KiB。Ctrl+S 立即保存。最多显示 12 个文件标签，关闭标签前会先保存。标准输入、光标位置和最近一次输出按文件在当前会话内保留。修改前保留同一路径最近 25 份内容。磁盘修改冲突时可另存副本。
- 「创建示例」生成 C++17 程序，Ctrl+Enter 在单文件 WASI 环境运行。代码最多 20,000 字符，标准输入最多 12,000 字符，编译器冷启动和首次编译合计最长 45 秒，已加载时编译最长 15 秒，执行最长 2 秒。只适合自己的练习，不提供多用户隔离。其他语言可编辑，执行请使用自己的开发环境。
- 项目可识别常见安装位置，也可用 `EDGELAB_VSCODE` 和 `EDGELAB_ZOTERO` 指定桌面程序。

## 本地数据与发布说明

关闭服务后备份 `.local` 与 `practice`，或使用 `tools/backup.ps1` 备份文献副本、笔记与支持的代码文件。备份存入 `.local/backups`。Zotero 文库和浏览器本地选项、术语、未保存草稿请独立管理。桥接凭据位于用户主目录的 `.edgelab-zotero`，按启动会话生成，切勿公开。向 Zotero 导入 PDF 时先在该目录暂存一份文件，正常完成后清理。

发布前请由权利人确认许可证、第三方依赖声明、产品名称和发布范围。当前包只供本地检查，不含第三方插件、模型权重、个人论文、个人代码、云主机地址或账户数据。

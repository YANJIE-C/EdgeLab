# 真实反馈迭代 · 论文阅读器 Zotero 式划词即译、宋体排版与审稿行号过滤（第 6 轮）

> 说明：本轮直接针对用户在真实阅读 ICME 审稿 PDF 时截图反馈的 3 项高频体验痛点完成改进，严格保留外部翻译服务的显式授权边界与既有全部测试契约。

| 复现条件 | 记录 |
| --- | --- |
| 分支、修改前提交 | 分支 `gemini/frontend`；修改前提交 `1182ba3`（第 5 轮双主题与定制图标）；改动均在 `src/`、`tests/translation-ui.mjs` 与本报告内 |
| 真实反馈依据 | 用户上传的 2 张对比截图（Zotero 划词直译浮窗 vs EdgeLab 论文阅读器划选带审稿行号 PDF 出现 `multi-2`、`sensor3`、`adaptive4`、`sensor5` 污染且需手动点提交） |
| 完成判据 | 1. 审稿 PDF 左右页边行号不进入选区且粘连数字被自动清洗；2. 开启「划词即译」后选中正文 200ms 内自动翻译并弹出宋体浮窗（免点提交），关闭时仍保持手动确认不偷跑外部请求；3. 译文统一采用宋体排版 |

## 解决的三项真实问题

1. **审稿页边行号污染与 PDF 断行清洗（`src/pdfClean.js` + `src/PdfView.jsx` + `src/pages.css`）**：
   - **DOM 层拦截**：PDF.js 文本层渲染完毕后，`suppressMarginLineNumbers` 检测位于页宽左右最外侧（`<11.5%` 或 `>88.5%`）、纵向连续递增的纯数字行号列（`>=4` 个且至少 3 组步进 `1–5`），自动标记 `.pdfLineNum`（`user-select: none; pointer-events: none; aria-hidden="true"`），划选正文时不再误选页边行号。
   - **选区提取与文本兜底清洗**：`extractPdfSelectionText` 克隆选区并移除 `.pdfLineNum` 节点；`cleanPdfSelection` 进一步剥离粘连在行尾/行首的递增审稿行号（如 `multi-2`、`sensor3`、`adaptive4`、`sensor5`）并智能拼接英文断词/段内换行，保留正常数字、表格编号与分段。
2. **Zotero 式「划词即译」与浮窗直译（`src/PaperReader.jsx` + `src/Translation.jsx` + `src/pages.css`）**：
   - 新增持久化偏好开关 **`划词即译`**（同时提供在翻译面板顶部与划词工具栏 `.selectTools` 的一键开关）及持久化引擎偏好（记住 `Zotero 翻译` / `本机离线` 选择）。
   - 默认保持关闭以满足「未授权不向外部服务发送选段」的隐私契约；用户一键开启后，划选正文 200ms 自动翻译并在 PDF 画布弹出 `[data-testid="float-translation"]` 浮窗（支持一键复制、加入本页笔记、切换面板、报错重试/切离线），同时同步至右侧翻译面板。
3. **宋体译文排版（`src/styles/tokens.css` + `src/library.css` + `src/pages.css`）**：
   - 新增 `--font-song`（`SimSun / NSimSun / Songti SC / STSong / Noto Serif CJK SC / serif`），统一应用于右侧 `.translationResult p`、划词浮窗 `.floatTransBody` 与历史译文预览 `.transRecent span`（`15px / 1.88` 行高）。

## 验证结果

- `node tools/review-frontend.mjs`：`needsOwnerReview: []`、`baselineSelectors: 148`、`currentSelectors: 151`、`missing: []`。
- `npm.cmd run lint`、`npm.cmd run build`、`npm.cmd run test:desk`（含 `translation-ui` 新增 ICME 行号清洗断言、宋体 `getComputedStyle` 断言、以及开启 `划词即译` 后免点提交自动触发浮窗译文断言）：全部通过（exit 0）。
- 合并前同步补跑 `npm.cmd run test` 与 `node tests/layout.mjs`（32 档视口）。

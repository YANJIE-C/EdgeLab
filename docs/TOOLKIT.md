# 脚手架 · 从第一次运行到独立交付

脚手架是一套可以复用的工程起点。它告诉接手的人从哪里运行程序、安装哪些依赖、输入输出长什么样，以及怎样检查改动有没有破坏结果。PyTorch 是其中一种框架，uv 管理环境，ONNX 描述模型，ONNX Runtime 执行推理。不同工具解决不同环节的问题。

## 第一次用

1. 打开 **课程目录 → 脚手架**。在完整实训台用左下角的 **脚手架**。窄屏可以直接在 30 天日程上方打开当天的推荐课。空白项目页面也有同名入口。
2. 先选一个方向，点 **入门**。读一段场景，按图预测结果，再填一段代码。答错先看提示。第一题通过后，输入条件会变，第二题需要自己重新判断。两题通过才算本节练习完成。
3. **运行示例** 在电脑上运行内置源文件。上方填空只在浏览器中核对，不会作为命令执行。可以下载单个源文件，在 VS Code 修改，也可以回到对应日期的完整练习。打开参考答案、阅读资料和运行示例都不计入答题进度。
4. **GitHub** 跳到当前课的阅读清单。标题打开上游分支的具体章节，**收录版** 固定到当时的文件提交。**问导师** 先打开可编辑的问题。练习答案默认不附带，主动勾选、预览、发送后才会交给所选导师。
5. 做完入门再选 **进阶**。有的进阶课能直接打开工程模板。在 **综合实战** 里运行带接口的双传感器服务并下载工程。尽量关掉参考答案，用失败测试指导自己重写。

每节进度和填空按浏览器、站点和本机学习空间保存。重做只清除本节的两道题。不会勾选 30 天任务，也不改变分步课成绩或复习间隔。换浏览器、换地址或清除站点数据可能看不到旧记录。

## 学习顺序

| 方向 | 入门 | 进阶 | 建议交付 |
| --- | --- | --- | --- |
| PyTorch | 沿特征列拼接标记 | 分清 eval 与求导开关 | 一份能区分零和掉线的输入函数 |
| uv | 运行项目入口 | 用锁文件发现依赖漂移 | 在空目录重建一次环境 |
| scikit-learn | 用训练集拟合标准化 | 用 Pipeline 防止折间泄漏 | 手算两折的均值并比较模型输出 |
| ONNX / ORT | 创建并验证计算图 | 用错误输入顺序做对照 | 指明输入名称、类型、形状和误差阈值 |
| FastAPI / MLOps | 检查字段与响应码 | 在有限预算下决定是否上云 | 保留 200、422、超时和断网用例 |
| 板端 C++ | 正确准备可写的内存 | 拆分计算和端到端延迟 | 写明同步点、预热和重复次数 |
| CUDA / Triton | 处理末块边界 | 检查融合 Softmax 的屏蔽值 | 先用 CPU 核对边界，再设计真卡测量 |

第一次不知道怎么选时，先学 PyTorch 入门和 uv 入门，下载综合工程跑通测试。已经能独立训练模型时，从 ONNX 与服务部分开始。计划做异构推理优化时，再补后两项。C++ 例子通过 C++17 WebAssembly 编译执行，板端延迟和网络都是教学设定。CPU 数值核对无法证明某项优化会在真实 GPU 上加速。

## 运行环境

阅读、提示和换题无需额外安装。C++ 示例使用 EdgeLab 自带的编译器。PyTorch 和 ONNX 使用[分步课的 CPU 环境](GUIDED_STUDY.md)。uv、scikit-learn、FastAPI 和综合示例使用独立的虚拟环境。下面的可选安装步骤需要联网下载 Python 依赖。

~~~powershell
pwsh -NoProfile -File tools/setup-toolkit.ps1 -Python "python"
~~~

使用 Python 3.12 或 3.13。脚本只在仓库的 `.local/tools/toolkit` 下创建环境，发现同名目录会停止。已有兼容环境时，可在启动服务之前设置 `EDGELAB_TOOLKIT_PYTHON` 为该环境中解释器的完整路径。兼容版本见安装脚本。uv 示例还需要该虚拟环境的解释器旁有 uv 可执行文件。安装脚本在 Windows 和 Python 3.12 上做过实际验证。

**把示例变成自己的项目**　下载并解压 `edge-toolkit.zip`，用 VS Code 打开 `edge_toolkit`。在这个目录使用已安装的 uv 执行以下命令，默认不开外部网络服务。

~~~sh
uv sync
uv run python edge_demo.py
uv run python -m unittest -v
uv sync --locked
~~~

首次同步下载依赖并生成 `uv.lock`。工程包有 14 个示例、一个可运行的综合项目、四组测试、逐课指引与依赖声明。它不包含个人记录、上游文章或模型权重。默认安装综合项目所需的依赖，按 README 的说明单独安装可选框架。打包需要可用的 Python。没有本地运行环境时仍可保存单个代码文件。

## 资料如何筛选

下面记录 2026-12-26 的一次人工选读。所有仓库在收录时都未归档，拥有至少 10,000 个 Star，选中的每个文件均有 2026-06-26 以来的提交。Star 属于整个仓库，不能当成章节评分。提交时间取自 GitHub 文件历史的 committer 日期，按 UTC 记录。换图、排版或版本号调整也能改变这个日期。

清单结合专门的课程、教材、练习集和官方技术说明。课程负责学习顺序，官方文档用于核对具体接口。每处阅读任务都由 EdgeLab 编写，外部作品的许可与署名见各自仓库。部分章节是工作坊的讲义入口，视频或笔记本仍在上游平台。

| 直达章节 | 类型 | 仓库 | 收录时 Star | 最近文件提交 |
| --- | --- | --- | ---: | --- |
| [PyTorch 实战课](https://github.com/DataTalksClub/machine-learning-zoomcamp/blob/main/08-deep-learning/pytorch/README.md) | 课程 | DataTalksClub/machine-learning-zoomcamp | 15,127 | [2026-09-10](https://github.com/DataTalksClub/machine-learning-zoomcamp/blob/25ff2bd18bac56daf3a3c18d01705c0aba2bbd87/08-deep-learning/pytorch/README.md) |
| [TinyTorch · 从零写张量](https://github.com/harvard-edge/cs249r_book/blob/dev/tinytorch/src/01_tensor/01_tensor.py) | 课程 | harvard-edge/cs249r_book | 30,619 | [2026-12-23](https://github.com/harvard-edge/cs249r_book/blob/a17fa9564abc9c9eea5c993700625af2d5cb90ec/tinytorch/src/01_tensor/01_tensor.py) |
| [深度学习框架](https://github.com/harvard-edge/cs249r_book/blob/dev/books/vol1/07_frameworks/07_frameworks.qmd) | 教材 | harvard-edge/cs249r_book | 30,619 | [2026-12-25](https://github.com/harvard-edge/cs249r_book/blob/be90f70777aaa94ddb7c2a4744a17a3e6fb293d7/books/vol1/07_frameworks/07_frameworks.qmd) |
| [第一个 uv 项目](https://github.com/astral-sh/uv/blob/main/docs/guides/projects.md) | 官方指南 | astral-sh/uv | 93,865 | [2026-12-17](https://github.com/astral-sh/uv/blob/5fa93ac02c84eea0a6dd6eb672562b94d79a75a6/docs/guides/projects.md) |
| [锁定与同步依赖](https://github.com/astral-sh/uv/blob/main/docs/concepts/projects/sync.md) | 官方指南 | astral-sh/uv | 93,865 | [2026-12-03](https://github.com/astral-sh/uv/blob/9cb8001d817c5f2116f656739774cac1b0eb715f/docs/concepts/projects/sync.md) |
| [从模型到容器服务](https://github.com/DataTalksClub/machine-learning-zoomcamp/blob/main/05-deployment/workshop/README.md) | 工作坊 | DataTalksClub/machine-learning-zoomcamp | 15,127 | [2026-09-10](https://github.com/DataTalksClub/machine-learning-zoomcamp/blob/25ff2bd18bac56daf3a3c18d01705c0aba2bbd87/05-deployment/workshop/README.md) |
| [分类与逻辑回归](https://github.com/DataTalksClub/machine-learning-zoomcamp/blob/main/03-classification/README.md) | 课程 | DataTalksClub/machine-learning-zoomcamp | 15,127 | [2026-11-26](https://github.com/DataTalksClub/machine-learning-zoomcamp/blob/7262c0969651073e761add62d4117b9a7a45a979/03-classification/README.md) |
| [组合预处理与模型](https://github.com/scikit-learn/scikit-learn/blob/main/doc/modules/compose.rst) | 官方指南 | scikit-learn/scikit-learn | 68,722 | [2026-11-30](https://github.com/scikit-learn/scikit-learn/blob/0ec245c90fbcefb733e82a56cb2c6f6fab311546/doc/modules/compose.rst) |
| [ONNX 的 Python 接口](https://github.com/onnx/onnx/blob/main/docs/PythonAPIOverview.md) | 官方指南 | onnx/onnx | 21,877 | [2026-12-07](https://github.com/onnx/onnx/blob/d003854181b4de7861d30b5c67b37c145ee3971c/docs/PythonAPIOverview.md) |
| [性能基准与统计](https://github.com/harvard-edge/cs249r_book/blob/dev/books/vol1/12_benchmarking/12_benchmarking.qmd) | 教材 | harvard-edge/cs249r_book | 30,619 | [2026-12-25](https://github.com/harvard-edge/cs249r_book/blob/f3c861ceed5858c6ce0cfa1b0703523391b2fd38/books/vol1/12_benchmarking/12_benchmarking.qmd) |
| [请求体与数据模型](https://github.com/fastapi/fastapi/blob/master/docs/zh/docs/tutorial/body.md) | 中文指南 | fastapi/fastapi | 105,726 | [2026-11-09](https://github.com/fastapi/fastapi/blob/993400812ce9f21a2a424e8366984b49b11f25f5/docs/zh/docs/tutorial/body.md) |
| [测试 HTTP 接口](https://github.com/fastapi/fastapi/blob/master/docs/zh/docs/tutorial/testing.md) | 中文指南 | fastapi/fastapi | 105,726 | [2026-11-09](https://github.com/fastapi/fastapi/blob/993400812ce9f21a2a424e8366984b49b11f25f5/docs/zh/docs/tutorial/testing.md) |
| [部署模式与取舍](https://github.com/DataTalksClub/mlops-zoomcamp/blob/main/04-deployment/README.md) | 课程 | DataTalksClub/mlops-zoomcamp | 15,692 | [2026-09-10](https://github.com/DataTalksClub/mlops-zoomcamp/blob/8a8bcfe25296868ea793e27f229e1aec25a793b3/04-deployment/README.md) |
| [监控与异常信号](https://github.com/DataTalksClub/mlops-zoomcamp/blob/main/05-monitoring/README.md) | 课程 | DataTalksClub/mlops-zoomcamp | 15,692 | [2026-09-10](https://github.com/DataTalksClub/mlops-zoomcamp/blob/a63530df411ee3a7b1767e510022a228556ada15/05-monitoring/README.md) |
| [树莓派图像分类实验](https://github.com/harvard-edge/cs249r_book/blob/dev/kits/contents/raspi/image_classification/image_classification.qmd) | 实验课 | harvard-edge/cs249r_book | 30,619 | [2026-11-12](https://github.com/harvard-edge/cs249r_book/blob/2d3872284d80c6a87fa4f1302f7badd193d150a9/kits/contents/raspi/image_classification/image_classification.qmd) |
| [ncnn 基准测试](https://github.com/Tencent/ncnn/blob/master/benchmark/README.md) | 官方示例 | Tencent/ncnn | 24,260 | [2026-12-14](https://github.com/Tencent/ncnn/blob/f9fe98665662e6846cc986c81daecbc3c1156315/benchmark/README.md) |
| [ncnn 构建指南](https://github.com/Tencent/ncnn/blob/master/docs/how-to-build/how-to-build.md) | 官方指南 | Tencent/ncnn | 24,260 | [2026-12-18](https://github.com/Tencent/ncnn/blob/ca64aee9ac658bb0a30a4b8fa2631aef1e5b354b/docs/how-to-build/how-to-build.md) |
| [读取 ONNX 的 C++ 示例](https://github.com/NVIDIA/TensorRT/blob/main/samples/sampleOnnxMNIST/README.md) | 官方示例 | NVIDIA/TensorRT | 13,553 | [2026-08-04](https://github.com/NVIDIA/TensorRT/blob/1dade062a4e796c14ab6b3f32461ad694ec58951/samples/sampleOnnxMNIST/README.md) |
| [TensorRT 示例索引](https://github.com/NVIDIA/TensorRT/blob/main/samples/README.md) | 官方示例 | NVIDIA/TensorRT | 13,553 | [2026-10-09](https://github.com/NVIDIA/TensorRT/blob/16ed0636df41e4a27d46f82d9028fc50fadc7200/samples/README.md) |
| [CUDA 算子练习索引](https://github.com/xlite-dev/LeetCUDA/blob/main/README.md) | 练习集 | xlite-dev/LeetCUDA | 12,343 | [2026-12-06](https://github.com/xlite-dev/LeetCUDA/blob/a36694c08155fd261ecf8e208f9b874a5eac9d07/README.md) |
| [硬件加速与并行性](https://github.com/harvard-edge/cs249r_book/blob/dev/books/vol1/11_hw_acceleration/11_hw_acceleration.qmd) | 教材 | harvard-edge/cs249r_book | 30,619 | [2026-12-25](https://github.com/harvard-edge/cs249r_book/blob/be90f70777aaa94ddb7c2a4744a17a3e6fb293d7/books/vol1/11_hw_acceleration/11_hw_acceleration.qmd) |
| [融合 Softmax](https://github.com/triton-lang/triton/blob/main/python/tutorials/02-fused-softmax.py) | 官方教程 | triton-lang/triton | 20,822 | [2026-10-06](https://github.com/triton-lang/triton/blob/4a5147d919defd3064388d4cdd202fb5e9403b61/python/tutorials/02-fused-softmax.py) |

### 更新与网络

- 打开课程不需要访问 GitHub。点击外部链接会在新标签页打开相应网站。点击 **核验** 时，本机服务仅向 GitHub 公开 API 查询预设仓库及该文件在收录分支的提交记录，不传账号、答案、源码或项目内容。成功结果在本机服务缓存 10 分钟。
- 核验只更新当前显示的星数、文件提交和状态，不下载或执行第三方代码。即使上游移动了文件，最后一条路径提交也可能仍在，能否阅读应以实际链接为准。网络失败或限流时使用内置记录。`EDGELAB_OFFLINE=1` 可关闭此处核验。协作预览禁用核验与示例执行。
- 维护者更新 `content/course-sources.mjs` 时，请复核文件内容、默认分支、最近提交和许可。同步修改本页与 `tests/toolkit.mjs` 的收录窗口。课程和操作提示位于 `content/toolkit-lessons.mjs`，固定程序位于 `content/toolkit-demos.mjs`。服务只运行内置程序，客户端不能传入可执行代码、文件路径或任意网址。

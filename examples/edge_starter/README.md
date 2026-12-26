# 从两路传感器到一个可以复测的推理工程

你有两路归一化后的读数 A 和 B。如果 B 暂时失联，如何让模型知道“没收到”和“测到零”是两回事？用这个问题学习怎样拆文件、检查数据、训练和部署。所有输入由本机合成，项目无需下载数据集或预训练权重。

## 从一行代码开始

打开 `data.py` 的 `pack`，想象观测为 `[3, 8]`，可见标记为 `[1, 0]`。先在纸上写下网络应该看到的四个数字，再运行下面的输入测试。把第一行改成 `visible = x`，观察测试怎样暴露泄漏。改回正确实现后，再去写下一步。

## 运行方法

在 VS Code 打开包含此文件的目录。下面的命令用 Windows PowerShell 和 Python 3.12。使用虚拟环境是为了避免不同项目的依赖互相覆盖。安装依赖需要联网，训练和验证可在 CPU 本机完成。

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest -v test_project.ProjectTests.test_input
.\.venv\Scripts\python.exe -m unittest -v
.\.venv\Scripts\python.exe run.py --epochs 8 --seed 23
```

如果已经有可用的 CPU 环境，直接用那个解释器运行最后三条。Linux x86-64 可用 `python3 -m venv .venv`，解释器路径为 `.venv/bin/python`。所列依赖是教学机实测的版本组合，移到 ARM、JetPack 或其他 Python 版本时要重新核对可用的软件包。仅运行自己检查过的代码和可信权重。

## 为什么要拆成这些文件

| 文件 | 负责的事情 | 在哪里发现错误 |
|---|---|---|
| `data.py` | 生成读数、遮住缺失值、按行配对并分批 | 改变缺失位置的原值，特征不应改变 |
| `model.py` | 定义层和前向计算 | 输入是 B×4，输出是 B×2。两个线性层带偏置，共 58 个参数 |
| `train.py` | 计算损失、更新参数、恢复权重 | 第二批也要清理旧梯度。模型结构与权重形状要一致 |
| `deploy.py` | 评估、导出、用 ONNX Runtime 加载 | 对同一批样本比较两个分数，记录误差和翻转 |
| `bench.py` | 预热、逐次计时、汇总分位数 | 写单元测试检查慢样本会怎样影响 P95 |
| `run.py` | 把上面各步连起来，写入新目录 | 查看 `runs/` 中的权重、ONNX 和 `report.json` |
| `test_project.py` | 在改动前后复查约定 | `python -m unittest -v` 会逐项报告 |

## 看懂第一份报告

1. 确认 `source`、`device`、`precision`、`batch` 和种子。每次新建输出目录，指定 `--out` 时使用未存在的路径。
2. `train_loss` 是按样本数加权的每轮训练损失。`validation` 记录不同缺失模式的样本数和正确数。训练标签由完整信号合成，隐藏一路之后部分信息确实缺失。两路全缺只验证编码，未纳入训练或准确率评估，实际系统应定义拒答或降级策略。
3. 导出时固定输入 `features` 的形状为 `[1, 4]`。先用相同权重、相同 72 行特征按单条请求比较原始分数，再查看 `max_abs_error` 和 `class_flips`。小样本零翻转不能证明对所有输入都等价。
4. `timings` 含原始毫秒样本，P50 和 P95 使用 NumPy 默认线性插值。每个后端预热 20 次，正式测 200 次，计入 Python 接口、同步 CPU 前向和返回对象的开销。输入已准备好，预处理、加载、模型导出、磁盘、网络均在计时之外。这个玩具模型的接口开销占比可能很大。不能把本机的计时当作边缘板实测。

## 面试前再做一遍

关闭参考实现，从输入约定开始重写 8 个练习函数。接着让第三路传感器加入项目。你需要修改哪些维度、标签生成方式、缺失组合和测试？旧权重还能原样装进来吗？新建分支保存这次修改，保留初版结果进行比较。

- [PyTorch 的训练与保存基础](https://docs.pytorch.org/tutorials/beginner/basics/quickstart_tutorial.html)
- [PyTorch 官方 ONNX 导出与运行示例](https://docs.pytorch.org/tutorials/beginner/onnx/export_simple_model_to_onnx_tutorial.html)
- [ONNX Runtime 的 Python 接口](https://onnxruntime.ai/docs/get-started/with-python.html)

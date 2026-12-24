# EdgeLab 多工科方向适配与 AI 自主构建指南

> **给所有工科研究生与工程学习者**：EdgeLab 默认内置「C++ 回炉 + 端侧轻量化推理」课程，但它的底层架构（交互实训台 + 源码精读 + 实验对比 + 论文库 + 面试口述 + 本地 Codex / Gemini 导师）完全适用于**任意工科研究方向**。
>
> 你可以直接把**本文档**连同你的研究方向、论文或目标岗位交给本机的 **Codex** 或 **Gemini**（或在 EdgeLab 左下角点击「**研究方向与构建计划**」指南针图标），由它们为你定制专属阶段计划、可本地编译核验的实训题 JSON，甚至改写整套课程与面试题库。

---

## 一、三分钟快速上手（两种使用方式）

### 方式 1：直接在 EdgeLab 应用内构建（零改代码，推荐）
1. 启动 EdgeLab 后，点击左侧活动栏的 **指南针图标（「研究方向与构建计划」）**，或按 `Ctrl + K` 搜索「研究方向与构建计划」。
2. 在左侧选择最接近你的工科模板（端侧推理、机器人/SLAM、嵌入式/RTOS、视觉/多模态、通信/DSP、HPC/体系结构、自动驾驶，或「自定义工科」），填写你的细分课题、技术栈、薄弱项、周期与可用硬件。
3. 在右侧直接连接本机 **Codex** 或 **Gemini**，点击上方快捷按钮：
   - **生成阶段计划**：生成带 `- [ ]` 的周计划，可直接用左侧「批量导入」一键写入你的阶段清单并勾选跟踪。
   - **生成实训题 JSON**：产出符合 `core/catalog.mjs` 规范的 C++17 核验题 JSON，点击底部「**导入生成的题目 JSON**」进入「给自己加一课 → 导入新题」，EdgeLab 会自动在本地编译验证参考实现与起始代码，通过后立即加入你的个人课程目录。
   - **整仓定制方案**：生成一份针对整个仓库的工科改造方案，也可点击「**导出蓝图 .md**」保存后交给 Codex CLI / Gemini CLI 批量执行。

### 方式 2：把本文档交给你的 Codex / Gemini 改造整套实训台
克隆本仓库后，把你的研究方向蓝图（可从应用内导出 `EdgeLab-研究蓝图-*.md`）和本文档一起发给本机 Codex 或 Gemini，例如：

```text
请先阅读 docs/DOMAIN_BLUEPRINT_GUIDE.md 和我的研究蓝图，
按照规范为我构建「<你的工科方向，例如：视觉 SLAM 与嵌入式实时控制>」的课程包与面试题库。
每道题必须包含五段工程原理（场景、原理、适用条件、局限、验证办法）和可手算边界用例，
完成后运行本机验证脚本确认编译与测试通过，不得修改用户 .local 与个人进度目录。
```

---

## 二、典型工科方向适配矩阵

| 工科方向 | 核心工程能力与语言 | 适合做成 EdgeLab 实训题的原子任务 | 源码精读 / 实验对照可替换为 |
| --- | --- | --- | --- |
| **端侧推理与云边协同**（内置） | C++17, CUDA, ONNX/TensorRT | 线程索引、INT8 量化线性层、滑窗缓存、缺帧安全池化 | `stream.cu` 推理核 · 四层显存口径与 P50/P95/P99 延迟 |
| **机器人、SLAM 与运动控制** | C++17, Eigen, ROS2, Ceres | 四元数归一化、一维/多维卡尔曼增益、PID 抗积分饱和、坐标变换 | 前端里程计/状态估计核 · 控制环周期抖动与矩阵内存分配 |
| **嵌入式、RTOS 与底层驱动** | C11/C++17, ARM, DMA, FreeRTOS | 环形缓冲回绕索引、CRC 校验、Q15 定点乘加与饱和溢出、位域解包 | 中断与 DMA 双缓冲驱动 · 中断延迟与静态 RAM/Flash 占用 |
| **视觉与多模态系统** | C++17, PyTorch, OpenCV, CUDA | NCHW/NHWC 步长偏移、双线性插值、IoU/NMS 过滤、Mask 汇聚 | 图像前处理 + 推理流水线 · CPU/GPU 同步开销与批大小吞吐 |
| **通信、雷达与数字信号处理** | C/C++17, MATLAB, NEON/AVX, HLS | FIR 滑窗卷积、定点数右移舍入误差、能量门限检测、窗函数加权 | 实时基带/滤波链路 · 浮点 vs 定点 SNR 与单帧耗时预算 |
| **HPC、体系结构与编译器** | C++17, CUDA, OpenMP, SIMD, LLVM | 分块 Tiling 边界、对齐步长、Warp 规约索引、Roofline 算术强度 | 分块 GEMM / 规约核 · Cache 命中率、带宽利用率与 Occupancy |
| **自动驾驶感知与规控** | C++17, CUDA, TensorRT, Eigen | 点云体素哈希、时间戳滑窗对齐、安全车距约束、航向角回绕 | 感知融合/轨迹规划核心模块 · 端到端 P99 延迟与异常降级 |
| **其他工科（CFD/电力电子/生物医学等）** | C++17 / Python / 数值计算 | 离散差分步长稳定性、PWM 占空比限幅、心电/传感滤波与异常检出 | 求解器/控制器核心循环 · 步长精度、数值稳定性与计算耗时 |

---

## 三、EdgeLab 内容结构与硬性校验规范（给 Codex / Gemini 必读）

> 下面这些规则与仓库内的 [`core/catalog.mjs`](../core/catalog.mjs) 严格一致。AI 在生成题目或批量课程包时必须遵守，否则本地编译核验会直接拒收。

### 3.1 单题导入 JSON 规范（「给自己加一课 → 导入新题」）
- 文件格式：单个 JSON 对象，总长度 `<= 24000` 字符。
- 必须包含字段：
  - `id`：全局唯一，正则 `^[a-z][a-z0-9_]{1,40}$`（避开已有课程 id 与 Windows 保留名 `con/prn/aux/nul/com1/lpt1`）。
  - `title`：中文题名，`<= 60` 字。
  - `signature`：必须是**接收 1–6 个 `int` 或 `double` 标量参数并返回 `int` 或 `double` 的 C++17 函数签名**，严格匹配：
    ```text
    ^(?:int|double) [A-Za-z]\w{0,36}\((?:int|double) [A-Za-z]\w*(?:,\s*(?:int|double) [A-Za-z]\w*){0,5}\)$
    ```
  - `objective`：一句话训练目标（写清学会后能解决什么工程问题）。
  - `concept`：原理导读（回答「它是什么、为什么需要它」）。
  - `principles`：**长度必须为 5** 的字符串数组（每段 `<= 600` 字），依次对应：
    1. **场景**（工程里何时遇到）
    2. **原理**（底层机制或公式推导）
    3. **适用条件**（什么前提下收益成立）
    4. **局限 / 反例**（什么时候不适用或会翻车）
    5. **验证办法**（怎样手算或实测确认）
  - `request`：明确的动手任务要求（说明改哪里、保留什么签名）。
  - `tips`：**长度必须为 3** 的渐进提示数组（L1 方向线索 → L2 关键边界 → L3 核心实现思路，不要在 L1 直接剧透答案）。
  - `reason`：出错时最常见的根因归纳。
  - `interview`：一道 90 秒口述面试/答辩题（要求结合边界条件或权衡取舍作答）。
  - `starter`：起始 C++17 代码（`<= 5000` 字符），必须包含与 `signature` 完全一致的函数签名，能正常编译运行，但**不能全部通过**测试用例。
  - `reference`：参考 C++17 代码（`<= 5000` 字符），必须包含完全一致的 `signature`，与 `starter` 不同，且在 C++17 下**必须全部通过** `cases`。
  - `cases`：**6–24 组**互不重复的测试用例：`[{"args": [...], "expected": 数值}, ...]`。其中 `int` 参数/期望必须在 32 位有符号整数范围内（`[-2147483648, 2147483647]`），禁止 `NaN` / `Infinity`。

#### 最小可导入示例（嵌入式 / 控制方向：PID 输出限幅）
```json
{
  "id": "ctrl_pid_clamp",
  "title": "控制输出的对称限幅与死区保护",
  "signature": "double clampTorque(double raw, double limit, double deadband)",
  "objective": "把原始控制量按死区清零并限制在执行器安全扭矩范围内。",
  "concept": "执行器（电机、舵机）既受最大扭矩上限约束，也受静摩擦与传感器噪声影响。先做死区滤除再做饱和限幅，可避免高频微抖与指令超限。",
  "principles": [
    "场景：机器人关节或电机闭环控制周期输出原始指令 raw 后，下发驱动器前的最后一道安全保护。",
    "原理：当 |raw| <= deadband 时输出 0 以抑制零点抖动；否则将 raw 截断到 [-limit, limit] 区间内。",
    "适用条件：对称限幅执行器，且 limit >= 0、deadband >= 0 的标量控制通道。",
    "局限：直接限幅若不配合抗积分饱和（Anti-Windup），外环积分项会持续累积导致解除饱和时严重超调。",
    "验证办法：分别手算 |raw| 恰好等于 deadband、略大于 deadband、正负超限以及 limit < 0 保护边界的输出。"
  ],
  "request": "补全 clampTorque：若 limit <= 0 返回 0；若 |raw| <= deadband 返回 0；否则将 raw 限制在 [-limit, limit] 内返回。",
  "tips": [
    "先处理异常或退化上限（limit <= 0），再判断 raw 的绝对值是否落在死区内。",
    "注意负数输入：raw = -12.0、limit = 10.0 时应返回 -10.0，不能只用单侧上限。",
    "可用 std::fabs(raw) <= deadband 判断死区，再用 if/else 或 std::clamp(raw, -limit, limit) 完成对称限幅。"
  ],
  "reason": "初学者常漏掉负方向限幅或把死区与限幅顺序写反，导致负扭矩越界或零点高频振荡。",
  "interview": "在 1 kHz 电机控制环里，只对最终输出做限幅为什么还可能出现大幅超调？你会怎么和积分项配合处理？",
  "starter": "#include <cmath>\n\ndouble clampTorque(double raw, double limit, double deadband) {\n  // TODO: 补全死区与对称限幅逻辑\n  return raw;\n}\n",
  "reference": "#include <cmath>\n\ndouble clampTorque(double raw, double limit, double deadband) {\n  if (limit <= 0.0) return 0.0;\n  if (std::fabs(raw) <= deadband) return 0.0;\n  if (raw > limit) return limit;\n  if (raw < -limit) return -limit;\n  return raw;\n}\n",
  "cases": [
    {"args": [0.0, 10.0, 0.2], "expected": 0.0},
    {"args": [0.2, 10.0, 0.2], "expected": 0.0},
    {"args": [-0.15, 10.0, 0.2], "expected": 0.0},
    {"args": [3.5, 10.0, 0.2], "expected": 3.5},
    {"args": [-4.2, 10.0, 0.2], "expected": -4.2},
    {"args": [15.0, 10.0, 0.2], "expected": 10.0},
    {"args": [-12.5, 10.0, 0.2], "expected": -10.0},
    {"args": [5.0, 0.0, 0.2], "expected": 0.0}
  ]
}
```

### 3.2 批量章节课程包（支持数组参数与多题热加载）
如果你需要一次导入一整个研究方向的章节（并且题目需要**数组参数**，每组最多 256 个数值），可以直接让 Codex / Gemini 生成如下 JSON 文件，放入本机课程目录（`content/updates/<pack>.json` 或个人空间的 `courses/<pack>.json`），然后在应用内点击「**刷新本机课程**」即可热加载：

```json
{
  "unit": "自定义章节名称（如：机器人状态估计基础）",
  "lessons": [
    {
      "id": "slam_kalman_1d",
      "name": "kalmanUpdate",
      "title": "一维卡尔曼增益与状态更新",
      "objective": "根据预测方差与观测方差计算最优融合权重。",
      "signature": "double kalmanUpdate(double pred, double predVar, double meas, double measVar)",
      "params": ["pred", "predVar", "meas", "measVar"],
      "concept": "...",
      "principles": ["场景...", "原理...", "适用条件...", "局限...", "验证办法..."],
      "request": "...",
      "interview": "...",
      "reason": "...",
      "tips": ["L1...", "L2...", "L3..."],
      "starter": "...",
      "cases": [
        {"args": [10.0, 4.0, 14.0, 4.0], "expected": 12.0},
        {"args": [10.0, 0.0, 14.0, 4.0], "expected": 10.0},
        {"args": [10.0, 4.0, 14.0, 0.0], "expected": 14.0}
      ]
    }
  ]
}
```

### 3.3 整仓深度定制地图（供 Codex / Gemini 改造整套平台）
若你想把整套 EdgeLab Fork 出来做成实验室/课题组专用平台，让 Codex 或 Gemini 按下表替换内容层，而**无需重写前端交互框架与评测引擎**：

| 模块 | 仓库文件 | 改造说明 |
| --- | --- | --- |
| 核心工科实训题库 | `content/lessons.mjs`、`content/cpp.mjs`、`content/extra.mjs` | 替换为本方向的阶梯课程、原理讲解、推演步骤与测试用例 |
| 阶段综合项目 | `content/projects.mjs` | 设计 3 个 25–40 分钟单文件综合工程项目 |
| 源码精读样例 | `content/demo/`、`src/Source.jsx`（`guide` 分段导读） | 放入一份 150–300 行可代表本方向核心链路的教学源码（严禁放入未公开科研代码） |
| 实验室性能对照 | `core/materials.mjs`、`src/Lab.jsx` | 替换演示模型与对比口径；**严禁把固定规则生成的教学演示数据伪装成真实硬件实测** |
| 岗位与答辩题库 | `src/interviewBank.js` | 配置 3–4 个目标岗位/答辩方向及 90 秒口述评分要点 |
| 研究方向模板 | `src/blueprintData.js` | 增加你们课题组专属的默认工科方向模板与里程碑 |

---

## 四、给 Codex / Gemini 的质量与安全红线

1. **教学像工程师，不像百科全书**：每道题必须讲清「为什么这样设计、适用前提、反例边界、如何验证」，禁止空洞套话。
2. **禁止编造实验数据**：涉及延迟、显存、准确率、功耗等指标时，必须明确标注是「理论估算 / 教学样例」还是「待本机实测」，绝不替用户捏造论文结果。
3. **保护本地进度与隐私**：改造仓库或导入课程包时，**严禁**改动 `.local/`、`practice/`、个人论文库、密钥或已有 `data-testid` 选择器。
4. **改完必须验证**：每次修改课程或前端后，至少运行本机 `npm run lint`、`npm run build` 及对应 UI/课程测试脚本，确保全部测试通过。

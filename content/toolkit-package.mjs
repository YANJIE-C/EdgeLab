import {lessons,topics} from './toolkit-lessons.mjs'
import {demos} from './toolkit-demos.mjs'
import {chapterUrl,chapters,repositories,snapshotDate} from './course-sources.mjs'

const config=`[project]
name = "edge-toolkit"
version = "0.1.0"
description = "Offline dual-sensor service exercises"
requires-python = ">=3.12,<3.14"
dependencies = [
    "fastapi==0.168.5",
    "httpx2==2.18.2",
    "numpy==2.5.5",
    "scikit-learn==1.10.0",
    "uv==0.14.0",
]

[project.optional-dependencies]
graph = ["onnx==1.24.0", "onnxruntime==1.32.0"]
torch = ["torch==2.16.0"]

[tool.uv]
package = false
`
const check=`import unittest
from fastapi.testclient import TestClient
from edge_demo import Frame, app, pack


class TestContract(unittest.TestCase):
    def test_zero_and_absence(self):
        x = (0., 0.)
        self.assertEqual(pack(Frame(values=x, online=(True, False))), [0., 0., 1., 0.])
        self.assertEqual(pack(Frame(values=x, online=(True, True))), [0., 0., 1., 1.])

    def test_shape_and_types(self):
        with TestClient(app) as client:
            for row in [
                {"values": [0.]},
                {"values": [0., 1.], "online": [True]},
                {"values": [0., 1.], "online": [True, "false"]},
            ]:
                self.assertEqual(client.post("/infer", json=row).status_code, 422)

    def test_missing_primary(self):
        with TestClient(app) as client:
            row = {"values": [4., 0.], "online": [False, True]}
            self.assertEqual(client.post("/infer", json=row).json(),
                             {"label": None, "status": "no_primary"})

    def test_disconnected_value_ignored(self):
        with TestClient(app) as client:
            for value in (-99., 0., 99.):
                row = {"values": [4., value], "online": [True, False]}
                self.assertEqual(client.post("/infer", json=row).json()["label"], 1)


if __name__ == "__main__":
    unittest.main()
`

const intro=`# 双传感器推理工程

在 VS Code 里打开这个目录。先做一个小闭环，再按需要打开 lessons 下的单文件例子。所有数据来自代码中的固定输入，没有用户文件或导师对话。

## 跑起来

准备 Python 3.12 和 uv，首次安装依赖需要联网。在当前目录打开终端。

`+[
  '~~~sh','uv sync','uv run python edge_demo.py','uv run python -m unittest -v','~~~',
].join('\n')+`

edge_demo.py 内含请求模型、特征拼接、训练与推理。先核对四条请求的结果，再看 test_edge_demo.py 里的四组测试。服务通过进程内 TestClient 测试，没有开放端口。这里用极小的合成数据验证数据流，不能代表真实准确率。

## 自己搭一遍

1. 先阅读 test_edge_demo.py。把 pack 的函数体改成只返回两个读数，运行测试，解释哪一项先失败。
2. 不看参考重写 pack。让测得的零与失联在最后两列里有不同表示。重新运行全部测试。
3. 主传感器掉线时，系统拒绝给出标签。给两路同时失联补一条测试，再决定是否需要不同的状态名。
4. 把 Frame 和 pack 拆到 features.py，再把 train 拆到 model.py。改好导入，确认测试结果没有变化。
5. 检查首次同步生成的 uv.lock。在另一份空目录复制入口、测试、pyproject.toml 和锁文件，运行 uv sync --locked，记录版本与输出。

## 独立练习

Python 例子用 uv run python 文件路径。graph.py 和 runtime_cpu.py 另加 --extra graph，pack.py 和 predict.py 另加 --extra torch。例如 uv run --extra graph python lessons/onnx/graph.py。PyTorch 安装包较大，也可使用已有环境。uv 的两个示例只在临时目录操作。

C++ 示例使用 C++17 标准库。在 VS Code 的开发者终端调用本机编译器，如 g++ -std=c++17 lessons/board/buffer.cpp -o buffer，再执行生成的文件。Windows 的 MSVC 可用 cl /std:c++17 /EHsc /utf-8 lessons\\board\\buffer.cpp。不要关闭断言。本地 C++ 验证了数据、下标和算术，没有测量真实 CUDA、Triton、TensorRT 或 ncnn 的性能。

[逐课任务和 GitHub 章节](GUIDE.md) 中的日期只代表文件的提交日期。外部资料按原仓库许可使用，压缩包仅包含 EdgeLab 编写的例子和链接。
`

export function projectFiles(){
  const files={'README.md':intro,'pyproject.toml':config,'edge_demo.py':demos.project.source,'test_edge_demo.py':check,
    '.gitignore':'.venv/\n__pycache__/\n*.pyc\n*.exe\n*.obj\n'}
  const guide=['# 七个方向的工程练习','',snapshotDate+' 收录。星数属于仓库，日期属于对应文件。']
  for(const topic of topics){
    guide.push('','## '+topic.name+' · '+topic.role)
    for(const [level,id] of topic.units.entries()){
      const unit=lessons[id],demo=demos[id],file='lessons/'+topic.id+'/'+demo.file
      files[file]=demo.source
      guide.push('','### '+(level?'进阶':'入门')+' · '+unit.title,'','[打开例子]('+file+')','',unit.scenario,'',unit.why,'',unit.build,'')
      for(const [key,note] of unit.readings){
        const c=chapters[key]
        guide.push('- ['+c.title+']('+chapterUrl(key)+') · '+c.repo+' · ★ '+repositories[c.repo].stars+' · [收录版 '+c.updated+']('+chapterUrl(key,true)+')　'+note)
      }
    }
  }
  files['GUIDE.md']=guide.join('\n')+'\n'
  return files
}

"""不依赖下载过的权重。运行 python -m unittest -v 即可检查基本契约。"""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import torch
from torch import nn

from data import pack, batches, signals
from model import TinyNet
from train import train_step, restore
from deploy import predict, export_onnx, open_session, infer
from bench import percentiles


class ProjectTests(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(3)
        torch.set_num_threads(1)

    def test_input(self):
        x = torch.tensor([[3., 8.], [0., 0.], [3., 8.]])
        mask = torch.tensor([[1., 0.], [1., 1.], [0., 0.]])
        torch.testing.assert_close(pack(x, mask), torch.tensor([[3., 0., 1., 0.], [0., 0., 1., 1.], [0., 0., 0., 0.]]))

    def test_batches(self):
        x = torch.arange(10).reshape(5, 2).float()
        dataset = batches(x, torch.ones_like(x), torch.arange(5), 2)
        self.assertEqual([len(y) for _, _, y in dataset], [2, 2, 1])
        for bx, bm, y in dataset:
            torch.testing.assert_close(bx[:, 0], y.float() * 2)
            self.assertTrue(torch.all(bm == 1))

    def test_model(self):
        net = TinyNet()
        self.assertEqual(tuple(net(torch.zeros(3, 4)).shape), (3, 2))
        self.assertEqual(sum(p.numel() for p in net.parameters()), 58)

    def test_training(self):
        x, mask, y = signals(16, 4)
        net = TinyNet()
        original = [p.detach().clone() for p in net.parameters()]
        opt = torch.optim.SGD(net.parameters(), lr=0.1)
        value = train_step(net, opt, pack(x, mask), y)
        self.assertTrue(0 < value < 10)
        self.assertTrue(any(not torch.equal(a, b) for a, b in zip(original, net.parameters())))

    def test_predict(self):
        net = nn.Sequential(TinyNet(), nn.Dropout(0.8))
        pred = predict(net, torch.zeros(1, 4))
        self.assertFalse(net.training)
        self.assertFalse(pred.requires_grad)

    def test_reload(self):
        net = TinyNet()
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "weights.pt"
            torch.save(net.state_dict(), path)
            new = restore(path)
            sample = torch.rand(2, 4)
            torch.testing.assert_close(predict(net, sample), predict(new, sample))

    def test_export_and_infer(self):
        net = TinyNet()
        x, mask, _ = signals(5, 5)
        rows = pack(x, mask)
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "edge.onnx"
            export_onnx(net, rows[:1], path)
            session = open_session(path)
            self.assertEqual(session.get_inputs()[0].shape, [1, 4])
            for row in rows:
                np.testing.assert_allclose(infer(session, row[None]),
                                           predict(net, row[None]).numpy(), rtol=1e-5, atol=1e-5)

    def test_benchmark(self):
        np.testing.assert_allclose(percentiles([1, 1, 1, 1, 9]), [1.0, 7.4])


if __name__ == "__main__":
    unittest.main()

"""固定 batch=1，方便先把端侧调用的输入输出约定核对清楚。"""
import onnx
import onnxruntime as ort
import torch


def predict(net, features):
    net.eval()
    with torch.inference_mode():
        return net(features)


def export_onnx(net, sample, path):
    net.eval()
    torch.onnx.export(
        net, (sample,), path,
        input_names=["features"], output_names=["scores"],
        dynamo=True, external_data=False,
    )


def infer(session, features):
    inputs = {"features": features.numpy()}
    return session.run(["scores"], inputs)[0]


def open_session(path):
    onnx.checker.check_model(str(path))
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    return ort.InferenceSession(str(path), opts, providers=["CPUExecutionProvider"])

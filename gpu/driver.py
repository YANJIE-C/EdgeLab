# Standard library only. Receives physical and payload from the local bridge.
# No shell expansion, remote files, uploads of local paths, or persistent service.
import os
import json
import base64
import ctypes as C
import subprocess
import signal
import glob

def emit(**result):
    print("EDGELAB_RESULT=" + json.dumps(result, ensure_ascii=True), flush=True)

def status():
    command = ['nvidia-smi', '-i', str(physical),
               '--query-gpu=name,uuid,driver_version,utilization.gpu,memory.free,memory.total',
               '--format=csv,noheader,nounits']
    r = subprocess.run(command, capture_output=True, timeout=5, text=True)
    if r.returncode:
        text = (r.stdout + r.stderr).lower()
        model = ''
        for p in sorted(glob.glob('/proc/driver/nvidia/gpus/*/information')):
            with open(p) as f:
                model = next((x.split(':', 1)[1].strip() for x in f if x.startswith('Model:')), '')
            if model:
                break
        return dict(ok=False, name=model, reason='driver' if 'mismatch' in text else 'smi'), None
    name, uid, driver, util, free, total = [v.strip() for v in r.stdout.strip().split(',')]
    return dict(ok=True, name=name, driver=driver, util=int(util), free=int(free), total=int(total),
                physical=physical), uid

def launch(task, uid):
    # Mask by UUID so the CUDA driver sees the exact physical device that was probed.
    os.environ['CUDA_VISIBLE_DEVICES'] = uid
    os.environ['CUDA_CACHE_DISABLE'] = '1'
    dev = C.c_int()
    ctx = C.c_void_p()
    module = C.c_void_p()
    func = C.c_void_p()
    dest = C.c_uint64()
    lib = C.CDLL('libcuda.so.1')

    def call(op,*args):
        rc = getattr(lib,op)(*args)
        if rc:
            raise RuntimeError('%s:%d' % (op, rc))

    call('cuInit', 0)
    call('cuDeviceGet', C.byref(dev), 0)
    call('cuCtxCreate_v2', C.byref(ctx), 0, dev)
    try:
        ptx = task['ptx'].encode('ascii')
        call('cuModuleLoadData', C.byref(module), C.c_char_p(ptx))
        call('cuModuleGetFunction', C.byref(func), module, b'edgelab')
        blocks, width = task['blocks'], task['width']
        if not 1 <= blocks <= 128 or not 1 <= width <= 256:
            raise ValueError('grid')
        count = blocks * width
        out = (C.c_double * count)()
        size = C.c_size_t(C.sizeof(out))
        inputs = task.get('inputs', [])
        if len(inputs) > 1024:
            raise ValueError('inputs')
        data = (C.c_double * len(inputs))(*inputs)
        call('cuMemAlloc_v2', C.byref(dest), C.c_size_t(size.value + C.sizeof(data)))
        call('cuMemsetD8_v2', dest, 255, size)
        if inputs:
            call('cuMemcpyHtoD_v2', C.c_uint64(dest.value + size.value), data, C.c_size_t(C.sizeof(data)))
        args = (C.c_void_p * 1)(C.addressof(dest))
        call('cuLaunchKernel', func, blocks,1,1, width,1,1, 0, None, args, None)
        call('cuCtxSynchronize')
        call('cuMemcpyDtoH_v2', C.byref(out), dest, size)
        return [v if -1e100 < v < 1e100 else None for v in out]
    finally:
        if dest.value:
            lib.cuMemFree_v2(dest)
        if module.value:
            lib.cuModuleUnload(module)
        lib.cuCtxDestroy_v2(ctx)

try:
    signal.alarm(17)
    job = json.loads(base64.b64decode(payload))
    stats, uid = status()
    if stats['ok'] and job['op'] == 'run':
        if stats['free'] < 1536 or stats['util'] >= 85:
            stats.update(ok=False, reason='busy')
        else:
            stats['values'] = launch(job, uid)
    emit(**stats)
except RuntimeError as e:
    emit(ok=False, reason='cuda', error=str(e)[:96])
except Exception as e:
    emit(ok=False, reason='unavailable', error=type(e).__name__)

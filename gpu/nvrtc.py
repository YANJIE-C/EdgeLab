"""Compile generated device-only kernels with the local NVIDIA runtime compiler."""
import os
import ctypes as C
import sys
import json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
lib = next((root/'.local/nvrtc').rglob('nvrtc64_*.dll'))
with os.add_dll_directory(str(lib.parent)):
    os.environ['PATH'] = str(lib.parent) + os.pathsep + os.environ['PATH']
    builtin = C.WinDLL(str(next(lib.parent.glob('nvrtc-builtins64_*.dll'))))
    dll = C.WinDLL(str(lib))
    program = C.c_void_p()
    src = sys.stdin.buffer.read(36000)
    err = dll.nvrtcCreateProgram(C.byref(program), C.c_char_p(src), b'exercise.cu',0,None,None)
    if err:
        raise SystemExit('nvrtcCreateProgram '+str(err))
    options = [b'--gpu-architecture=compute_86', b'--std=c++17', b'--fmad=false']
    try:
        rc = dll.nvrtcCompileProgram(program,len(options),(C.c_char_p*len(options))(*options))
        n = C.c_size_t()
        if rc:
            dll.nvrtcGetProgramLogSize(program,C.byref(n))
            log = C.create_string_buffer(n.value)
            dll.nvrtcGetProgramLog(program,log)
            print(json.dumps({'error':log.value.decode(errors='replace')[:1200]}))
        else:
            dll.nvrtcGetPTXSize(program,C.byref(n))
            out = C.create_string_buffer(n.value)
            dll.nvrtcGetPTX(program,out)
            print(json.dumps({'ptx':out.value.decode('ascii')}))
    finally:
        dll.nvrtcDestroyProgram(C.byref(program))

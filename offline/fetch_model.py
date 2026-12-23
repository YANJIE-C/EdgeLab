"""Download a pinned, data-only OPUS-MT EN-ZH model. No document content or service tokens."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import os
import sys
import time
import urllib.request

revision = '046f55aec303cdee3e0318604406d4df20f1e8ea'
base = 'https://huggingface.co/Xenova/opus-mt-en-zh/resolve/' + revision + '/'
manifest = {
    'config.json': (1503, '787a84798a695a75720fa01ad2881c8d193c45f2'),
    'generation_config.json': (293, '015c3e06e8eac3e32e2078ba3140f246e754ae7b'),
    'tokenizer.json': (6380952, '7106ca5b95c748f039dd9adcc13c7542b997762d'),
    'tokenizer_config.json': (282, '5d963ba4e41e1f0926f052dd3d04678d0819f027'),
    'onnx/decoder_model_merged_quantized.onnx': (60212804, '023be4f841f4c47cd65fffcbaa81c0d99d7f7e0138f7ba0e03fa220a4e688aff'),
    'onnx/encoder_model_quantized.onnx': (52899742, 'd3b7912bf6a9bd27e4c074c2df91d4ff3d5b4bc5f7f6c8d7cc9c805c98fbafee')
}
target = Path(__file__).resolve().parent / 'models' / 'opus-mt-en-zh'


def check(data, n, digest):
    if len(data) != n:
        return False
    if len(digest) == 64:
        return hashlib.sha256(data).hexdigest() == digest
    return hashlib.sha1(f'blob {n}\0'.encode('ascii')+data).hexdigest() == digest


def segmented(name,n):
    """Resume large CDN downloads in verified byte ranges on unstable links."""
    source = base+name
    segment = 1024 * 1024
    dest = target / '.segments' / Path(name).name
    dest.mkdir(parents=True, exist_ok=True)

    def part(start):
        end = min(start+segment, n)-1
        length = end-start+1
        path = dest / str(start)
        if path.is_file() and path.stat().st_size == length:
            return path
        error = None
        for attempt in range(5):
            try:
                request = urllib.request.Request(source, headers={'Range': f'bytes={start}-{end}', 'Accept-Encoding':'identity'})
                with urllib.request.urlopen(request, timeout=70) as response:
                    if response.getheader('Content-Range') != f'bytes {start}-{end}/{n}':
                        raise ValueError('CDN did not provide requested range')
                    data=response.read(length+1)
                if len(data)!=length:
                    raise ValueError('unexpected segment size')
                path.write_bytes(data)
                if start%(segment*10)==0:
                    print('Segment', name, start, flush=True)
                return path
            except Exception as e:
                error=e
                time.sleep(2**attempt)
        raise error

    with ThreadPoolExecutor(max_workers=4) as workers:
        chunks = list(workers.map(part,range(0,n,segment)))
    data = b''.join(chunk.read_bytes() for chunk in chunks)
    for chunk in chunks:
        chunk.unlink()
    return data


def fetch(name):
    n, digest = manifest[name]
    dest = target / name
    if dest.is_file() and check(dest.read_bytes(), n, digest):
        return True
    for suffix in ['', '?download=true', '?download=1']:
        try:
            if n>5000000 and suffix!='?download=1':
                data = segmented(name,n)
            else:
                with urllib.request.urlopen(base+name+suffix, timeout=120) as request:
                    data = request.read(n+1)
            if not check(data, n, digest):
                raise ValueError('unexpected model content')
            dest.parent.mkdir(exist_ok=True, parents=True)
            temporary = dest.with_suffix(dest.suffix+'.part')
            temporary.write_bytes(data)
            os.replace(temporary, dest)
            print('Verified', name, n, flush=True)
            return True
        except Exception as error:
            print('Fetch failed', name, type(error).__name__, getattr(error, 'code', ''), flush=True)
    return False


if __name__ == '__main__':
    with ThreadPoolExecutor(max_workers=3) as pool:
        statuses = list(pool.map(fetch,manifest))
    if not all(statuses):
        sys.exit('Incomplete model')
    (target / 'revision.txt').write_text(revision, encoding='ascii')
    print('Offline model ready')

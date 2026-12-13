"""下载 MediaPipe wasm 运行时到 prototype/wasm/（仅 localhost 全本地模式需要）。

单文件版（圣诞树.html）从 CDN 加载 wasm，不需要本脚本。
用法：python tools/fetch-wasm.py
"""
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(ROOT, 'prototype', 'wasm')
BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm/'
FILES = [
    'vision_wasm_internal.js',
    'vision_wasm_internal.wasm',
    'vision_wasm_nosimd_internal.js',
    'vision_wasm_nosimd_internal.wasm',
]


def main():
    os.makedirs(DEST, exist_ok=True)
    for name in FILES:
        target = os.path.join(DEST, name)
        if os.path.exists(target) and os.path.getsize(target) > 1024:
            print('skip  %-40s %6.2f MB' % (name, os.path.getsize(target) / 1048576))
            continue
        url = BASE + name
        print('get   ' + url)
        try:
            with urllib.request.urlopen(url, timeout=120) as r, open(target, 'wb') as f:
                f.write(r.read())
        except Exception as e:
            sys.exit('下载失败：%s (%s)' % (name, e))
        print('ok    %-40s %6.2f MB' % (name, os.path.getsize(target) / 1048576))
    print('\n完成，接着在项目根目录运行 python -m http.server 8080 即可使用全本地模式。')


if __name__ == '__main__':
    main()

"""把 prototype/index.html + 手势模型打成单文件 HTML。

用法：python tools/build-single.py
产出：圣诞树.html（约 10.6MB，双击即可用）
"""
import base64
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'prototype', 'index.html')
MODEL = os.path.join(ROOT, 'prototype', 'models', 'hand_landmarker.task')
OUT = os.path.join(ROOT, '圣诞树.html')

MARKER = "<script>\n(function () {\n  'use strict';"


def main():
    with open(SRC, encoding='utf-8') as f:
        html = f.read()
    with open(MODEL, 'rb') as f:
        model = f.read()

    if MARKER not in html:
        sys.exit('找不到脚本插入点，检查 index.html 是否被改动')

    b64 = base64.b64encode(model).decode('ascii')
    inject = '<script id="handModelB64" type="text/plain">%s</script>\n\n' % b64
    out = html.replace(MARKER, inject + MARKER, 1)

    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(out)

    print('model  %.2f MB' % (len(model) / 1048576))
    print('output %.2f MB -> %s' % (len(out.encode('utf-8')) / 1048576, OUT))


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""用 mag_decode.py 的 read_mag 解码 MAG，导出 RGB 基准供 JS 移植版比对。

用法:
  python ref_dump.py <mag_decode.py路径> <MAG文件...> [--out 输出目录]

示例:
  python ref_dump.py M:/workbuddy/Claw/tools/magref/mag_decode.py 15-FSW.MAG 19DEZ2.MAG
"""
import sys, os, hashlib

args = list(sys.argv[1:])
if len(args) < 2:
    print(__doc__)
    sys.exit(2)

# 输出目录（默认本脚本所在目录，即 test/）
out_dir = os.path.dirname(os.path.abspath(__file__))
if '--out' in args:
    i = args.index('--out')
    out_dir = args.pop(i + 1)
    args.pop(i)

decoder_path = args.pop(0)
sys.path.insert(0, os.path.dirname(os.path.abspath(decoder_path)))
from mag_decode import read_mag  # noqa: E402

for arg in args:
    w, h, img, info = read_mag(arg)
    rgb = bytes(img)
    md5 = hashlib.md5(rgb).hexdigest()
    base = os.path.splitext(os.path.basename(arg))[0]
    out = os.path.join(out_dir, base + ".ref.rgb")
    open(out, "wb").write(rgb)
    ncolors = len(info["palette"])
    print(f"{base}: w={w} h={h} col256={info['col256']} ncolors={ncolors} "
          f"double_h={info['double_h']} md5={md5} rgbBytes={len(rgb)} -> {out}")

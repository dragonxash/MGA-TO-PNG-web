#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Pillow 回环校验：读取 test-core.mjs 生成的 BMP/GIF，与 .ref.rgb 基准比对；并校验 ZIP。

用法: python verify_bmp_gif.py   （从 test/ 目录运行）
"""
import sys, os, hashlib, zipfile
from PIL import Image

here = os.path.dirname(os.path.abspath(__file__))

def ref_md5(name):
    return hashlib.md5(open(os.path.join(here, name + ".ref.rgb"), "rb").read()).hexdigest()

ok = True
names = [f[:-8] for f in os.listdir(here) if f.endswith(".ref.rgb")]
if not names:
    print("没找到 .ref.rgb 基准文件，先跑 ref_dump.py 生成。")
    sys.exit(2)
for name in names:
    ref = ref_md5(name)
    # BMP
    im = Image.open(os.path.join(here, "_verify", name + ".bmp")).convert("RGB")
    b = im.tobytes()
    m = hashlib.md5(b).hexdigest()
    s = (im.width, im.height)
    bmpok = (m == ref)
    # GIF
    g = Image.open(os.path.join(here, "_verify", name + ".gif")).convert("RGB")
    gm = hashlib.md5(g.tobytes()).hexdigest()
    gok = (gm == ref) and (g.size == s)
    ok = ok and bmpok and gok
    print(f"{name}: size={s} BMP={'✔' if bmpok else '✗'}({m==ref}) GIF={'✔' if gok else '✗'}({gm==ref})")

# ZIP 完整性
zp = os.path.join(here, "_verify", "out.zip")
z = zipfile.ZipFile(zp)
bad = z.testzip()
names = z.namelist()
print(f"\nZIP: {len(names)} 文件, testzip={'✔ 完好' if bad is None else '✗ '+str(bad)} -> {names}")

if not ok or bad is not None:
    sys.exit(1)
print("\nBMP / GIF / ZIP 全部通过 ✓")

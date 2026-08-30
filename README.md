# MAG → PNG / BMP / GIF / JPG（网页端）

在浏览器里直接解码 PC-98 **MAKIchan Graphics**（`.mag` / `.max`）图片，并导出为 PNG / BMP / GIF / JPG 的纯前端网页工具。单文件、零依赖、离线可用，手机浏览器也能直接用。

在线使用：<https://dragonxash.github.io/MGA-TO-PNG-web/>

## 功能

- 拖拽 / 点击多选 `.MAG` / `.MAX` 文件，自动识别 16 色 / 256 色
- 自动处理 PC-98 的 **GRB 调色板顺序** 与 **双倍高度** 模式
- 缩略图预览，点击弹出**原始大小**（再点图片切换 1:1，可滚动 / 双指缩放）
- 导出 PNG / BMP / GIF / JPG，支持单文件下载与全部打包 ZIP
- **反向转换**：上传普通图片（PNG/JPG/BMP/GIF/WebP），量化到 16 / 256 色后编码为 `.mag` 文件，可直接用于 PC-98 模拟器 / 实机
- 全部在本地完成，文件不上传任何服务器

## 使用

1. 下载 [`index.html`](index.html)，用浏览器打开（手机可用浏览器直接打开 / 加入主屏幕）
2. 选择 `.MAG` / `.MAX` 文件（网盘里的先下载到本地）
3. 点缩略图看原始大小，点「下载」按所选格式导出
4. 要反向转换：在下方「图片 → MAG」区上传图片，选目标色数，点「转成 MAG」

## 为什么需要这个工具

MAG 是 PC-98 时代（1990 年代）MAKIchan 系列游戏使用的图片格式，头部签名 `MAKI02  `。它的解码有这些特点：

- **调色板是 GRB 顺序**（不是 RGB），直接按 RGB 读会得到偏色的图
- 256 色是 8 bit 索引，16 色是每像素 4 bit（PC-98 显存平面布局）
- 数据采用 **flagA / flagB 动作表 + 纵向 XOR + 复制偏移** 的压缩方式（PIXEL.ASM 逻辑），不是简单的 RLE
- 非 256 色模式可能带 **LINE200 双倍高度**，行数要 ×2

主流的现代图像库不支持这个格式，本工具的解码逻辑逆向自 MALOR 的 MAGL（MAGL.C + PIXEL.ASM, 1991），与 DOS 下 MAG.EXE 同一套流程。

## 文件结构

```
index.html        主页面（解码器 + 编码器 + UI 全在这个文件里）
test/
  test-core.mjs   Node 端验证：抽取页面内 CORE 段跑解码器，与 Python 基准比对
  test-encode.mjs MAG 编码器回环测试：encode → decode → 逐字节比对
  ref_dump.py     用 Python 版 mag_decode.py 生成 RGB 基准（.ref.rgb）
  verify_bmp_gif.py  Pillow 回环校验 BMP/GIF/ZIP 合法性
```

页面里 `// ==CORE_START== ... // ==CORE_END==` 之间是核心逻辑（解码 + 编码），与 UI 分离，可被 Node 直接抽取测试。

## 反向转换怎么工作的

MAG 是压缩格式（flagA/flagB 动作表 + 复制偏移），编码器采用最稳妥的策略：

- **动作表全 0**：每个像素都走解码器的 `readPixWord` 分支（直接写像素数据），不依赖压缩匹配，保证任何 MAG 解码器都能还原
- **构造"显存布局"**：16 色每 2 像素打包 1 字节（偶像素低半字节）、256 色每像素 1 字节，严格按 PC-98 显存对齐
- **nibble-swap 逆变换**：解码器读取时会把每个字节高低半字节互换，编码器导出 pix 流时预先做同样的互换，保证还原一致
- **量化**：16 / 256 色用中位切分（median cut）取平均色，再按最近色匹配生成索引

编码器用真实 MAG 样本验证过：decode(encode(x)) 逐字节还原，且产物能被 Python 版原版解码器（MAGL.C 同源）正确打开。

## 自己跑测试

```bash
# 1. 用 Python 版解码器生成 RGB 基准（需要 mag_decode.py 及 4 个样本 MAG）
python test/ref_dump.py <mag_decode.py 路径> 15-FSW.MAG 19DEZ2.MAG AHGD0000.MAG CRATEBOX.MAG

# 2. Node 端跑 JS 解码器并与基准逐字节比对，同时生成 BMP/GIF/ZIP
node test/test-core.mjs 15-FSW.MAG 19DEZ2.MAG AHGD0000.MAG CRATEBOX.MAG

# 3. MAG 编码器回环：encode → decode → 逐字节比对
node test/test-encode.mjs 15-FSW.MAG 19DEZ2.MAG AHGD0000.MAG CRATEBOX.MAG

# 4. Pillow 回环校验 BMP/GIF/ZIP
python test/verify_bmp_gif.py
```

## 说明

- PNG / JPG 由浏览器原生编码（canvas）；**BMP / GIF 是本页手写的编码器**
  - GIF 直接使用原图调色板（无有损量化）；对 256 色图采用"无压缩 LZW"（每 252 个数据码发一次 clear code 重置字典，码长恒定）
  - ZIP 为 store 模式（不压缩），仅用于打包多个文件
- 已知限制：MAKI 系列以外的变体（如带透明层 / 4 位压缩的其他厂商格式）未支持；遇到解不开的文件会显示错误而不是崩掉

## License

MIT

// 抽取 index.html 里的 CORE 段，在 Node 中验证解码器与编码器
// 用法: node test-core.mjs <MAG文件1> [<MAG文件2> ...]
// 每个文件需要一个同名 .ref.rgb 基准文件放在本目录（由 ref_dump.py 生成）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const core = html.match(/\/\/ ==CORE_START==([\s\S]*?)\/\/ ==CORE_END==/)[1];
const MAGWEB = new Function(core + '\nreturn MAGWEB;')();
const { decodeMag, encodeBMP, encodeGIF, zipStore, crc32 } = MAGWEB;

const args = process.argv.slice(2);
if (!args.length) {
  console.error('用法: node test-core.mjs <MAG文件...>\n  例如: node test-core.mjs 15-FSW.MAG 19DEZ2.MAG');
  process.exit(2);
}
const srcMap = {};
for (const p of args) {
  const base = path.basename(p).replace(/\.(mag|max)$/i, '');
  srcMap[base] = path.resolve(p);
}
const mags = Object.keys(srcMap);
const vdir = path.join(here, '_verify');
fs.mkdirSync(vdir, { recursive: true });

let allOk = true;
const manifest = [];
for (const name of mags) {
  const buf = fs.readFileSync(srcMap[name]);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
  let d;
  try { d = decodeMag(ab); }
  catch (e) { console.log(`✗ ${name} 解码异常: ${e.message}`); allOk = false; continue; }

  const refPath = path.join(here, `${name}.ref.rgb`);
  if (!fs.existsSync(refPath)) {
    console.log(`! ${name} 缺基准文件 ${name}.ref.rgb，跳过 RGB 比对（仍输出 BMP/GIF）`);
  } else {
    const ref = fs.readFileSync(refPath);
    const got = Buffer.from(d.rgb.buffer, d.rgb.byteOffset, d.rgb.byteLength);
    const md5 = crypto.createHash('md5').update(got).digest('hex');
    const refMd5 = crypto.createHash('md5').update(ref).digest('hex');
    const rgbOk = md5 === refMd5;
    if (!rgbOk) allOk = false;
    console.log(`${rgbOk ? '✔' : '✗'} ${name}: ${d.w}×${d.h} ${d.ncolors}色 RGB md5=${md5} ${rgbOk ? '匹配' : '不匹配!'}`);
  }

  const bmp = Buffer.from(encodeBMP(d.rgb, d.w, d.h));
  const gif = Buffer.from(encodeGIF(d.rgb, d.w, d.h, d.palette, d.index));
  fs.writeFileSync(path.join(vdir, `${name}.bmp`), bmp);
  fs.writeFileSync(path.join(vdir, `${name}.gif`), gif);
  manifest.push({ name, w: d.w, h: d.h });
}

// ZIP 自检
const files = manifest.map(m => {
  const b = fs.readFileSync(path.join(vdir, `${m.name}.bmp`));
  return { name: m.name + '.bmp', data: new Uint8Array(b.buffer, b.byteOffset, b.length) };
});
const zipParts = zipStore(files);
const zipBuf = Buffer.concat(zipParts.map(p => Buffer.from(p.buffer ? p.buffer.slice(p.byteOffset, p.byteOffset + p.byteLength) : p)));
fs.writeFileSync(path.join(vdir, 'out.zip'), zipBuf);
console.log(`ZIP: ${zipBuf.length} 字节, 含 ${files.length} 文件, crc32(0)=0x${crc32(files[0].data).toString(16)}`);

fs.writeFileSync(path.join(vdir, 'manifest.json'), JSON.stringify(manifest));
console.log(allOk ? '\n解码器全部匹配 ✓' : '\n解码器存在不匹配 ✗');
process.exit(allOk ? 0 : 1);

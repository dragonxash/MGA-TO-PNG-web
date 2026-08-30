// MAG 编码器回环测试：decodeMag(encodeMag(x)) 必须逐字节还原 x
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', 'index.html'), 'utf8');
const core = html.match(/\/\/ ==CORE_START==([\s\S]*?)\/\/ ==CORE_END==/)[1];
const MAGWEB = new Function(core + '\nreturn MAGWEB;')();
const { decodeMag, encodeMag } = MAGWEB;

const args = process.argv.slice(2);
if (!args.length) {
  console.error('用法: node test-encode.mjs <MAG文件...>');
  process.exit(2);
}

let allOk = true;
for (const src of args) {
  const name = path.basename(src);
  const orig = fs.readFileSync(src);
  const ab = orig.buffer.slice(orig.byteOffset, orig.byteOffset + orig.length);

  // 1) 用现有解码器解出 调色板+索引（16 色为半字节打包）
  const d = decodeMag(ab);
  const w = d.w, h = d.h;

  // 2) 用编码器重新编码（把索引转成 16 色半字节位流给 encodeMag）
  const enc = encodeMag({ w, h, palette: d.palette, index: d.index, col256: d.col256 });

  // 3) 再解码，比对 RGB 与调色板
  const ab2 = enc.buffer.slice(enc.byteOffset, enc.byteOffset + enc.byteLength);
  const d2 = decodeMag(ab2);
  const sameSize = (d2.w === w) && (d2.h === h) && (d2.col256 === d.col256);
  const rgbOk = sameSize && d2.rgb.length === d.rgb.length &&
    Buffer.compare(Buffer.from(d2.rgb.buffer, d2.rgb.byteOffset, d2.rgb.byteLength),
                   Buffer.from(d.rgb.buffer, d.rgb.byteOffset, d.rgb.byteLength)) === 0;
  const palOk = d2.palette.length === d.palette.length &&
    d2.palette.every((c, i) => c[0] === d.palette[i][0] && c[1] === d.palette[i][1] && c[2] === d.palette[i][2]);
  const ok = rgbOk && palOk;
  if (!ok) allOk = false;
  console.log(`${ok ? '✔' : '✗'} ${name}: ${w}×${h} ${d.col256 ? '256' : '16'}色 编码 ${enc.length}B → 回环RGB=${rgbOk ? '一致' : '不一致!'} 调色板=${palOk ? '一致' : '不一致!'}`);
  if (!ok) {
    console.log('   原文件:', d.col256 ? '256色' : '16色', 'd2:', d2.col256 ? '256色' : '16色');
    if (!rgbOk) console.log('   rgb 长度', d.rgb.length, 'vs', d2.rgb.length);
  }
}

console.log(allOk ? '\n编码器回环全部通过 ✓' : '\n存在回环失败 ✗');
process.exit(allOk ? 0 : 1);

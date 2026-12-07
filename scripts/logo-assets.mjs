// يولّد نسخ الشعار من public/logo-original.(jpg|png):
//  logo.png (خلفية شفافة بالألوان الأصلية) · logo-on-dark.png (الأخضر يصبح كريمياً للخلفيات الداكنة)
//  logo-wordmark-on-dark.png (الكلمة فقط للشريط العلوي) · icon.png (أيقونة مربعة)
import sharp from 'sharp';
import fs from 'node:fs';
const src = fs.existsSync('public/logo-original.png') ? 'public/logo-original.png' : 'public/logo-original.jpg';
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height;
// لون الورق = اللون الأكثر تكراراً في الحواف
const edge = new Map();
for (let x = 0; x < W; x++) for (const y of [0, H - 1]) { const i = (y * W + x) * 3; const k = [data[i], data[i + 1], data[i + 2]].map((v) => v >> 3).join(); edge.set(k, (edge.get(k) || 0) + 1); }
const paper = [...edge.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map((v) => +v * 8 + 4);
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
// لونا الحبر: الأخضر (أغمق لون) والذهبي (أدفأ لون مشبع)
let green = [13, 68, 54], gold = [181, 141, 89];
const Lp = lum(...paper);
function build(recolorGreen) {
  const out = Buffer.alloc(W * H * 4);
  for (let p = 0; p < W * H; p++) {
    const r = data[p * 3], g = data[p * 3 + 1], b = data[p * 3 + 2];
    const warm = r - b > 40 && r > g; // ذهبي
    const ink = warm ? gold : green;
    const a = Math.max(0, Math.min(1, (Lp - lum(r, g, b)) / (Lp - lum(...ink))));
    const col = warm ? gold : recolorGreen ?? green;
    out.set([col[0], col[1], col[2], Math.round(a * 255)], p * 4);
  }
  return sharp(out, { raw: { width: W, height: H, channels: 4 } });
}
const cream = paper;
await (await build(null)).trim().png().toFile('public/logo.png');
const dark = await build(cream).png().toBuffer();
await sharp(dark).trim().png().toFile('public/logo-on-dark.png');
// الكلمة فقط (بدون TADRAK والشعار النصي): الجزء العلوي ~72% من الارتفاع
const wordH = Math.round(H * 0.72);
const wordBuf = await sharp(dark).extract({ left: 0, top: 0, width: W, height: wordH }).png().toBuffer();
await sharp(wordBuf).trim().png().toFile('public/logo-wordmark-on-dark.png');
// أيقونة: حرف التاء مع النقطتين على مربع أخضر
// أيقونة: حرف التاء (أقصى اليمين) مع حركته، بعد أول فجوة فارغة من الأعمدة
const darkRaw = await sharp(dark).raw().toBuffer();
const colInk = (x) => { let n = 0; for (let y = 0; y < wordH; y++) if (darkRaw[(y * W + x) * 4 + 3] > 40) n++; return n; };
let right = W - 1; while (right > 0 && colInk(right) === 0) right--;
let x = right; while (x > 0 && colInk(x) > 0) x--; // نهاية كتلة التاء
// تخطَّ الكتل الصغيرة (الحركة/النقاط) إن كانت منفصلة
let left = x + 1;
if (right - left < W * 0.12) { while (x > 0 && colInk(x) === 0) x--; while (x > 0 && colInk(x) > 0) x--; left = x + 1; }
const teeRaw = await sharp(dark).extract({ left, top: 0, width: right - left + 1, height: wordH }).png().toBuffer();
const tee = await sharp(teeRaw).trim().png().toBuffer();
const S = 512;
const teeR = await sharp(tee).resize({ width: Math.round(S * 0.84), height: Math.round(S * 0.7), fit: 'inside' }).toBuffer();
const meta = await sharp(teeR).metadata();
await sharp({ create: { width: S, height: S, channels: 4, background: { r: green[0], g: green[1], b: green[2], alpha: 1 } } })
  .composite([{ input: Buffer.from(`<svg width="${S}" height="${S}"><rect width="${S}" height="${S}" rx="112" fill="rgb(${green.join(',')})"/></svg>`), blend: 'dest-in' }, { input: teeR, left: Math.round((S - meta.width) / 2), top: Math.round((S - meta.height) / 2) }])
  .png().toFile('app/icon.png');
fs.copyFileSync('app/icon.png', 'app/apple-icon.png');
console.log('paper', paper, 'done');

// يستخرج لوحة الألوان من شعار تَدراك (public/logo.svg أو public/logo.png)
// ويكتب: app/brand.css و lib/brand.json و docs/brand.md
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const svgPath = path.join(root, 'public/logo.svg');
const pngPath = ['public/logo-original.png', 'public/logo-original.jpg', 'public/logo.png'].map((f) => path.join(root, f)).find((f) => fs.existsSync(f)) ?? path.join(root, 'public/logo.png');

const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const parseHex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
function rgbToHsl(r, g, b) { r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), min = Math.min(r, g, b); let h = 0, s = 0; const l = (max + min) / 2; if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h * 360, s, l]; }
function hslToRgb(h, s, l) { h /= 360; const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }; if (s === 0) return [l * 255, l * 255, l * 255]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255]; }
const withL = (h, l, sMul = 1) => { const [H, S] = rgbToHsl(...parseHex(h)); return hex(...hslToRgb(H, Math.min(1, S * sMul), l)); };
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

async function getColors() {
  if (fs.existsSync(pngPath)) {
    const sharp = (await import('sharp')).default;
    const { data, info } = await sharp(pngPath).resize(160, 160, { fit: 'inside' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue; // شفاف
      const key = [data[i], data[i + 1], data[i + 2]].map((v) => v >> 4).join(',');
      const b = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
      b.n++; b.r += data[i]; b.g += data[i + 1]; b.b += data[i + 2];
      buckets.set(key, b);
    }
    return { source: `${path.relative(root, pngPath)} (تكميم بكسلات بـ sharp)`, colors: [...buckets.values()].map((b) => ({ hex: hex(b.r / b.n, b.g / b.n, b.b / b.n), weight: b.n })) };
  }
  if (fs.existsSync(svgPath)) {
    const svg = fs.readFileSync(svgPath, 'utf8');
    const counts = new Map();
    for (const m of svg.matchAll(/(?:fill|stroke|stop-color)\s*[=:]\s*["']?(#[0-9a-fA-F]{3,6})\b/g)) {
      const h = hex(...parseHex(m[1]));
      counts.set(h, (counts.get(h) || 0) + 1);
    }
    // وزن تقريبي: أول لون (غالباً الخلفية/الشكل الأكبر) يأخذ وزناً أعلى
    let i = 0;
    return { source: 'public/logo.svg (قيم fill/stroke)', colors: [...counts.entries()].map(([h, n]) => ({ hex: h, weight: n * 10 + (i++ === 0 ? 100 : 0) })) };
  }
  throw new Error('لم يُعثر على public/logo.png أو public/logo.svg');
}

const { source, colors } = await getColors();
// لون الورق: أكثر لون فاتح غير مشبع في الشعار (خلفيته)
const paperC = [...colors].sort((a, b) => b.weight - a.weight).find((c) => rgbToHsl(...parseHex(c.hex))[2] > 0.88);
const paper = paperC ? paperC.hex : '#F7F3EE';
// الألوان المشبعة (نجمع الدرجات المتقاربة في الصبغة)
const chromaRaw = colors.filter((c) => { const [, s, l] = rgbToHsl(...parseHex(c.hex)); return s > 0.28 && l > 0.1 && l < 0.72; });
const groups = [];
for (const c of chromaRaw.sort((a, b) => b.weight - a.weight)) {
  const h = rgbToHsl(...parseHex(c.hex))[0];
  const g = groups.find((x) => hueDist(x.h, h) < 25);
  if (g) g.weight += c.weight; else groups.push({ h, hex: c.hex, weight: c.weight });
}
groups.sort((a, b) => b.weight - a.weight);
if (!groups.length) throw new Error('الشعار لا يحتوي ألواناً مشبعة كافية');
const primary = groups[0].hex;
const secondary = groups[1]?.hex ?? withL(primary, 0.62);
const third = groups[2]?.hex;
// accent: لون حاد للأزرار الرئيسة. من الشعار: لون ثالث إن وُجد، وإلا الذهبي (الثانوي) بإضاءة أعلى
const accent = third ?? withL(secondary, 0.64, 1.15);
const accentFrom = third ? 'لون ثالث في الشعار' : 'من الشعار: اللون الثانوي (الذهبي) بإضاءة 64% للأزرار';
const pH = rgbToHsl(...parseHex(primary))[0];
const fromHue = (l, s) => hex(...hslToRgb(pH, s, l));
const mix = (a, b, t) => { const A = parseHex(a), B = parseHex(b); return hex(...A.map((v, i) => v + (B[i] - v) * t)); };

const palette = {
  'brand-primary': [primary, 'اللون المهيمن في الشعار (الأخضر)'],
  'brand-secondary': [secondary, groups[1] ? 'اللون الثاني في الشعار (الذهبي)' : 'مشتق من الأساسي'],
  'brand-accent': [accent, accentFrom],
  'brand-paper': [paper, 'لون خلفية الشعار (الكريمي)'],
  'bg-deep': [withL(primary, 0.045), 'مشتق: الأساسي بإضاءة 4.5%'],
  'bg': [withL(primary, 0.075), 'مشتق: الأساسي بإضاءة 7.5%'],
  'surface': [withL(primary, 0.12, 0.85), 'مشتق: الأساسي بإضاءة 12%'],
  'surface-2': [withL(primary, 0.17, 0.75), 'مشتق: الأساسي بإضاءة 17%'],
  'line': [withL(primary, 0.3, 0.45), 'مشتق: الأساسي بإضاءة 30%'],
  'text': [paper, 'لون خلفية الشعار (الكريمي) للنصوص'],
  'muted': [mix(paper, primary, 0.38), 'مشتق: الكريمي ممزوجاً بالأساسي 38%'],
  'on-accent': [withL(primary, 0.06), 'مشتق: الأساسي بإضاءة 6%'],
  // ألوان الحالات (ثابتة، مضبوطة لتنسجم مع اللوحة)
  'state-ok': [fromHue(0.56, 0.5), 'حالة: أخضر إيجابي بصبغة الأساسي'],
  'state-warn': ['#E8894A', 'حالة: كهرماني مائل للبرتقالي (يتميز عن الذهبي)'],
  'state-error': ['#E07A6E', 'حالة: أحمر هادئ'],
  'state-neutral': [fromHue(0.62, 0.1), 'حالة: رمادي محايد بصبغة الأساسي'],
};

const rgbVar = (h) => parseHex(h).join(' ');
const css = `/* مُولَّد آلياً بـ npm run brand من ${source}. لا تعدّله يدوياً. */\n:root {\n${Object.entries(palette).map(([k, [h]]) => `  --${k}: ${h};\n  --${k}-rgb: ${rgbVar(h)};`).join('\n')}\n}\n`;
fs.writeFileSync(path.join(root, 'app/brand.css'), css);
fs.mkdirSync(path.join(root, 'lib'), { recursive: true });
fs.writeFileSync(path.join(root, 'lib/brand.json'), JSON.stringify({ source, palette: Object.fromEntries(Object.entries(palette).map(([k, [h]]) => [k, h])) }, null, 2));
fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/brand.md'), `| المتغير | HEX | المصدر |\n|---|---|---|\n${Object.entries(palette).map(([k, [h, why]]) => `| \`--${k}\` | \`${h}\` | ${why} |`).join('\n')}\n\nمصدر الاستخراج: ${source}\n`);
console.log(source); console.table(Object.fromEntries(Object.entries(palette).map(([k, [h]]) => [k, h])));

import { normalize, nlist, words } from './normalize';

export type Quantity = { value: number; kind: 'money' | 'days' | 'period'; raw: string; payment?: boolean };

const W = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [normalize(k), v]));
const UNITS = W({
  'واحد': 1, 'واحدة': 1, 'اثنين': 2, 'اثنان': 2, 'ثنتين': 2, 'ثلاث': 3, 'ثلاثة': 3, 'أربع': 4, 'أربعة': 4,
  'خمس': 5, 'خمسة': 5, 'ست': 6, 'ستة': 6, 'سبع': 7, 'سبعة': 7, 'ثمان': 8, 'ثمانية': 8, 'ثماني': 8, 'ثمنية': 8,
  'تسع': 9, 'تسعة': 9, 'عشر': 10, 'عشرة': 10,
  'احدعش': 11, 'اثنعش': 12, 'ثلاطعش': 13, 'ثلاثطعش': 13, 'اربعطعش': 14, 'خمسطعش': 15, 'خمستعش': 15, 'ستطعش': 16, 'سبعطعش': 17, 'ثمنطعش': 18, 'تسعطعش': 19,
  'عشرين': 20, 'ثلاثين': 30, 'أربعين': 40, 'خمسين': 50, 'ستين': 60, 'سبعين': 70, 'ثمانين': 80, 'تسعين': 90,
  'مية': 100, 'مائة': 100, 'مئة': 100, 'ميتين': 200, 'مئتين': 200, 'ثلاثمية': 300, 'اربعمية': 400, 'خمسمية': 500, 'ستمية': 600, 'سبعمية': 700, 'ثمانمية': 800, 'تسعمية': 900,
});
const THOUSAND = new Set(nlist(['ألف', 'آلاف', 'الاف', 'الف']));
const TWO_THOUSAND = new Set(nlist(['ألفين', 'الفين']));
const MONEY_UNITS = new Set(nlist(['ريال', 'ريالات', 'رس', 'sar', 'sr']));
const DAY_UNITS = new Set(nlist(['يوم', 'أيام', 'ايام', 'يوما', 'يومًا']));
const WEEK_UNITS = new Set(nlist(['أسبوع', 'اسبوع', 'أسابيع', 'اسابيع']));
const PERIOD_UNITS = new Set(nlist(['سنة', 'سنه', 'سنوات', 'شهر', 'شهور', 'أشهر', 'شهرين', 'سنتين']));
export const PAYMENT_WORDS = nlist(['عربون', 'دفعة', 'دفعه', 'دفعات', 'مقدم', 'حولت', 'أحول', 'احول', 'حوالة', 'تحويل', 'حولتلك', 'بحول', 'نحول']);
const STANDALONE = W({ 'أسبوع': 7, 'اسبوع': 7, 'أسبوعين': 14, 'اسبوعين': 14, 'يومين': 2 });
const PREFIXES = ['وب', 'بال', 'وال', 'و', 'ب', 'ف', 'ل', 'ك', 'ال'];

function stripPrefix(w: string, ok: (x: string) => boolean): string | null {
  if (ok(w)) return w;
  for (const p of PREFIXES) if (w.startsWith(p) && ok(w.slice(p.length))) return w.slice(p.length);
  return null;
}
const isNumWord = (x: string) => x in UNITS || THOUSAND.has(x) || TWO_THOUSAND.has(x);
const isDigits = (x: string) => /^\d{1,3}(,\d{3})+(\.\d+)?$|^\d+(\.\d+)?$/.test(x);

/** يستخرج الكميات (مبالغ/مدد) من رسالة. يعمل على النص بعد التطبيع. */
export function extractQuantities(text: string): Quantity[] {
  const n = normalize(text);
  // فصل الأرقام الملتصقة بحروف مثل "بـ8000" أو "8000ريال"
  const prepared = n.replace(/(\d)([^\d\s,.])/g, '$1 $2').replace(/([^\d\s,.])(\d)/g, '$1 $2');
  const ws = words(prepared.replace(/(\d),(\d{3})/g, '$1#$2')).map((w) => w.replace(/#/g, ','));
  const isPayment = PAYMENT_WORDS.some((p) => n.includes(p));
  const out: Quantity[] = [];
  let i = 0;
  while (i < ws.length) {
    const w = ws[i];
    // كلمات مستقلة: أسبوعين، يومين
    const sa = stripPrefix(w, (x) => x in STANDALONE);
    if (sa && !(i > 0 && (isDigits(ws[i - 1]) || stripPrefix(ws[i - 1], isNumWord)))) {
      out.push({ value: STANDALONE[sa], kind: 'days', raw: w });
      i++; continue;
    }
    let value: number | null = null;
    let start = i;
    let raw: string[] = [];
    let explicitThousand = false;
    if (isDigits(w)) {
      value = parseFloat(w.replace(/,/g, ''));
      raw.push(w); i++;
      const nx = ws[i] && stripPrefix(ws[i], (x) => THOUSAND.has(x));
      if (nx) { value *= 1000; explicitThousand = true; raw.push(ws[i]); i++; }
    } else if (stripPrefix(w, isNumWord)) {
      let total = 0, current = 0, any = false;
      while (i < ws.length) {
        let tok = ws[i];
        if (tok === 'و' && any && ws[i + 1] && stripPrefix(ws[i + 1], isNumWord)) { raw.push(tok); i++; continue; }
        const base = stripPrefix(tok, isNumWord);
        if (!base) break;
        any = true; raw.push(tok); i++;
        if (TWO_THOUSAND.has(base)) { total += (current || 0) * 1000 + 2000; current = 0; explicitThousand = true; }
        else if (THOUSAND.has(base)) { total += (current || 1) * 1000; current = 0; explicitThousand = true; }
        else current += UNITS[base];
      }
      value = total + current;
      void start;
    } else { i++; continue; }
    if (value === null || !isFinite(value) || value <= 0) continue;
    const next = ws[i] ? ws[i] : '';
    const nextBase = (set: Set<string>) => stripPrefix(next, (x) => set.has(x));
    let kind: Quantity['kind'] | null = null;
    if (nextBase(MONEY_UNITS)) { kind = 'money'; raw.push(next); i++; }
    else if (nextBase(DAY_UNITS)) { kind = 'days'; raw.push(next); i++; }
    else if (nextBase(WEEK_UNITS)) { kind = 'days'; value *= 7; raw.push(next); i++; }
    else if (nextBase(PERIOD_UNITS)) { kind = 'period'; raw.push(next); i++; }
    else if (explicitThousand || value >= 500) kind = 'money';
    if (!kind) continue;
    out.push({ value, kind, raw: raw.join(' '), payment: kind === 'money' && isPayment ? true : undefined });
  }
  return out;
}

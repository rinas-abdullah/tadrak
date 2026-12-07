import { normalize, nlist, hasAny, hasStem, words } from './normalize';
import { extractQuantities, PAYMENT_WORDS } from './numbers';
import { questionFor } from './questions';
import { CLAUSE_KEYS, type Analysis, type ChatMessage, type ClauseKey, type ClauseResult, type Label, type Row } from './types';

export const AMBIGUOUS = nlist(['نشوف', 'بعدين', 'على حسب', 'نتفاهم', 'الله يسهل', 'يصير خير', 'نشوف بعدين']);
export const ACCEPT_START = nlist(['تمام', 'موافق', 'أوكي', 'اوكي', 'أوكيه', 'اوك', 'ok', 'okay', 'اتفقنا', 'ماشي', 'طيب', 'خلاص', 'أبشر', 'ابشر']);
export const CONDITION = nlist(['بس', 'بشرط', 'لكن', 'على أن', 'شرط']);
export const POSSIBLE = nlist(['يمكن', 'ممكن', 'بحاول', 'أحاول', 'احاول', 'إن شاء الله', 'ان شاء الله', 'انشالله', 'إنشاءالله', 'عسى']);
const WORK = nlist(['عزل', 'بلاط', 'سباكة', 'كهرباء', 'دهان', 'تمديدات', 'إزالة', 'ازاله', 'تكسير', 'جبس', 'لياسة', 'حمام', 'دورة مياه', 'مطبخ', 'سيراميك', 'بورسلان', 'أرضيات', 'نجارة']);
const MATERIALS_CLEAR = [
  /شامل (ال)?(مواد|خامات)/, /(مواد|بلاط|عزل|خامات|سيراميك)[^\s]* (عليك|علي|علينا|عليه|عليكم|من عندك|من عندي|من عندنا)(?=$|[\s،,.!?؟])/,
  /(بدون|غير شامل) (ال)?(مواد|خامات)/,
];
const MATERIALS_BY_CLIENT = /(مواد|بلاط|عزل|خامات|سيراميك)[^\s]* (عليك|عليكم|من عندك)|بدون (ال)?مواد|غير شامل/;
const KW: Partial<Record<ClauseKey, string[]>> = {
  spec: nlist(['مواصفة', 'مواصفات', 'نوع', 'ماركة', 'موديل', 'مقاس', 'درجة أولى', 'نوعية', 'جودة']),
  payments: [...PAYMENT_WORDS, ...nlist(['الباقي', 'دفعتين', 'أقساط'])],
  warranty: nlist(['ضمان', 'كفالة', 'مضمون']),
  acceptance: nlist(['استلام', 'أستلم', 'تسليم', 'فحص', 'معاينة', 'نستلم']),
  delay: nlist(['تأخير', 'تأخر', 'غرامة', 'تأخرت', 'خصم']),
  changes: nlist(['زيادة', 'إضافي', 'اضافي', 'إضافة', 'تعديل', 'تغيير', 'زياده']),
  dispute: nlist(['خلاف', 'نزاع', 'محكمة', 'تحكيم', 'وسيط', 'شكوى']),
};

/** المقطع من الرسالة الأصلية (مقسومة على الفواصل) الذي يحتوي الدليل. الاقتباس دائماً جزء حرفي من النص. */
function fragment(text: string, test: (n: string) => boolean): string {
  const parts = text.split(/(?<=[،,.!؟?\n])/).map((p) => p.trim().replace(/[،,.!؟?]+$/, '').trim()).filter(Boolean);
  return parts.find((p) => test(normalize(p))) ?? text.trim();
}

function startsWithAny(n: string, list: string[]): boolean {
  const ws = words(n);
  const first = ws[0] ?? '';
  const firstTwo = ws.slice(0, 2).join(' ');
  return list.some((w) => first === w || firstTwo === w);
}

export function classifyMessages(msgs: ChatMessage[]): Row[] {
  let lastPrice: number | null = null;
  let lastDays: number | null = null;
  return msgs.map((m) => {
    const n = normalize(m.text);
    const q = extractQuantities(m.text);
    const prices = q.filter((x) => x.kind === 'money' && !x.payment).map((x) => x.value);
    const days = q.filter((x) => x.kind === 'days').map((x) => x.value);
    const payments = q.filter((x) => x.payment).map((x) => x.value);
    const possible = hasAny(n, POSSIBLE);
    let label: Label;
    let reason: string;
    const valuesText = [
      ...prices.map((p) => `السعر ${p.toLocaleString('en-US')}`),
      ...days.map((d) => `المدة ${d} ${d <= 10 && d >= 3 ? 'أيام' : 'يوماً'}`),
    ].join('، ');
    if (hasAny(n, AMBIGUOUS)) {
      label = 'ambiguous'; reason = 'عبارة غامضة لا تحدد التزاماً';
    } else if (startsWithAny(n, ACCEPT_START) && hasAny(n, CONDITION)) {
      label = 'conditional_acceptance'; reason = 'قبول محتمل مشروط' + (valuesText ? ` (شرط: ${valuesText})` : '');
    } else if (startsWithAny(n, ACCEPT_START)) {
      label = 'possible_acceptance';
      reason = 'قبول محتمل؛ لا تُعد موافقة نهائية على بنود محددة' + (payments.length ? ` (مبلغ ${payments.map((p) => p.toLocaleString('en-US')).join('، ')} دفعة لا سعر)` : '');
    } else if ((prices.length && lastPrice !== null && prices.some((p) => p !== lastPrice)) || (days.length && lastDays !== null && days.some((d) => d !== lastDays))) {
      label = 'counter_offer'; reason = `عرض مضاد (${valuesText})` + (possible ? ' + وعد محتمل' : '');
    } else if (prices.length || days.length) {
      label = 'offer'; reason = `عرض (${valuesText})` + (possible ? ' + وعد محتمل' : '');
    } else if (possible) {
      label = 'possible_promise'; reason = 'صيغة احتمال؛ وعد محتمل غير محدد';
    } else {
      label = 'info'; reason = payments.length ? `معلومة (مبلغ ${payments.join('، ')} دفعة لا سعر)` : 'معلومة';
    }
    if (prices.length) lastPrice = prices[prices.length - 1];
    if (days.length) lastDays = days[days.length - 1];
    return { ...m, label, reason, source: 'rules' as const };
  });
}

export function extractClauses(msgs: ChatMessage[]): { clauses: Record<ClauseKey, ClauseResult>; extracted: Analysis['extracted'] } {
  const clauses = Object.fromEntries(CLAUSE_KEYS.map((k) => [k, { status: 'missing', quote: null, messageIdx: null }])) as Record<ClauseKey, ClauseResult>;
  const priceHits: { v: number; idx: number; quote: string }[] = [];
  const dayHits: { v: number; idx: number; quote: string }[] = [];
  const payments: number[] = [];
  let materialsBy: 'provider' | 'client' | null = null;
  const workSeen = new Map<string, { idx: number; quote: string }>();
  let vagueWork: { idx: number; quote: string } | null = null;

  for (const m of msgs) {
    const n = normalize(m.text);
    for (const q of extractQuantities(m.text)) {
      const quote = fragment(m.text, (fn) => fn.includes(normalize(q.raw).split(' ')[0]));
      if (q.kind === 'money' && !q.payment) priceHits.push({ v: q.value, idx: m.index, quote });
      else if (q.kind === 'money' && q.payment) payments.push(q.value);
      else if (q.kind === 'days') dayHits.push({ v: q.value, idx: m.index, quote });
    }
    // المواد
    const matRe = MATERIALS_CLEAR.find((re) => re.test(n));
    if (matRe) {
      clauses.materials = { status: 'clear', quote: fragment(m.text, (fn) => matRe.test(fn)), messageIdx: m.index };
      materialsBy = MATERIALS_BY_CLIENT.test(n) ? 'client' : 'provider';
    } else if (clauses.materials.status === 'missing' && /(^| )(ال)?(مواد|خامات)( |$)/.test(n)) {
      clauses.materials = { status: 'unclear', quote: fragment(m.text, (fn) => /مواد|خامات/.test(fn)), messageIdx: m.index };
    }
    // النطاق
    for (const w of WORK) if (n.includes(w) && !workSeen.has(w)) workSeen.set(w, { idx: m.index, quote: fragment(m.text, (fn) => fn.includes(w)) });
    if (!vagueWork && /(^| )(ال)?(شغل|عمل)( |$)/.test(n)) vagueWork = { idx: m.index, quote: fragment(m.text, (fn) => /شغل|عمل/.test(fn)) };
    // البقية: مذكور
    for (const [key, list] of Object.entries(KW) as [ClauseKey, string[]][]) {
      if (clauses[key].status !== 'missing') continue;
      if (key === 'payments' && !hasStem(n, list)) continue;
      if (key !== 'payments' && !hasAny(n, list) && !hasStem(n, list.filter((x) => x.length >= 4))) continue;
      clauses[key] = { status: 'mentioned', quote: fragment(m.text, (fn) => hasStem(fn, list)), messageIdx: m.index };
    }
  }

  const uniq = (xs: number[]) => [...new Set(xs)];
  const priceVals = uniq(priceHits.map((h) => h.v));
  if (priceVals.length === 1) clauses.price = { status: 'clear', quote: priceHits[0].quote, messageIdx: priceHits[0].idx };
  else if (priceVals.length > 1) clauses.price = { status: 'conflicting', quote: priceHits[priceHits.length - 1].quote, messageIdx: priceHits[priceHits.length - 1].idx, note: priceVals.map((v) => v.toLocaleString('en-US')).join(' أو ') };
  const dayVals = uniq(dayHits.map((h) => h.v));
  if (dayVals.length === 1) clauses.duration = { status: 'clear', quote: dayHits[0].quote, messageIdx: dayHits[0].idx };
  else if (dayVals.length > 1) clauses.duration = { status: 'conflicting', quote: dayHits[dayHits.length - 1].quote, messageIdx: dayHits[dayHits.length - 1].idx, note: dayVals.join(' أو ') };

  clauses.parties = { status: 'unclear', quote: null, messageIdx: null, note: 'الأسماء في المحادثة لا تكفي لتحديد الأطراف' };

  if (workSeen.size >= 2) {
    const first = [...workSeen.values()][0];
    clauses.scope = { status: 'clear', quote: first.quote, messageIdx: first.idx, note: [...workSeen.keys()].join('، ') };
  } else if (workSeen.size === 1) {
    const first = [...workSeen.values()][0];
    clauses.scope = { status: 'unclear', quote: first.quote, messageIdx: first.idx };
  } else if (vagueWork) {
    clauses.scope = { status: 'unclear', quote: vagueWork.quote, messageIdx: vagueWork.idx };
  }
  if (clauses.payments.status === 'missing' && payments.length) clauses.payments.status = 'mentioned';

  return {
    clauses,
    extracted: { prices: priceVals, days: dayVals, payments, materialsBy },
  };
}

export function questionsFor(clauses: Record<ClauseKey, ClauseResult>) {
  return CLAUSE_KEYS.filter((k) => clauses[k].status !== 'clear').map((k) => ({ key: k, text: questionFor(k, clauses[k].status) }));
}

export function analyzeWithRules(msgs: ChatMessage[]): Analysis {
  const rows = classifyMessages(msgs);
  const { clauses, extracted } = extractClauses(msgs);
  return { rows, clauses, questions: questionsFor(clauses), rejected: [], source: 'rules', extracted };
}

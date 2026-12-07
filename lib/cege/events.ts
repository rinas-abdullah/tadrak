// تصنيف الرسائل الواردة أثناء التنفيذ (قواعد أولاً)
import { normalize, nlist, hasAny, hasStem } from '../rules/normalize';
import { extractQuantities } from '../rules/numbers';
import type { Template } from '../templates';
import { DEPENDENCIES, STAGE_KEYWORDS, type Dependency } from './dependencies';

export const EVENT_TYPES = ['PaymentReported', 'MilestoneUpdate', 'ChangeRequested', 'EvidenceWindowRisk', 'DisputeSignal', 'General'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

const PAY = nlist(['حولت', 'حوّلت', 'دفعت', 'سددت', 'أرسلت المبلغ', 'حولتلك', 'نزلت لك', 'تحويل']);
const DONE = nlist(['خلصنا', 'خلصت', 'انتهينا', 'انتهيت', 'خلص', 'جاهز', 'جاهزة', 'تم']);
const CHANGE = nlist(['زيادة', 'زياده', 'إضافي', 'اضافي', 'نغير', 'نغيّر', 'تعديل', 'بدال', 'بدل', 'نبدل', 'نضيف']);
const DISPUTE = nlist(['مو مثل ما اتفقنا', 'مب مثل ما اتفقنا', 'غير اللي اتفقنا', 'مخالف', 'غش', 'ما عجبني', 'مو زين', 'خربان', 'مو مطابق', 'غير مطابق', 'ما التزمت', 'ما التزم']);
const URGENT = nlist(['بكرا', 'بكره', 'باكر', 'اليوم', 'الحين', 'الصباح', 'الصبح', 'الليلة', 'بعد شوي', 'الآن']);
const START = nlist(['برنكب', 'بنركب', 'بركب', 'نركب', 'راح نركب', 'بنبدا', 'بنبدأ', 'نبدا', 'بنصب', 'نصب', 'بنقفل', 'نقفل', 'بنسكر', 'نسكر', 'بنلبس', 'بيركب', 'بنحط', 'نحط']);
const ACK = nlist(['تمام', 'اوكي', 'أوكي', 'طيب', 'ماشي', 'ok', 'اوك']);

export type EventClassification = {
  type: EventType;
  note: string;
  amount?: number;
  stageKey?: string;
  dependency?: Pick<Dependency, 'id' | 'label' | 'hides'>;
  urgent?: boolean;
  isBareAck?: boolean;
};

function findStage(n: string, template: Template): string | undefined {
  for (const [key, list] of Object.entries(STAGE_KEYWORDS[template])) if (hasStem(n, list)) return key;
  return undefined;
}

export function classifyEvent(text: string, template: Template, opts: { pendingChange?: boolean } = {}): EventClassification {
  const n = normalize(text);
  const q = extractQuantities(text).filter((x) => x.kind === 'money');
  const amount = q[0]?.value;
  const urgent = hasAny(n, URGENT) || hasStem(n, URGENT.filter((u) => u.length > 3));
  const bare = n.replace(/[^\p{L}\p{N}\s]/gu, '').trim();
  const isBareAck = ACK.includes(bare);
  if (isBareAck) {
    return { type: 'General', isBareAck: true, note: opts.pendingChange ? 'رد عام بعد طلب تعديل؛ لا يُعد موافقة. الموافقة تتم من زر الموافقة على الإصدار.' : 'رد عام؛ لا يُعد موافقة على بند محدد.' };
  }
  if (hasAny(n, DISPUTE) || hasStem(n, DISPUTE.filter((d) => d.includes(' ')))) {
    return { type: 'DisputeSignal', note: 'أي التزام تقصد؟ اختر البند لربط الملاحظة به وبالإصدار المعتمد.' };
  }
  if (hasStem(n, PAY) && amount) {
    return { type: 'PaymentReported', amount, note: 'لا تُعد متحققة دون إثبات التحويل وتأكيد المستلم.' };
  }
  const isDone = hasAny(n, DONE);
  const dep = DEPENDENCIES.find((d) => hasStem(n, d.keywords) && d.stage[template]);
  if (dep && !isDone && (hasStem(n, START) || urgent)) {
    return { type: 'EvidenceWindowRisk', stageKey: dep.stage[template], dependency: { id: dep.id, label: dep.label, hides: dep.hides }, urgent, note: `${dep.label} سيُخفي ${dep.hides}.` };
  }
  if (hasStem(n, CHANGE) && (amount || hasStem(n, nlist(['شغل', 'مادة', 'عزل', 'نوع'])))) {
    return { type: 'ChangeRequested', amount, note: 'طلب تعديل: يُفتح نموذج إصدار جديد، ولا أثر له قبل موافقة الطرفين.' };
  }
  if (isDone) {
    const stageKey = findStage(n, template);
    if (stageKey) return { type: 'MilestoneUpdate', stageKey, note: 'أُبلغ عن إنجاز مرحلة. وثّق أدلتها قبل أن تُغطّى.' };
  }
  return { type: 'General', note: 'رسالة عامة.' };
}

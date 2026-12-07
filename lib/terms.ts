import { z } from 'zod';

// بنود الإصدار. الحقول النصية الفارغة تعني «غير محدد».
export const TermsSchema = z.object({
  title: z.string().trim().min(2).max(120),
  template: z.enum(['bath', 'general']),
  providerName: z.string().trim().min(1).max(80),
  clientName: z.string().trim().min(1).max(80),
  price: z.number().int().positive().max(10_000_000),
  days: z.number().int().positive().max(3650),
  materialsBy: z.enum(['provider', 'client', '']),
  spec: z.string().trim().max(300),
  payments: z.string().trim().max(300),
  warranty: z.string().trim().max(300),
  acceptance: z.string().trim().max(300),
  delay: z.string().trim().max(300),
  changes: z.string().trim().max(300),
  dispute: z.string().trim().max(300),
  scope: z.string().trim().max(300),
});
export type Terms = z.infer<typeof TermsSchema>;

export const TERM_LABELS: Record<keyof Terms, string> = {
  title: 'اسم الاتفاق', template: 'نوع العمل', providerName: 'مقدّم الخدمة', clientName: 'العميل', price: 'السعر (ريال)', days: 'المدة (يوم)',
  materialsBy: 'من يوفّر المواد', spec: 'مواصفة المادة الرئيسة', payments: 'الدفعات', warranty: 'الضمان', acceptance: 'معايير الاستلام',
  delay: 'التأخير', changes: 'طريقة التعديلات', dispute: 'تسوية الخلاف', scope: 'نطاق العمل',
};

/** مفتاح البند في الشبكة (Term) المقابل لحقل الإصدار */
export const FIELD_TO_CLAUSE: Partial<Record<keyof Terms, string>> = {
  price: 'price', days: 'duration', materialsBy: 'materials', spec: 'spec', payments: 'payments', warranty: 'warranty',
  acceptance: 'acceptance', delay: 'delay', changes: 'changes', dispute: 'dispute', scope: 'scope', providerName: 'parties', clientName: 'parties',
};

export function formatTerm(key: keyof Terms, v: unknown): string {
  if (key === 'price') return `${Number(v).toLocaleString('en-US')} ريال`;
  if (key === 'days') return `${v} يوماً`;
  if (key === 'materialsBy') return v === 'provider' ? 'مقدّم الخدمة' : v === 'client' ? 'العميل' : 'غير محدد';
  if (key === 'template') return v === 'bath' ? 'ترميم حمام أو مطبخ' : 'صيانة عامة';
  return v === '' || v == null ? 'غير محدد' : String(v);
}

/** عدد البنود الاثني عشر المحددة فعلاً في إصدار معتمد من الطرفين */
export function filledClauseCount(t: Terms): number {
  const f = (s: string) => s.trim() !== '';
  return [t.price > 0, t.materialsBy !== '', f(t.providerName) && f(t.clientName), f(t.scope), t.days > 0, f(t.spec), f(t.payments), f(t.warranty), f(t.acceptance), f(t.delay), f(t.changes), f(t.dispute)].filter(Boolean).length;
}

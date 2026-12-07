'use client';
import { useState } from 'react';
import { TermsSchema, type Terms } from '@/lib/terms';
import { toLatinDigits } from '@/lib/rules/normalize';

export type TermsDraft = {
  title: string; template: 'bath' | 'general'; providerName: string; clientName: string; clientPhone: string; providerPhone: string;
  price: string; days: string; materialsBy: '' | 'provider' | 'client';
  spec: string; payments: string; warranty: string; acceptance: string; delay: string; changes: string; dispute: string; scope: string;
  conflicts?: { price: number[]; days: number[] };
};

export const emptyTerms = (): TermsDraft => ({
  title: '', template: 'general', providerName: '', clientName: '', clientPhone: '', providerPhone: '', price: '', days: '', materialsBy: '',
  spec: '', payments: '', warranty: '', acceptance: '', delay: '', changes: '', dispute: '', scope: '',
});

export const draftFromTerms = (t: Terms): TermsDraft => ({ ...emptyTerms(), ...t, price: String(t.price), days: String(t.days) });

export function toTerms(d: TermsDraft): { terms: Terms; clientPhone?: string; providerPhone?: string } {
  const num = (s: string) => Number(toLatinDigits(s).replace(/[,\s]/g, ''));
  const terms = TermsSchema.parse({
    title: d.title, template: d.template, providerName: d.providerName, clientName: d.clientName, price: num(d.price), days: num(d.days), materialsBy: d.materialsBy,
    spec: d.spec, payments: d.payments, warranty: d.warranty, acceptance: d.acceptance, delay: d.delay, changes: d.changes, dispute: d.dispute, scope: d.scope,
  });
  return { terms, clientPhone: d.clientPhone || undefined, providerPhone: d.providerPhone || undefined };
}

const OPTIONAL: [keyof TermsDraft, string, string][] = [
  ['scope', 'نطاق العمل', 'مثال: إزالة البلاط القديم، سباكة، عزل، بلاط'],
  ['spec', 'مواصفة المادة الرئيسة', 'مثال: عزل مائي نوع A'],
  ['payments', 'الدفعات', 'مثال: 30% مقدم، والباقي عند الاستلام'],
  ['warranty', 'الضمان', ''],
  ['acceptance', 'معايير الاستلام', ''],
  ['delay', 'التأخير', ''],
  ['changes', 'طريقة التعديلات', ''],
  ['dispute', 'تسوية الخلاف', ''],
];

export function TermsForm({ value, onChange, onSubmit, onBack, busy, submitLabel, header, withPhones, lockMeta }: {
  value: TermsDraft; onChange: (d: TermsDraft) => void; onSubmit: (t: ReturnType<typeof toTerms>) => void; onBack?: () => void;
  busy?: boolean; submitLabel: string; header?: React.ReactNode; withPhones?: boolean; lockMeta?: boolean;
}) {
  const [err, setErr] = useState('');
  const set = (k: keyof TermsDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange({ ...value, [k]: e.target.value });
  const unset = <span className="chip ms-1 bg-neutral/15 text-neutral">غير محدد</span>;
  function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    try { onSubmit(toTerms(value)); } catch { setErr('تحقق من الحقول: الاسم والأطراف والسعر والمدة إلزامية.'); }
  }
  return (
    <form onSubmit={submit} className="glass appear space-y-4 p-4 sm:p-5">
      {header}
      {!lockMeta && (
        <>
          <div><label className="label" htmlFor="t-title">اسم الاتفاق</label><input id="t-title" className="field" value={value.title} onChange={set('title')} required /></div>
          <div><label className="label" htmlFor="t-template">نوع العمل</label>
            <select id="t-template" className="field" value={value.template} onChange={set('template')}>
              <option value="bath">ترميم حمام أو مطبخ</option><option value="general">صيانة عامة</option>
            </select></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="t-provider">مقدّم الخدمة</label><input id="t-provider" className="field" value={value.providerName} onChange={set('providerName')} required /></div>
            <div><label className="label" htmlFor="t-client">العميل</label><input id="t-client" className="field" value={value.clientName} onChange={set('clientName')} required /></div>
            {withPhones && <>
              <div><label className="label" htmlFor="t-pp">جوال مقدّم الخدمة (اختياري)</label><input id="t-pp" className="field" inputMode="tel" dir="ltr" value={value.providerPhone} onChange={set('providerPhone')} /></div>
              <div><label className="label" htmlFor="t-cp">جوال العميل (اختياري)</label><input id="t-cp" className="field" inputMode="tel" dir="ltr" value={value.clientPhone} onChange={set('clientPhone')} /></div>
            </>}
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="t-price">السعر (ريال)</label>
          <input id="t-price" className="field" inputMode="numeric" value={value.price} onChange={set('price')} required />
          {!!value.conflicts?.price.length && !value.price && <p className="mt-1 text-xs text-warn">متعارض في المحادثة: {value.conflicts.price.map((p) => p.toLocaleString('en-US')).join(' أو ')}</p>}
        </div>
        <div>
          <label className="label" htmlFor="t-days">المدة (يوم)</label>
          <input id="t-days" className="field" inputMode="numeric" value={value.days} onChange={set('days')} required />
          {!!value.conflicts?.days.length && !value.days && <p className="mt-1 text-xs text-warn" data-testid="days-conflict">متعارض في المحادثة: {value.conflicts.days.join(' أو ')} يوماً</p>}
        </div>
      </div>
      <div><label className="label" htmlFor="t-mat">من يوفّر المواد {!value.materialsBy && unset}</label>
        <select id="t-mat" className="field" value={value.materialsBy} onChange={set('materialsBy')}>
          <option value="">غير محدد</option><option value="provider">مقدّم الخدمة</option><option value="client">العميل</option>
        </select></div>
      {OPTIONAL.map(([k, label, ph]) => (
        <div key={k}><label className="label" htmlFor={`t-${k}`}>{label} {!value[k] && unset}</label>
          <input id={`t-${k}`} className="field" value={value[k] as string} placeholder={ph} onChange={set(k)} /></div>
      ))}
      {err && <p role="alert" className="text-sm text-error">{err}</p>}
      <p className="text-xs text-muted">الموافقة هنا تسجيل إلكتروني، وليست توقيعاً إلكترونياً معتمداً.</p>
      <div className="flex gap-3">
        {onBack && <button type="button" className="btn-ghost" onClick={onBack}>رجوع</button>}
        <button className="btn-primary flex-1" disabled={busy}>{busy ? 'جارٍ الحفظ…' : submitLabel}</button>
      </div>
    </form>
  );
}

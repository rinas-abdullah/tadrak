'use client';
import { useState } from 'react';
import type { AgreementView } from '@/lib/view';
import { TermsDiff } from './TermsDiff';
import { useApi } from './useApi';
import { toLatinDigits } from '@/lib/rules/normalize';

export function EditTab({ view, draft, onDone }: { view: AgreementView; draft: { amount?: number } | null; onDone: () => void }) {
  const base = view.versions.find((v) => v.number === (view.pendingVersion ?? view.activeVersion)) ?? view.versions[view.versions.length - 1];
  const t = base.terms;
  const [spec, setSpec] = useState(t.spec);
  const [priceDelta, setPriceDelta] = useState(draft?.amount ? String(draft.amount) : '');
  const [daysDelta, setDaysDelta] = useState('');
  const [reason, setReason] = useState('');
  const { call, busy, error } = useApi();
  const n = (s: string) => Number(toLatinDigits(s).replace(/[,\s]/g, '')) || 0;
  const next = { ...t, spec: spec.trim(), price: t.price + n(priceDelta), days: t.days + n(daysDelta) };
  const valid = next.price > 0 && next.days > 0 && reason.trim().length >= 2;
  if (!view.activeVersion) return <p className="glass-2 p-3 text-sm text-muted">التعديلات تبدأ بعد اعتماد الإصدار الأول.</p>;
  return (
    <form className="glass appear space-y-4 p-4" onSubmit={async (e) => { e.preventDefault(); if (await call(`/api/agreements/${view.id}/versions`, { method: 'POST', json: { changes: next, reason } })) onDone(); }}>
      {view.pendingVersion && <p className="text-sm text-warn">يوجد إصدار v{view.pendingVersion} بانتظار الموافقة؛ حفظ التعديل يحدّثه ويلغي الموافقات السابقة عليه.</p>}
      <div><label className="label" htmlFor="e-spec">المادة الجديدة</label><input id="e-spec" className="field" value={spec} onChange={(e) => setSpec(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="e-price">زيادة أو نقص السعر</label><input id="e-price" className="field" inputMode="numeric" dir="ltr" placeholder="+1500 أو -500" value={priceDelta} onChange={(e) => setPriceDelta(e.target.value)} /></div>
        <div><label className="label" htmlFor="e-days">زيادة المدة (يوم)</label><input id="e-days" className="field" inputMode="numeric" dir="ltr" placeholder="+3" value={daysDelta} onChange={(e) => setDaysDelta(e.target.value)} /></div>
      </div>
      <div><label className="label" htmlFor="e-reason">سبب التعديل</label><input id="e-reason" className="field" value={reason} onChange={(e) => setReason(e.target.value)} required /></div>
      <h3 className="text-sm font-semibold text-muted">المقارنة: v{view.activeVersion} ← الجديد</h3>
      <TermsDiff prev={view.versions.find((v) => v.number === view.activeVersion)!.terms} next={next} />
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      <button className="btn-primary w-full" disabled={busy || !valid}>اقترح الإصدار الجديد</button>
      <p className="text-xs text-muted">لا يُعتمد ولا يُنفَّذ أي أثر قبل موافقة الطرفين.</p>
    </form>
  );
}

'use client';
import { useState } from 'react';
import type { AgreementView } from '@/lib/view';
import type { EventClassification } from '@/lib/cege/events';
import type { WindowResult } from '@/lib/cege/window';
import { CLAUSE_AR, CLAUSE_KEYS } from '@/lib/rules/types';
import { useApi } from './useApi';
import { fmtDate } from '../ui';

const TYPE_AR: Record<string, string> = {
  PaymentReported: 'إبلاغ عن دفعة', MilestoneUpdate: 'إنجاز مرحلة', ChangeRequested: 'طلب تعديل', EvidenceWindowRisk: 'نافذة إثبات', DisputeSignal: 'إشارة خلاف', General: 'رسالة عامة',
};
type Res = { type: string; classification: EventClassification; classifiedBy: string; window: WindowResult | null; milestone: { stage: string; missing: string[] } | null };

export function EventTab({ view, onChange }: { view: AgreementView; onChange: (amount?: number) => void }) {
  const other = view.parties.find((p) => p.id !== view.me.id)!;
  const [from, setFrom] = useState(view.parties.find((p) => p.role === 'provider')!.id);
  const [text, setText] = useState('');
  const [res, setRes] = useState<Res | null>(null);
  const [disputeKey, setDisputeKey] = useState('');
  const { call, busy, error } = useApi();
  void other;
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const r = await call<Res>(`/api/agreements/${view.id}/events`, { method: 'POST', json: { text, from } });
    if (r) { setRes(r); setDisputeKey(''); }
  }
  const active = view.versions.find((v) => v.number === view.activeVersion);
  return (
    <div className="space-y-4">
      <form onSubmit={send} className="glass appear space-y-3 p-4">
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="المرسل">
          {view.parties.map((p) => (
            <button type="button" key={p.id} role="radio" aria-checked={from === p.id} onClick={() => setFrom(p.id)} className={`btn-sm btn ${from === p.id ? 'bg-accent text-on-accent' : 'border border-line/60'}`}>{p.name}</button>
          ))}
        </div>
        <textarea className="field min-h-[90px]" value={text} onChange={(e) => setText(e.target.value)} placeholder="مثال: بكرا الصباح برنكب البلاط" aria-label="نص الرسالة" required />
        <button className="btn-primary w-full" disabled={busy || !text.trim()}>{busy ? '…' : 'تحليل الرسالة'}</button>
        <p className="text-xs text-muted">محاكاة لرسالة واتساب واردة إلى تَدراك.</p>
      </form>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {res && (
        <section className="glass appear space-y-3 p-4" data-testid="event-result" data-type={res.type}>
          <div className="flex items-center justify-between"><span className="chip bg-secondary/15 text-secondary">{TYPE_AR[res.type]}</span><span className="text-xs text-muted">{res.classifiedBy === 'ai' ? 'ذكاء اصطناعي' : 'قواعد نصية'}</span></div>
          <p className="text-sm">{res.classification.note}</p>
          {res.window && (res.window.complete
            ? <p className="rounded-2xl border border-accent/50 bg-accent/10 p-3 text-sm font-semibold text-accent" data-testid="window-ok">{res.window.title}</p>
            : <p className="rounded-2xl border border-warn/50 bg-warn/10 p-3 text-sm font-semibold text-warn">{res.window.title}</p>)}
          {res.milestone && <p className="text-sm">مرحلة {res.milestone.stage}: {res.milestone.missing.length ? `مطلوب قبل التغطية: ${res.milestone.missing.join('، ')}` : 'أدلتها مسجلة.'}</p>}
          {res.type === 'ChangeRequested' && <button className="btn-primary w-full" onClick={() => onChange(res.classification.amount)}>افتح نموذج التعديل</button>}
          {res.type === 'DisputeSignal' && (
            <div className="space-y-2">
              <label className="label" htmlFor="dk">أي التزام؟</label>
              <select id="dk" className="field" value={disputeKey} onChange={(e) => setDisputeKey(e.target.value)}>
                <option value="">اختر البند</option>
                {CLAUSE_KEYS.map((k) => <option key={k} value={k}>{CLAUSE_AR[k]}</option>)}
              </select>
              {disputeKey && active && <button className="btn-ghost w-full" disabled={busy} onClick={() => call(`/api/agreements/${view.id}/object`, { method: 'POST', json: { versionNumber: active.number, clauseKey: disputeKey, note: `ملاحظة على التنفيذ: ${text}` } }).then((r) => r && setRes(null))}>اربطها بالبند والإصدار v{active.number}</button>}
            </div>
          )}
        </section>
      )}
      {view.events.length > 0 && (
        <section className="space-y-2">
          <h3 className="px-1 text-sm font-semibold text-muted">الرسائل السابقة</h3>
          {view.events.map((e) => (
            <div key={e.id} className="glass-2 p-3 text-sm">
              <div className="flex justify-between gap-2"><span>{view.parties.find((p) => p.id === e.from)?.name}: {e.text}</span><span className="chip shrink-0 bg-neutral/15 text-neutral">{TYPE_AR[e.type]}</span></div>
              <p className="mt-1 text-xs text-muted">{fmtDate(e.createdAt)}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

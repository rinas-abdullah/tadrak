'use client';
import { useState } from 'react';
import type { AgreementView } from '@/lib/view';
import { CLAUSE_AR, CLAUSE_KEYS } from '@/lib/rules/types';
import { TermsDiff, TermsTable } from './TermsDiff';
import { useApi } from './useApi';
import { fmtDate } from '../ui';

export function PendingApproval({ view }: { view: AgreementView }) {
  const { call, busy, error } = useApi();
  const [objecting, setObjecting] = useState(false);
  const [clauseKey, setClauseKey] = useState('general');
  const [note, setNote] = useState('');
  const v = view.versions.find((x) => x.number === view.pendingVersion);
  if (!v) return null;
  const prev = view.versions.find((x) => x.number === view.activeVersion);
  const mine = v.approvals.find((a) => a.partyId === view.me.id && a.valid);
  const name = (id: string) => view.parties.find((p) => p.id === id);
  const myObjections = view.objections.filter((o) => o.versionNumber === v.number);
  return (
    <section className="glass appear space-y-4 border-secondary/50 p-4 sm:p-5" data-testid="pending-approval">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">الإصدار v{v.number} بانتظار الموافقة</h2>
        <span className="chip bg-secondary/15 text-secondary">{v.approvals.filter((a) => a.valid).length} من 2</span>
      </div>
      {v.reason && <p className="text-sm text-muted">السبب: {v.reason}</p>}
      {prev ? <TermsDiff prev={prev.terms} next={v.terms} /> : <TermsTable terms={v.terms} />}
      <ul className="space-y-1 text-sm">
        {view.parties.map((p) => {
          const a = v.approvals.find((x) => x.partyId === p.id && x.valid);
          return <li key={p.id} className="flex justify-between"><span>{p.name} ({p.role === 'client' ? 'العميل' : 'مقدّم الخدمة'})</span><span className={a ? 'text-accent' : 'text-muted'}>{a ? `وافق · ${fmtDate(a.approvedAt)}` : 'لم يوافق بعد'}</span></li>;
        })}
      </ul>
      <p className="mono" dir="ltr">termsHash {v.termsHash}</p>
      {myObjections.map((o) => <p key={o.id} className="rounded-xl border border-warn/40 bg-warn/5 p-2 text-sm"><span className="text-warn">اعتراض {name(o.partyId)?.name}</span> · {o.clauseKey === 'general' ? 'عام' : CLAUSE_AR[o.clauseKey as keyof typeof CLAUSE_AR]}: {o.note}</p>)}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {!mine && (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-primary" disabled={busy} data-testid="approve" onClick={() => call(`/api/agreements/${view.id}/approve`, { method: 'POST', json: { versionNumber: v.number, termsHash: v.termsHash } })}>أوافق على v{v.number}</button>
          <button className="btn-ghost" onClick={() => setObjecting(!objecting)}>لدي اعتراض</button>
        </div>
      )}
      {mine && <p className="text-sm text-accent">سجّلت موافقتك. بانتظار الطرف الآخر.</p>}
      {objecting && (
        <form className="space-y-2" onSubmit={async (e) => { e.preventDefault(); if (await call(`/api/agreements/${view.id}/object`, { method: 'POST', json: { versionNumber: v.number, clauseKey, note } })) { setNote(''); setObjecting(false); } }}>
          <select className="field" value={clauseKey} onChange={(e) => setClauseKey(e.target.value)} aria-label="البند">
            <option value="general">عام</option>
            {CLAUSE_KEYS.map((k) => <option key={k} value={k}>{CLAUSE_AR[k]}</option>)}
          </select>
          <textarea className="field" required minLength={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="اكتب اعتراضك" />
          <button className="btn-ghost w-full" disabled={busy}>إرسال الاعتراض</button>
        </form>
      )}
      <p className="text-xs text-muted">الموافقة هنا تسجيل إلكتروني، وليست توقيعاً إلكترونياً معتمداً.</p>
    </section>
  );
}

'use client';
import type { AgreementView } from '@/lib/view';
import { TermsTable } from './TermsDiff';
import { filledClauseCount } from '@/lib/terms';
import { ClauseGrid } from '../Clauses';
import { ImpactCard } from './ImpactCard';
import { CLAUSE_AR, type ClauseKey } from '@/lib/rules/types';
import { LabelChip, fmtDate } from '../ui';

export function TermsTab({ view }: { view: AgreementView }) {
  const active = view.versions.find((v) => v.number === view.activeVersion);
  const shown = active ?? view.versions[view.versions.length - 1];
  const clauses = Object.fromEntries(view.versions[0].clauses.map((c) => [c.key, c]));
  return (
    <div className="space-y-4">
      <section className="glass appear p-4">
        <h3 className="mb-2 font-bold">{active ? `البنود المعتمدة v${active.number}` : `مسودة v${shown.number} (غير معتمدة)`}</h3>
        <TermsTable terms={shown.terms} />
      </section>
      <section className="glass appear space-y-2 p-4">
        <h3 className="font-bold">الإصدارات</h3>
        {view.versions.map((v) => (
          <div key={v.number} className="glass-2 p-3 text-sm">
            <div className="flex justify-between"><span className="font-semibold">v{v.number}</span><span className="text-muted">{{ approved: 'معتمد', pending: 'بانتظار الموافقة', superseded: 'سابق' }[v.status]}</span></div>
            {v.reason && <p className="text-xs text-muted">{v.reason}</p>}
            {v.approvals.map((a) => <p key={a.partyId} className="text-xs text-muted">{view.parties.find((p) => p.id === a.partyId)?.name}: {fmtDate(a.approvedAt)}</p>)}
            <p className="mono" dir="ltr">{v.termsHash}</p>
            {v.impact && <div className="mt-2"><ImpactCard impact={v.impact} /></div>}
          </div>
        ))}
      </section>
      <section className="glass appear space-y-3 p-4">
        <div className="flex items-center justify-between"><h3 className="font-bold">تحليل المحادثة الأصلية</h3><span className="chip border border-line/60 text-xs text-muted">{view.analysis?.source === 'ai' ? 'ذكاء اصطناعي + تحقق من المصادر' : 'قواعد نصية'}</span></div>
        <ol className="space-y-2">{view.messages.map((m) => (
          <li key={m.index} className="glass-2 p-2 text-sm"><div className="flex justify-between gap-2"><span><span className="text-muted">{m.sender}: </span>{m.text}</span><LabelChip label={m.label} /></div><p className="text-xs text-muted">{m.reason}</p></li>
        ))}</ol>
        <ClauseGrid clauses={clauses} approvedCount={active ? filledClauseCount(active.terms) : 0} />
        {view.analysis?.rejected?.map((r) => <p key={r.key} className="rounded-xl border border-error/50 bg-error/10 p-2 text-sm text-error">رُفض: لا مصدر حرفي · {CLAUSE_AR[r.key as ClauseKey]} <span className="line-through">«{r.quote}»</span></p>)}
        <p className="mono" dir="ltr">chat SHA-256 {view.chatHash}</p>
      </section>
    </div>
  );
}

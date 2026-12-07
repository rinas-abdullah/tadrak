'use client';
import type { AgreementView } from '@/lib/view';
import type { Impact } from '@/lib/cege/graph';
import { ImpactCard } from './ImpactCard';

export function Alerts({ view, onDocument }: { view: AgreementView; onDocument: () => void }) {
  const open = view.alerts.filter((a) => !a.resolved && a.kind !== 'pending_approval');
  if (!open.length) return null;
  return (
    <div className="space-y-3">
      {open.map((a) => a.kind === 'evidence_window' ? (
        <section key={a.id} className="appear rounded-card border border-warn/60 bg-warn/10 p-4 backdrop-blur" role="alert" data-testid="window-alert">
          <div className="flex items-start justify-between gap-2">
            <p className="font-bold text-warn">{a.title}</p>
            {(a.details as { urgent?: boolean }).urgent && <span className="chip shrink-0 bg-warn text-on-accent">عاجل</span>}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <button className="btn-ghost btn-sm" onClick={onDocument}>وثّق الآن</button>
            <button className="btn-ghost btn-sm" onClick={onDocument}>ارفع تقريراً فنياً</button>
            <a className="btn-ghost btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`نحتاج فحص مختص قبل البدء: ${a.title}`)}`} target="_blank" rel="noopener noreferrer">اطلب فحص مختص</a>
          </div>
          <p className="mt-2 text-xs text-muted">القرار لكم، وتَدراك لا يمنع العمل.</p>
        </section>
      ) : a.kind === 'stale_evidence' ? (
        <ImpactCard key={a.id} impact={a.details as unknown as Impact} />
      ) : null)}
    </div>
  );
}

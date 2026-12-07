import type { Impact } from '@/lib/cege/graph';
import { TERM_LABELS, type Terms } from '@/lib/terms';

export function ImpactCard({ impact }: { impact: Impact }) {
  return (
    <section className="glass appear space-y-3 p-4" data-testid="impact-card">
      <p className="font-bold">{impact.summary}</p>
      <div className="flex flex-wrap gap-1">
        {impact.changedFields.map((f) => <span key={f} className="chip bg-warn/15 text-warn">متغيّر: {TERM_LABELS[f as keyof Terms] ?? f}</span>)}
      </div>
      <ul className="space-y-1 text-sm">
        {impact.requirementUpdates.map((r) => <li key={r.id} className="rounded-xl border border-warn/40 bg-warn/5 px-3 py-2">مطلوب للإصدار v{r.sinceVersion}: {r.text}</li>)}
        {impact.evidenceUpdates.map((e) => <li key={e.id} className="rounded-xl border border-error/40 bg-error/5 px-3 py-2"><span className="text-error">مرتبط بإصدار سابق:</span> {e.fileName} — {e.staleReason}</li>)}
        {impact.outOfScope.length > 0 && <li className="rounded-xl border border-neutral/30 px-3 py-2 text-neutral">خارج النطاق: {impact.outOfScope.length} عناصر لم تتأثر</li>}
      </ul>
      <p className="text-sm font-semibold text-accent">لم يُحذف أي دليل.</p>
      <p className="text-xs text-muted">الألوان حالات داخل النظام، لا أحكام قانونية على الأدلة.</p>
    </section>
  );
}

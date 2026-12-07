import { TERM_LABELS, formatTerm, type Terms } from '@/lib/terms';

const ORDER: (keyof Terms)[] = ['price', 'days', 'materialsBy', 'spec', 'scope', 'payments', 'warranty', 'acceptance', 'delay', 'changes', 'dispute', 'providerName', 'clientName', 'template', 'title'];

export function TermsTable({ terms }: { terms: Terms }) {
  return (
    <dl className="divide-y divide-line/30 text-sm">
      {ORDER.map((k) => (
        <div key={k} className="flex justify-between gap-3 py-2">
          <dt className="text-muted">{TERM_LABELS[k]}</dt>
          <dd className={`text-end font-medium ${formatTerm(k, terms[k]) === 'غير محدد' ? 'text-neutral' : ''}`}>{formatTerm(k, terms[k])}</dd>
        </div>
      ))}
    </dl>
  );
}

export function TermsDiff({ prev, next }: { prev: Terms; next: Terms }) {
  const changed = ORDER.filter((k) => JSON.stringify(prev[k]) !== JSON.stringify(next[k]));
  if (!changed.length) return <p className="text-sm text-muted">لا تغيير.</p>;
  return (
    <div className="space-y-2" data-testid="diff">
      {changed.map((k) => (
        <div key={k} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-warn/40 bg-warn/5 p-2 text-sm">
          <span className="col-span-3 text-xs text-muted">{TERM_LABELS[k]}</span>
          <span className="text-muted line-through">{formatTerm(k, prev[k])}</span>
          <span aria-hidden>←</span>
          <span className="font-semibold text-warn">{formatTerm(k, next[k])}</span>
        </div>
      ))}
    </div>
  );
}

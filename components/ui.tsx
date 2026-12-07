import type { ClauseStatus, Label } from '@/lib/rules/types';
import { LABEL_AR, STATUS_AR } from '@/lib/rules/types';

export const LABEL_CLS: Record<Label, string> = {
  offer: 'bg-accent/15 text-accent',
  counter_offer: 'bg-warn/15 text-warn',
  possible_acceptance: 'bg-secondary/15 text-secondary',
  conditional_acceptance: 'bg-warn/15 text-warn',
  possible_promise: 'bg-secondary/10 text-secondary',
  ambiguous: 'bg-error/15 text-error',
  info: 'bg-neutral/15 text-neutral',
};
export const STATUS_CLS: Record<ClauseStatus, string> = {
  clear: 'border-accent/50 bg-accent/10 text-accent',
  unclear: 'border-warn/50 bg-warn/10 text-warn',
  conflicting: 'border-error/50 bg-error/10 text-error',
  missing: 'border-neutral/30 bg-neutral/5 text-neutral',
  mentioned: 'border-secondary/50 bg-secondary/10 text-secondary',
};

export function LabelChip({ label }: { label: string }) {
  const l = label as Label;
  return <span className={`chip ${LABEL_CLS[l] ?? LABEL_CLS.info}`}>{LABEL_AR[l] ?? label}</span>;
}
export function StatusChip({ status }: { status: string }) {
  const s = status as ClauseStatus;
  return <span className={`chip border ${STATUS_CLS[s] ?? STATUS_CLS.missing}`}>{STATUS_AR[s] ?? status}</span>;
}
export function ExampleBadge() {
  return <span className="chip border border-secondary/50 text-secondary">مثال افتراضي</span>;
}
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`glass appear p-4 sm:p-5 ${className}`}>{children}</section>;
}
export function Hash({ value, label }: { value: string; label?: string }) {
  return <p className="mono" dir="ltr">{label ? <span className="text-muted/70">{label} </span> : null}{value}</p>;
}
export const fmtDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString('ar-SA-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

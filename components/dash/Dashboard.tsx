'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { AgreementView } from '@/lib/view';
import { ExampleBadge } from '../ui';
import { formatTerm } from '@/lib/terms';
import { PendingApproval } from './PendingApproval';
import { Alerts } from './Alerts';
import { StagesTab } from './StagesTab';
import { EventTab } from './EventTab';
import { EditTab } from './EditTab';
import { TermsTab } from './TermsTab';
import { LogTab } from './LogTab';
import { InviteShare } from '../InviteShare';

const TABS = [
  ['stages', 'المراحل والأدلة'], ['event', 'رسالة واردة'], ['edit', 'تعديل'], ['terms', 'البنود'], ['log', 'السجل'], ['file', 'ملف الإثبات'],
] as const;
type Tab = (typeof TABS)[number][0];

export default function Dashboard({ view }: { view: AgreementView }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('stages');
  const [changeDraft, setChangeDraft] = useState<{ amount?: number } | null>(null);
  // مزامنة بين جهازي الطرفين
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') router.refresh(); }, 8000);
    return () => clearInterval(t);
  }, [router]);
  const other = view.parties.find((p) => p.id !== view.me.id)!;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return (
    <div className="space-y-4">
      <Overview view={view} />

      {other.inviteToken && (
        <section className="glass appear space-y-2 p-4">
          <p className="text-sm font-semibold">{other.role === 'client' ? 'العميل' : 'مقدّم الخدمة'} لم يفتح دعوته بعد</p>
          <InviteShare link={`${origin}/invite/${other.inviteToken}`} title={view.title} />
        </section>
      )}

      <PendingApproval view={view} />
      <Alerts view={view} onDocument={() => setTab('stages')} />

      <nav className="no-print -mx-4 overflow-x-auto px-4" aria-label="التبويبات">
        <div className="flex w-max gap-1 rounded-2xl border border-line/40 bg-surface/70 p-1 backdrop-blur">
          {TABS.map(([k, label]) => k === 'file'
            ? <Link key={k} href={`/a/${view.id}/file`} className="btn-sm btn text-muted">{label}</Link>
            : <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`btn-sm btn ${tab === k ? 'bg-accent text-on-accent' : 'text-muted'}`}>{label}</button>)}
        </div>
      </nav>

      {tab === 'stages' && <StagesTab view={view} />}
      {tab === 'event' && <EventTab view={view} onChange={(amount) => { setChangeDraft({ amount }); setTab('edit'); }} />}
      {tab === 'edit' && <EditTab view={view} draft={changeDraft} onDone={() => setTab('terms')} />}
      {tab === 'terms' && <TermsTab view={view} />}
      {tab === 'log' && <LogTab view={view} />}
    </div>
  );
}

function Overview({ view }: { view: AgreementView }) {
  const v = view.versions.find((x) => x.number === view.activeVersion) ?? view.versions[view.versions.length - 1];
  const reqs = view.stages.flatMap((s) => s.requirements);
  const done = reqs.filter((r) => r.status === 'recorded').length;
  const pct = reqs.length ? Math.round((done / reqs.length) * 100) : 0;
  const role = view.me.role === 'client' ? 'العميل' : 'مقدّم الخدمة';
  return (
    <section className="glass appear p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">أنت: {role}</p>
          <h1 className="mt-1 text-xl font-extrabold leading-snug">{view.title}</h1>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <span className={`chip ${view.activeVersion ? 'bg-ok/15 text-ok' : 'bg-warn/15 text-warn'}`}>{view.activeVersion ? `معتمد v${view.activeVersion}` : 'بانتظار الموافقة'}</span>
          {view.isExample && <ExampleBadge />}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="glass-2 px-2 py-2.5"><dt className="text-[11px] text-muted">السعر</dt><dd className="mt-0.5 text-sm font-bold">{formatTerm('price', v.terms.price)}</dd></div>
        <div className="glass-2 px-2 py-2.5"><dt className="text-[11px] text-muted">المدة</dt><dd className="mt-0.5 text-sm font-bold">{formatTerm('days', v.terms.days)}</dd></div>
        <div className="glass-2 px-2 py-2.5"><dt className="text-[11px] text-muted">المادة</dt><dd className="mt-0.5 truncate text-sm font-bold">{v.terms.spec || '—'}</dd></div>
      </dl>
      <div className="mt-4">
        <div className="mb-1.5 flex justify-between text-xs text-muted"><span>الأدلة المسجّلة</span><span>{done} من {reqs.length}</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-line/40" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-l from-ok to-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </section>
  );
}

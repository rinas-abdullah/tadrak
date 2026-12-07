'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { AgreementView } from '@/lib/view';
import { ExampleBadge } from '../ui';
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold">{view.title}</h1>
          <p className="text-xs text-muted">أنت: {view.me.role === 'client' ? 'العميل' : 'مقدّم الخدمة'} · {view.activeVersion ? `الإصدار المعتمد v${view.activeVersion}` : 'لا يوجد إصدار معتمد بعد'}</p>
        </div>
        {view.isExample && <ExampleBadge />}
      </div>

      {other.inviteToken && (
        <section className="glass appear space-y-2 p-4">
          <p className="text-sm font-semibold">{other.role === 'client' ? 'العميل' : 'مقدّم الخدمة'} لم يفتح دعوته بعد</p>
          <InviteShare link={`${origin}/invite/${other.inviteToken}`} title={view.title} />
        </section>
      )}

      <PendingApproval view={view} />
      <Alerts view={view} onDocument={() => setTab('stages')} />

      <nav className="no-print -mx-4 overflow-x-auto px-4" aria-label="التبويبات">
        <div className="flex w-max gap-1 rounded-2xl border border-line/40 bg-surface/50 p-1">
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

'use client';
import { useState } from 'react';
import type { AgreementView } from '@/lib/view';
import { fmtDate } from '../ui';

const ACTION_AR: Record<string, string> = {
  agreement_created: 'إنشاء الاتفاق', chat_analyzed: 'تحليل المحادثة', version_proposed: 'اقتراح إصدار', version_edited: 'تعديل إصدار معلّق', version_approved: 'موافقة',
  version_activated: 'اعتماد إصدار', objection_recorded: 'اعتراض', evidence_uploaded: 'رفع دليل', event_received: 'رسالة واردة', evidence_window_alert: 'تنبيه نافذة إثبات',
  evidence_window_ok: 'نافذة إثبات مكتملة', cege_reevaluated: 'إعادة تقييم انتقائية', party_joined: 'انضمام طرف', capture_challenge_issued: 'رمز التقاط',
};

export function LogTab({ view }: { view: AgreementView }) {
  const [res, setRes] = useState<{ ok: boolean; brokenAt?: number; reason?: string; count?: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const actor = (a: string) => a === 'system' ? 'النظام' : view.parties.find((p) => p.id === a)?.name ?? a;
  return (
    <div className="space-y-3">
      <div className="glass-2 flex flex-wrap items-center justify-between gap-3 p-3">
        <button className="btn-primary btn-sm" disabled={busy} onClick={async () => { setBusy(true); const r = await fetch(`/api/agreements/${view.id}/log/verify`); setRes(await r.json()); setBusy(false); }}>تحقق من السلسلة</button>
        {res && (res.ok ? <span className="font-semibold text-accent" data-testid="chain-ok">السلسلة سليمة ✓</span> : <span className="font-semibold text-error">السلسلة مكسورة عند السطر {res.brokenAt}: {res.reason}</span>)}
      </div>
      <ol className="space-y-2">
        {view.log.map((l) => (
          <li key={l.seq} className={`glass-2 p-3 text-sm ${res && !res.ok && res.brokenAt === l.seq ? 'border-error' : ''}`}>
            <div className="flex justify-between gap-2"><span className="font-semibold">{l.seq}. {ACTION_AR[l.action] ?? l.action}</span><span className="text-xs text-muted">{fmtDate(l.at)}</span></div>
            <p className="text-xs text-muted">{actor(l.actor)}{l.action === 'cege_reevaluated' ? ` · ${(l.payload as { summary?: string }).summary}` : ''}</p>
            <p className="mono" dir="ltr">{l.hash}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

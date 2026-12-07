'use client';
import { useEffect, useRef, useState } from 'react';
import type { AgreementView } from '@/lib/view';
import { sha256Hex } from '@/lib/sha256-browser';
import { useApi } from './useApi';
import { fmtDate } from '../ui';

type Req = AgreementView['stages'][number]['requirements'][number];
const REQ_STATUS: Record<Req['status'], [string, string]> = {
  required: ['مطلوب', 'bg-neutral/15 text-neutral'],
  recorded: ['مسجّل', 'bg-accent/15 text-accent'],
  stale: ['مرتبط بإصدار سابق', 'bg-error/15 text-error'],
};

export function StagesTab({ view }: { view: AgreementView }) {
  const [challenge, setChallenge] = useState<{ code: string; expiresAt: string } | null>(null);
  const { call, busy, error } = useApi();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = challenge ? Math.max(0, Math.floor((new Date(challenge.expiresAt).getTime() - now) / 1000)) : 0;
  const activeChallenge = challenge && left > 0 ? challenge.code : null;
  return (
    <div className="space-y-4">
      {!view.activeVersion && <p className="glass-2 p-3 text-sm text-muted">رفع الأدلة يبدأ بعد موافقة الطرفين على الإصدار الأول.</p>}
      <section className="glass-2 flex flex-wrap items-center justify-between gap-3 p-3">
        {activeChallenge ? (
          <p className="text-sm">اكتب الرمز <span className="mx-1 rounded-lg bg-accent px-2 py-0.5 font-mono text-lg font-bold text-on-accent" data-testid="capture-code">{activeChallenge}</span> على ورقة بجانب العمل وصوّرها · {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
        ) : <p className="text-sm text-muted">التقاط محصور زمنياً برمز صالح 5 دقائق</p>}
        <button className="btn-ghost btn-sm" disabled={busy} onClick={async () => { const r = await call<{ code: string; expiresAt: string }>('/api/capture-challenge', { method: 'POST', json: { agreementId: view.id } }); if (r) setChallenge(r); }}>التقط الآن</button>
        {activeChallenge && <p className="w-full text-xs text-muted">يقلل إعادة استخدام صور قديمة، ولا يمنع التلاعب مطلقاً.</p>}
      </section>
      {error && <p role="alert" className="text-sm text-error">{error}</p>}
      {view.stages.map((s) => (
        <section key={s.id} className="glass appear p-4" data-stage={s.key}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold">{s.order + 1}. {s.name}</h3>
            {s.covers.length > 0 && <span className="text-xs text-muted">يغطي: {s.covers.map((k) => view.stages.find((x) => x.key === k)?.name).join('، ')}</span>}
          </div>
          <ul className="space-y-3">
            {s.requirements.map((r) => <Requirement key={r.id} req={r} view={view} captureCode={activeChallenge} onUsed={() => setChallenge(null)} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Requirement({ req, view, captureCode, onUsed }: { req: Req; view: AgreementView; captureCode: string | null; onUsed: () => void }) {
  const { call, busy, error, setError } = useApi();
  const input = useRef<HTMLInputElement>(null);
  const [hash, setHash] = useState('');
  const [label, cls] = REQ_STATUS[req.status];
  async function upload(f: File) {
    setError('');
    if (f.size > 10 * 1024 * 1024) { setError('الحد الأعلى 10MB'); return; }
    const buf = await f.arrayBuffer();
    const h = await sha256Hex(buf);
    setHash(h);
    let takenAt = '';
    if (f.type.startsWith('image/')) {
      try { const exifr = (await import('exifr')).default; const d = await exifr.parse(f, ['DateTimeOriginal']); if (d?.DateTimeOriginal instanceof Date) takenAt = d.DateTimeOriginal.toISOString(); } catch { /* لا EXIF */ }
    }
    const fd = new FormData();
    fd.set('file', f); fd.set('requirementId', req.id); fd.set('clientSha256', h); if (takenAt) fd.set('clientTakenAt', takenAt);
    if (captureCode) fd.set('captureCode', captureCode);
    if (await call(`/api/agreements/${view.id}/evidence`, { method: 'POST', body: fd })) { setHash(''); if (captureCode) onUsed(); }
    if (input.current) input.current.value = '';
  }
  return (
    <li className="glass-2 p-3" data-req={req.key} data-status={req.status}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{req.text}</p>
          <span className={`chip mt-1 ${cls}`}>{label}</span>{req.sinceVersion > 1 && <span className="ms-2 text-xs text-muted">مطلوب للإصدار v{req.sinceVersion}</span>}
        </div>
        <label className={`btn-ghost btn-sm shrink-0 cursor-pointer ${busy || !view.activeVersion ? 'pointer-events-none opacity-50' : ''}`}>
          {busy ? 'جارٍ الرفع…' : 'رفع دليل'}
          <input ref={input} type="file" accept="image/*,application/pdf" capture="environment" className="sr-only" data-testid={`upload-${req.key}`}
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} disabled={busy || !view.activeVersion} />
        </label>
      </div>
      {hash && busy && <p className="mono mt-2" dir="ltr">SHA-256 {hash}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-error">{error}</p>}
      {req.evidence.length > 0 && (
        <ul className="mt-3 space-y-2">
          {req.evidence.map((e) => (
            <li key={e.id} className={`flex gap-3 rounded-xl border p-2 ${e.stale ? 'border-error/40 bg-error/5' : 'border-line/30'}`}>
              {e.mimeType.startsWith('image/')
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={e.url} alt={e.fileName} className="h-16 w-16 shrink-0 rounded-lg object-cover" loading="lazy" />
                : <a href={e.url} target="_blank" rel="noopener noreferrer" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-xs">PDF</a>}
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate font-semibold text-text">{e.fileName}</p>
                <p className="text-muted">استُلم في الخادم: {fmtDate(e.serverAt)} · v{e.versionNumber}</p>
                {e.clientTakenAt && <p className="text-muted">يُذكر أنه التُقط في: {fmtDate(e.clientTakenAt)}</p>}
                {e.captureCode && <p className="text-muted">رمز الالتقاط: {e.captureCode}</p>}
                {e.stale && <p className="text-error">{e.staleReason}</p>}
                <p className="mono" dir="ltr">{e.sha256}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

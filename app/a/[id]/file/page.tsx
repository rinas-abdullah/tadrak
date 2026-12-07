import Link from 'next/link';
import { currentParty } from '@/lib/auth';
import { getView } from '@/lib/service';
import { toView } from '@/lib/view';
import { TERM_LABELS, formatTerm, type Terms } from '@/lib/terms';
import PrintButton from './PrintButton';

export const dynamic = 'force-dynamic';
const d = (iso: string | null) => (iso ? new Date(iso).toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : '—');
const STATUS: Record<string, string> = { required: 'مطلوب', recorded: 'مسجّل', stale: 'مرتبط بإصدار سابق' };

export default async function ProofFile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const party = await currentParty(id);
  if (!party) return <div className="glass p-6 text-center">لست طرفاً في هذا الاتفاق.</div>;
  const v = toView(await getView(id, party.id));
  const active = v.versions.find((x) => x.number === v.activeVersion);
  const current = active ?? v.versions[v.versions.length - 1];
  const name = (pid: string) => v.parties.find((p) => p.id === pid)?.name ?? pid;
  const evidence = v.stages.flatMap((s) => s.requirements.flatMap((r) => r.evidence.map((e) => ({ ...e, stage: s.name, req: r.text }))));
  const lastHash = v.log[v.log.length - 1]?.hash ?? '—';
  const th = 'border border-line/40 p-1.5 text-start align-top print:border-black/30';
  return (
    <article className="print-page space-y-5 text-sm">
      <div className="no-print flex gap-2"><Link href={`/a/${id}`} className="btn-ghost btn-sm">رجوع</Link><PrintButton /></div>
      <header className="flex items-center gap-3 border-b border-line/40 pb-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-on-dark.png" alt="شعار تَدراك" width={532} height={278} className="h-14 w-auto print:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={532} height={278} className="hidden h-16 w-auto print:block" />
        <div>
          <h1 className="text-xl font-extrabold">ملف الإثبات: {v.title}</h1>
          <p className="text-xs">أُنشئ {d(v.createdAt)}{v.isExample ? ' · مثال افتراضي' : ''}</p>
        </div>
      </header>
      <section><h2 className="mb-1 font-bold">الأطراف</h2>
        <ul>{v.parties.map((p) => <li key={p.id}>{p.role === 'client' ? 'العميل' : 'مقدّم الخدمة'}: {p.name}{p.phone ? ` · ${p.phone}` : ''}</li>)}</ul></section>
      <section><h2 className="mb-1 font-bold">الإصدارات والموافقات</h2>
        <table className="w-full border-collapse text-xs"><thead><tr><th className={th}>الإصدار</th><th className={th}>الحالة</th><th className={th}>الموافقات</th><th className={th}>بصمة البنود</th></tr></thead>
          <tbody>{v.versions.map((x) => <tr key={x.number}><td className={th}>v{x.number}{x.reason ? ` — ${x.reason}` : ''}</td><td className={th}>{{ approved: 'معتمد', pending: 'بانتظار الموافقة', superseded: 'سابق' }[x.status]}</td>
            <td className={th}>{x.approvals.map((a) => <div key={a.partyId}>{name(a.partyId)}: {d(a.approvedAt)}</div>)}</td><td className={`${th} font-mono break-all`} dir="ltr">{x.termsHash}</td></tr>)}</tbody></table></section>
      <section><h2 className="mb-1 font-bold">البنود {active ? `المعتمدة (v${active.number})` : '(غير معتمدة بعد)'}</h2>
        <table className="w-full border-collapse text-xs"><tbody>{(Object.keys(TERM_LABELS) as (keyof Terms)[]).map((k) => <tr key={k}><td className={th}>{TERM_LABELS[k]}</td><td className={th}>{formatTerm(k, current.terms[k])}</td></tr>)}</tbody></table></section>
      <section><h2 className="mb-1 font-bold">الأدلة</h2>
        {evidence.length === 0 ? <p>لا توجد أدلة.</p> : (
          <div className="overflow-x-auto"><table className="w-full border-collapse text-xs"><thead><tr><th className={th}>الملف</th><th className={th}>المرحلة</th><th className={th}>الإصدار</th><th className={th}>وقت الخادم</th><th className={th}>الوقت المذكور</th><th className={th}>SHA-256</th><th className={th}>الحالة</th></tr></thead>
            <tbody>{evidence.map((e) => <tr key={e.id}><td className={th}>{e.fileName}<div className="text-[10px]">{e.req}</div></td><td className={th}>{e.stage}</td><td className={th}>v{e.versionNumber}</td><td className={th}>{d(e.serverAt)}</td><td className={th}>{e.clientTakenAt ? `يُذكر أنه ${d(e.clientTakenAt)}` : '—'}</td><td className={`${th} font-mono break-all text-[10px]`} dir="ltr">{e.sha256}</td><td className={th}>{e.stale ? STATUS.stale : 'مسجّل'}</td></tr>)}</tbody></table></div>
        )}</section>
      <section><h2 className="mb-1 font-bold">التنبيهات</h2>
        {v.alerts.length === 0 ? <p>لا توجد تنبيهات.</p> : <ul className="list-disc ps-5">{v.alerts.map((a) => <li key={a.id}>{d(a.createdAt)} — {a.title}{a.resolved ? ' (أُغلق)' : ''}</li>)}</ul>}</section>
      <section className="space-y-1"><h2 className="font-bold">البصمات</h2>
        <p>بصمة المحادثة الأصلية: <span className="font-mono text-xs break-all" dir="ltr">{v.chatHash}</span></p>
        <p>آخر بصمة في السجل (السطر {v.log.length}): <span className="font-mono text-xs break-all" dir="ltr">{lastHash}</span></p></section>
      <footer className="border-t border-line/40 pt-3 text-xs">هذا الملف تنظيم للمعلومات ولا يُعد رأياً قانونياً. البصمة تثبت عدم تغيّر الملف بعد تسجيله، ولا تثبت صحة الوقائع ولا هوية المصوّر. تقدير الأدلة وحجيتها للجهة المختصة.</footer>
    </article>
  );
}

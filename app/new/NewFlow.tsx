'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { parseChat, chatFromZip } from '@/lib/rules/whatsapp';
import type { Analysis, ChatMessage } from '@/lib/rules/types';
import { CLAUSE_AR, type ClauseKey } from '@/lib/rules/types';
import { EXAMPLE_CHAT, EXAMPLE_TITLE } from '@/lib/example';
import { Card, LabelChip, ExampleBadge } from '@/components/ui';
import { ClauseGrid } from '@/components/Clauses';
import { TermsForm, emptyTerms, type TermsDraft } from '@/components/TermsForm';
import { InviteShare } from '@/components/InviteShare';

type Step = 'input' | 'result' | 'terms' | 'done';

export default function NewFlow() {
  const sp = useSearchParams();
  const router = useRouter();
  const isExample = sp.get('example') === '1';
  const [step, setStep] = useState<Step>('input');
  const [chat, setChat] = useState('');
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [terms, setTerms] = useState<TermsDraft>(emptyTerms());
  const [role, setRole] = useState<'client' | 'provider'>('client');
  const [created, setCreated] = useState<{ id: string; link: string; otherRole: string } | null>(null);

  useEffect(() => { if (isExample) setChat(EXAMPLE_CHAT); }, [isExample]);
  const parsed = useMemo(() => (chat.trim() ? parseChat(chat) : null), [chat]);

  async function onFile(f: File) {
    setErr('');
    try {
      const text = /\.zip$/i.test(f.name) ? await chatFromZip(await f.arrayBuffer()) : await f.text();
      setChat(text);
    } catch (e) { setErr(e instanceof Error ? e.message : 'تعذّر قراءة الملف'); }
  }

  async function runAnalyze() {
    if (!parsed?.messages.length) { setErr('لم أجد رسائل بصيغة «الاسم: النص».'); return; }
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: parsed.messages }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      const a = j as Analysis;
      setMessages(parsed.messages); setAnalysis(a);
      const senders = [...new Set(parsed.messages.map((m) => m.sender))];
      const provider = senders.find((s) => !/عميل|client/i.test(s)) ?? senders[0] ?? '';
      const client = senders.find((s) => s !== provider) ?? '';
      const ex = a.extracted;
      setTerms({
        ...emptyTerms(), title: isExample ? EXAMPLE_TITLE : '', template: isExample ? 'bath' : 'general',
        providerName: provider, clientName: client,
        price: a.clauses.price.status === 'clear' ? String(ex.prices[0]) : '',
        days: a.clauses.duration.status === 'clear' ? String(ex.days[0]) : '',
        materialsBy: a.clauses.materials.status === 'clear' && ex.materialsBy ? ex.materialsBy : '',
        conflicts: { price: a.clauses.price.status === 'conflicting' ? ex.prices : [], days: a.clauses.duration.status === 'conflicting' ? ex.days : [] },
      });
      setStep('result');
    } catch (e) { setErr(e instanceof Error ? e.message : 'تعذّر التحليل'); } finally { setBusy(false); }
  }

  async function create(t: ReturnType<typeof import('@/components/TermsForm').toTerms>) {
    if (!analysis) return;
    setBusy(true); setErr('');
    try {
      const r = await fetch('/api/agreements', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatText: chat, messages, clauses: analysis.clauses, source: analysis.source, terms: t.terms, creatorRole: role, clientPhone: t.clientPhone, providerPhone: t.providerPhone, isExample }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setCreated({ id: j.id, link: j.inviteLinks[j.otherRole], otherRole: j.otherRole });
      setStep('done');
    } catch (e) { setErr(e instanceof Error ? e.message : 'تعذّر الإنشاء'); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <Stepper step={step} />
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold">{{ input: 'المحادثة', result: 'نتيجة التحليل', terms: 'بنود الإصدار v1', done: 'أُنشئ الاتفاق' }[step]}</h1>
        {isExample && <ExampleBadge />}
      </div>
      {err && <p role="alert" className="rounded-2xl border border-error/50 bg-error/10 p-3 text-sm text-error">{err}</p>}

      {step === 'input' && (
        <Card className="space-y-4">
          <label className="label" htmlFor="chat">الصق المحادثة: سطر لكل رسالة بصيغة «الاسم: النص»، أو ارفع ملف تصدير واتساب</label>
          <textarea id="chat" className="field min-h-[200px] leading-7" value={chat} onChange={(e) => setChat(e.target.value)} placeholder={'أبو فهد: الشغل كامل بثمانية آلاف\nالعميل: تمام'} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="btn-ghost btn-sm cursor-pointer">
              رفع ملف (.txt أو .zip)
              <input type="file" accept=".txt,.zip,text/plain,application/zip" className="sr-only" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            </label>
            {parsed && <span className="text-xs text-muted">{parsed.messages.length} رسالة · {parsed.format === 'plain' ? 'نص' : parsed.format === 'ios' ? 'تصدير iOS' : 'تصدير Android'}{parsed.skipped ? ` · تُجوهل ${parsed.skipped}` : ''}</span>}
          </div>
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--brand-accent)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>سيُحلَّل النص لاستخراج بنود الاتفاق فقط. أبلغ الطرف الآخر قبل رفع محادثته.</span>
          </label>
          <button className="btn-primary w-full" disabled={!consent || busy || !parsed?.messages.length} onClick={runAnalyze}>{busy ? 'جارٍ التحليل…' : 'حلّل المحادثة'}</button>
        </Card>
      )}

      {step === 'result' && analysis && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="chip border border-line/60 text-muted" data-testid="source">{analysis.source === 'ai' ? 'ذكاء اصطناعي + تحقق من المصادر' : 'قواعد نصية'}</span>
            {analysis.fallbackNote && <span className="text-muted">{analysis.fallbackNote}</span>}
          </div>
          <Card>
            <ol className="space-y-3">
              {analysis.rows.map((r) => (
                <li key={r.index} className="glass-2 p-3" data-testid="msg-row">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm"><span className="font-semibold text-muted">{r.sender}: </span>{r.text}</p>
                    <LabelChip label={r.label} />
                  </div>
                  <p className="mt-1 text-xs text-muted">{r.reason}</p>
                </li>
              ))}
            </ol>
          </Card>
          <Card><ClauseGrid clauses={analysis.clauses} /></Card>
          {analysis.rejected.length > 0 && (
            <Card className="border-error/50">
              {analysis.rejected.map((r) => (
                <div key={r.key} className="mb-2 rounded-2xl border border-error/50 bg-error/10 p-3 text-sm" data-testid="rejected">
                  <p className="font-semibold text-error">رُفض: لا مصدر حرفي · {CLAUSE_AR[r.key as ClauseKey]}</p>
                  <p className="mt-1 text-muted line-through">«{r.quote}»</p>
                </div>
              ))}
            </Card>
          )}
          {analysis.questions.length > 0 && (
            <Card>
              <h2 className="mb-2 text-sm font-semibold text-muted">أسئلة للطرفين</h2>
              <ul className="space-y-2 text-sm">{analysis.questions.map((q) => <li key={q.key}><span className="text-muted">{CLAUSE_AR[q.key as ClauseKey]}: </span>{q.text}</li>)}</ul>
            </Card>
          )}
          <div className="flex gap-3">
            <button className="btn-ghost" onClick={() => setStep('input')}>رجوع</button>
            <button className="btn-primary flex-1" onClick={() => setStep('terms')}>استكمال البنود</button>
          </div>
        </>
      )}

      {step === 'terms' && (
        <TermsForm value={terms} onChange={setTerms} busy={busy} submitLabel="إنشاء الاتفاق" withPhones
          header={
            <fieldset className="mb-4">
              <legend className="label">أنا</legend>
              <div className="grid grid-cols-2 gap-2">
                {(['client', 'provider'] as const).map((r) => (
                  <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)} className={`btn-sm btn ${role === r ? 'bg-accent text-on-accent' : 'border border-line/60'}`}>{r === 'client' ? 'العميل' : 'مقدّم الخدمة'}</button>
                ))}
              </div>
            </fieldset>
          }
          onSubmit={create} onBack={() => setStep('result')} />
      )}

      {step === 'done' && created && (
        <Card className="space-y-4">
          <p className="text-sm text-muted">أرسل الرابط إلى {created.otherRole === 'client' ? 'العميل' : 'مقدّم الخدمة'} ليراجع البنود ويوافق أو يعترض.</p>
          <InviteShare link={created.link} title={terms.title} />
          <button className="btn-primary w-full" onClick={() => router.push(`/a/${created.id}`)}>افتح لوحة الاتفاق</button>
        </Card>
      )}
    </div>
  );
}

const STEP_LIST: [Step, string][] = [['input', 'المحادثة'], ['result', 'التحليل'], ['terms', 'البنود'], ['done', 'الدعوة']];
function Stepper({ step }: { step: Step }) {
  const cur = STEP_LIST.findIndex(([k]) => k === step);
  return (
    <ol className="flex items-center gap-1.5" aria-label="مراحل الإنشاء">
      {STEP_LIST.map(([k, label], i) => (
        <li key={k} className="flex flex-1 flex-col gap-1.5" aria-current={i === cur ? 'step' : undefined}>
          <span className={`h-1 rounded-full transition-colors ${i <= cur ? 'bg-accent' : 'bg-line/50'}`} />
          <span className={`text-[11px] ${i === cur ? 'font-semibold text-accent' : 'text-muted'}`}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

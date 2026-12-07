import Link from 'next/link';
import { prisma } from '@/lib/db';
import { myAgreementIds } from '@/lib/auth';
import { ExampleBadge } from '@/components/ui';
import { IconChat, IconDoc, IconCamera, IconBell, IconShield, IconGraph, IconLayers, IconArrow } from '@/components/icons';

export const dynamic = 'force-dynamic';

const STATUS: Record<string, [string, string]> = {
  draft: ['بانتظار الموافقة', 'bg-warn/15 text-warn'],
  active: ['معتمد', 'bg-ok/15 text-ok'],
  completed: ['مكتمل', 'bg-neutral/15 text-neutral'],
};

const STEPS = [
  { icon: IconChat, title: 'المحادثة', text: 'الصقها أو ارفع ملف واتساب' },
  { icon: IconDoc, title: 'الاتفاق', text: 'بنود واضحة يوافق عليها الطرفان' },
  { icon: IconCamera, title: 'الأدلة', text: 'صور وبصمات لكل مرحلة' },
  { icon: IconBell, title: 'التنبيه', text: 'قبل أن يُغطّى عمل بلا دليل' },
];

const INNOVATIONS = [
  { icon: IconShield, title: 'وقاية استباقية', text: 'يكشف الغموض والتعارض والنقص، ويقترح أسئلة محايدة.' },
  { icon: IconLayers, title: 'نوافذ الإثبات', text: 'ينبّه قبل أن يُخفي البلاط عزلاً لم يُوثَّق اختباره.' },
  { icon: IconGraph, title: 'إعادة تقييم انتقائية', text: 'عند تغيير المادة يُعاد تقييم المتأثر فقط، دون حذف أي دليل.' },
];

export default async function Home() {
  const ids = await myAgreementIds();
  const list = ids.length ? await prisma.agreement.findMany({ where: { id: { in: ids } }, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, status: true, isExample: true, createdAt: true } }) : [];
  return (
    <div className="space-y-8">
      <section className="glass appear overflow-hidden px-5 pb-7 pt-8 text-center sm:px-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-on-dark.png" alt="تَدراك: قبل أن يصبح الخلاف قضية" width={532} height={278} className="mx-auto h-auto w-[min(78%,320px)]" />
        <h1 className="mx-auto mt-7 max-w-md text-[1.6rem] font-extrabold leading-[1.5] [text-wrap:balance] sm:max-w-xl sm:text-3xl">
          اتفاق واتساب <span className="text-accent">واضح</span>، وأدلته <span className="text-accent">محفوظة</span>
        </h1>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/new" className="btn-primary sm:min-w-[180px]">ابدأ اتفاقاً جديداً</Link>
          <Link href="/new?example=1" className="btn-ghost sm:min-w-[180px]">جرّب بمثال جاهز</Link>
        </div>
      </section>

      {list.length > 0 && (
        <section className="space-y-3 appear">
          <h2 className="eyebrow px-1">اتفاقاتي</h2>
          {list.map((a) => {
            const [label, cls] = STATUS[a.status] ?? [a.status, 'bg-neutral/15 text-neutral'];
            return (
              <Link key={a.id} href={`/a/${a.id}`} className="glass-2 group flex min-h-[64px] items-center justify-between gap-3 p-4 transition hover:border-accent/40 hover:bg-surface-2/70">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{a.title}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">{a.createdAt.toLocaleDateString('ar-SA-u-nu-latn', { dateStyle: 'medium' })}{a.isExample && <ExampleBadge />}</p>
                </div>
                <span className="flex shrink-0 items-center gap-2">
                  <span className={`chip ${cls}`}>{label}</span>
                  <IconArrow className="h-4 w-4 text-muted transition group-hover:-translate-x-0.5 group-hover:text-accent" />
                </span>
              </Link>
            );
          })}
        </section>
      )}

      <section className="appear">
        <h2 className="eyebrow mb-3 px-1">كيف يعمل</h2>
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="glass-2 relative p-4">
              <span className="absolute end-3 top-3 font-mono text-xs text-secondary/70">0{i + 1}</span>
              <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent"><s.icon /></span>
              <p className="font-bold">{s.title}</p>
              <p className="mt-1 text-xs leading-5 text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="appear">
        <h2 className="eyebrow mb-3 px-1">ما الذي يميّزه</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {INNOVATIONS.map((x) => (
            <div key={x.title} className="glass p-5">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-secondary/30 bg-secondary/10 text-accent"><x.icon className="h-6 w-6" /></span>
              <p className="font-bold">{x.title}</p>
              <p className="mt-1.5 text-sm leading-6 text-muted">{x.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

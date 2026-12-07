import Link from 'next/link';
import { prisma } from '@/lib/db';
import { myAgreementIds } from '@/lib/auth';
import { ExampleBadge } from '@/components/ui';

export const dynamic = 'force-dynamic';

const STATUS: Record<string, string> = { draft: 'بانتظار الموافقة', active: 'معتمد', completed: 'مكتمل' };

export default async function Home() {
  const ids = await myAgreementIds();
  const list = ids.length ? await prisma.agreement.findMany({ where: { id: { in: ids } }, orderBy: { createdAt: 'desc' }, select: { id: true, title: true, status: true, isExample: true, createdAt: true } }) : [];
  return (
    <div className="space-y-6">
      <section className="glass appear p-6 text-center sm:p-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={72} height={72} className="mx-auto mb-4 h-[72px] w-[72px]" />
        <h1 className="text-2xl font-extrabold leading-snug sm:text-3xl">من محادثة واتساب إلى اتفاق واضح وأدلة محفوظة</h1>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/new" className="btn-primary">اتفاق جديد</Link>
          <Link href="/new?example=1" className="btn-ghost">جرّب بمثال جاهز</Link>
        </div>
      </section>
      {list.length > 0 && (
        <section className="space-y-3">
          <h2 className="px-1 text-sm font-semibold text-muted">اتفاقاتي</h2>
          {list.map((a) => (
            <Link key={a.id} href={`/a/${a.id}`} className="glass-2 flex min-h-[56px] items-center justify-between gap-3 p-4 hover:bg-surface-2/70">
              <span className="font-semibold">{a.title}</span>
              <span className="flex shrink-0 items-center gap-2 text-xs text-muted">{a.isExample && <ExampleBadge />}{STATUS[a.status] ?? a.status}</span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}

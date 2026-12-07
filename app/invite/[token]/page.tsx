import { prisma } from '@/lib/db';
import { TermsTable } from '@/components/dash/TermsDiff';
import { ExampleBadge } from '@/components/ui';
import type { Terms } from '@/lib/terms';
import JoinButton from './JoinButton';

export const dynamic = 'force-dynamic';

export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const party = /^[A-Za-z0-9_-]{43}$/.test(token) ? await prisma.party.findUnique({ where: { inviteToken: token }, include: { agreement: { include: { versions: { orderBy: { number: 'desc' }, take: 1 } } } } }) : null;
  if (!party) return <div className="glass p-6 text-center">رابط الدعوة غير صالح.</div>;
  const v = party.agreement.versions[0];
  return (
    <div className="space-y-4">
      <section className="glass appear p-5 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo-on-dark.png" alt="شعار تَدراك" width={532} height={278} className="mx-auto mb-4 h-auto w-40" />
        <p className="eyebrow">دعوة إلى {party.role === 'client' ? 'العميل' : 'مقدّم الخدمة'}: {party.name}</p>
        <h1 className="mt-1 text-xl font-extrabold">{party.agreement.title}</h1>
        {party.agreement.isExample && <div className="mt-2"><ExampleBadge /></div>}
      </section>
      <section className="glass appear p-4">
        <h2 className="mb-2 font-bold">بنود الإصدار v{v.number}</h2>
        <TermsTable terms={v.terms as Terms} />
      </section>
      <JoinButton token={token} />
      <p className="text-center text-xs text-muted">الموافقة هنا تسجيل إلكتروني، وليست توقيعاً إلكترونياً معتمداً. الدخول برابط الدعوة ليس تحققاً رسمياً من الهوية.</p>
    </div>
  );
}

import Link from 'next/link';
import { currentParty } from '@/lib/auth';
import { getView } from '@/lib/service';
import { toView } from '@/lib/view';
import Dashboard from '@/components/dash/Dashboard';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const party = await currentParty(id);
  if (!party) {
    return (
      <div className="glass p-6 text-center">
        <p className="font-semibold">لست طرفاً في هذا الاتفاق على هذا الجهاز.</p>
        <p className="mt-2 text-sm text-muted">افتح رابط الدعوة الخاص بك.</p>
        <Link href="/" className="btn-ghost mt-4">الرئيسية</Link>
      </div>
    );
  }
  const view = toView(await getView(id, party.id));
  return <Dashboard view={view} />;
}

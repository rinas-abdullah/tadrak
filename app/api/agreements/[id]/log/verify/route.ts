import { NextResponse } from 'next/server';
import { handle, requireParty } from '@/lib/api';
import { verifyChain } from '@/lib/audit';

export function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    await requireParty(id);
    return NextResponse.json(await verifyChain(id));
  });
}

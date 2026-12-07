import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle, requireParty } from '@/lib/api';
import { proposeVersion } from '@/lib/service';
import { TermsSchema } from '@/lib/terms';

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const party = await requireParty(id);
    const { changes, reason } = await body(req, z.object({ changes: TermsSchema, reason: z.string().trim().min(2).max(500) }));
    return NextResponse.json(await proposeVersion(id, party.id, changes, reason));
  });
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle, requireParty } from '@/lib/api';
import { approve } from '@/lib/service';

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const party = await requireParty(id);
    const { versionNumber, termsHash } = await body(req, z.object({ versionNumber: z.number().int().positive(), termsHash: z.string().regex(/^[0-9a-f]{64}$/) }));
    return NextResponse.json(await approve(id, party.id, versionNumber, termsHash, req.headers.get('user-agent')));
  });
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle, requireParty } from '@/lib/api';
import { createChallenge } from '@/lib/service';

export function POST(req: Request) {
  return handle(async () => {
    const { agreementId } = await body(req, z.object({ agreementId: z.string().min(1) }));
    const party = await requireParty(agreementId);
    return NextResponse.json(await createChallenge(agreementId, party.id));
  });
}

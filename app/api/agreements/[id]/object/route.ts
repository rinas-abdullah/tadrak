import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle, requireParty } from '@/lib/api';
import { objectTo } from '@/lib/service';
import { CLAUSE_KEYS } from '@/lib/rules/types';

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const party = await requireParty(id);
    const b = await body(req, z.object({ versionNumber: z.number().int().positive(), clauseKey: z.enum([...CLAUSE_KEYS, 'general']), note: z.string().trim().min(2).max(1000) }));
    return NextResponse.json(await objectTo(id, party.id, b.versionNumber, b.clauseKey, b.note));
  });
}

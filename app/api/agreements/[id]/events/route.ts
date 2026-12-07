import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle, requireParty } from '@/lib/api';
import { postEvent } from '@/lib/service';
import { classifyEventAi } from '@/lib/ai/events';

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const party = await requireParty(id);
    const { text, from } = await body(req, z.object({ text: z.string().trim().min(1).max(2000), from: z.string().min(1) }));
    const r = await postEvent(id, party.id, text, from, process.env.ANTHROPIC_API_KEY ? classifyEventAi : undefined);
    return NextResponse.json({ type: r.type, classification: r.classification, classifiedBy: r.classifiedBy, window: r.window, milestone: r.milestone, alert: r.alert });
  });
}

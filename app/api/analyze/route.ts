import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, clientIp, fail, handle } from '@/lib/api';
import { analyze } from '@/lib/ai/analyze';
import { rateLimit } from '@/lib/ratelimit';
import { MessagesIn } from '@/lib/schemas';

export const maxDuration = 30;

export function POST(req: Request) {
  return handle(async () => {
    if (!(await rateLimit(`analyze:${clientIp(req)}`, 20, 600))) return fail(429, 'محاولات كثيرة. انتظر قليلاً ثم أعد المحاولة');
    const { messages } = await body(req, z.object({ messages: MessagesIn }));
    const msgs = messages.map((m, i) => ({ ...m, index: i, sentAt: m.sentAt ?? null }));
    return NextResponse.json(await analyze(msgs));
  });
}

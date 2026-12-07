import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle } from '@/lib/api';
import { addToken } from '@/lib/auth';
import { createAgreement } from '@/lib/service';
import { analyze } from '@/lib/ai/analyze';
import { analyzeWithRules } from '@/lib/rules/analyze';
import { verifyQuotes } from '@/lib/ai/verify';
import { TermsSchema } from '@/lib/terms';
import { MessagesIn } from '@/lib/schemas';
import { CLAUSE_KEYS, CLAUSE_STATUSES } from '@/lib/rules/types';

const ClauseIn = z.object({ status: z.enum(CLAUSE_STATUSES), quote: z.string().max(2000).nullable().optional(), messageIdx: z.number().int().nullable().optional() });
const Input = z.object({
  chatText: z.string().min(1).max(200_000),
  messages: MessagesIn,
  clauses: z.object(Object.fromEntries(CLAUSE_KEYS.map((k) => [k, ClauseIn])) as Record<(typeof CLAUSE_KEYS)[number], typeof ClauseIn>).optional(),
  source: z.enum(['rules', 'ai']).optional(),
  terms: TermsSchema,
  creatorRole: z.enum(['client', 'provider']),
  clientPhone: z.string().max(20).optional(),
  providerPhone: z.string().max(20).optional(),
  isExample: z.boolean().optional(),
});

export function POST(req: Request) {
  return handle(async () => {
    const input = await body(req, Input);
    const messages = input.messages.map((m, i) => ({ ...m, index: i, sentAt: m.sentAt ?? null }));
    // لا نثق بالبنود القادمة من المتصفح: القواعد تُعاد في الخادم، وأي بند من الذكاء الاصطناعي يمر بفحص المصدر الحرفي مرة أخرى
    let analysis = analyzeWithRules(messages);
    if (input.source === 'ai' && input.clauses) {
      const { clauses, rejected } = verifyQuotes(input.clauses as typeof analysis.clauses, messages);
      analysis = { ...analysis, clauses, rejected, source: 'ai' };
    } else if (!input.clauses) {
      analysis = await analyze(messages);
    }
    const res = await createAgreement({ ...input, messages, analysis });
    await addToken(res.creatorToken);
    const origin = new URL(req.url).origin;
    return NextResponse.json({ id: res.id, otherRole: res.otherRole, inviteLinks: { client: `${origin}/invite/${res.inviteTokens.client}`, provider: `${origin}/invite/${res.inviteTokens.provider}` } });
  });
}

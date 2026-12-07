// قاعدة منع البنود المختلقة: كل بند يقترحه الذكاء الاصطناعي يجب أن يكون اقتباسه موجوداً حرفياً في رسالته.
import { normalize } from '../rules/normalize';
import { CLAUSE_KEYS, type ChatMessage, type ClauseKey, type ClauseResult, type Rejected } from '../rules/types';

export function verifyQuotes(clauses: Record<ClauseKey, ClauseResult>, messages: ChatMessage[]): { clauses: Record<ClauseKey, ClauseResult>; rejected: Rejected[] } {
  const out = { ...clauses };
  const rejected: Rejected[] = [];
  for (const key of CLAUSE_KEYS) {
    const c = out[key];
    if (!c || c.status === 'missing') continue;
    // الأطراف: يُسمح بلا اقتباس فقط بحالة «غير واضح»
    if (key === 'parties' && !c.quote && c.status === 'unclear') continue;
    const msg = c.messageIdx != null ? messages.find((m) => m.index === c.messageIdx) : undefined;
    const q = normalize(c.quote ?? '');
    const ok = !!msg && q.length > 0 && normalize(msg.text).includes(q);
    if (!ok) {
      rejected.push({ key, quote: c.quote ?? '', messageIdx: c.messageIdx ?? null, claimedStatus: c.status, reason: !msg ? 'رقم الرسالة غير موجود' : 'لا مصدر حرفي' });
      out[key] = { status: 'missing', quote: null, messageIdx: null };
    }
  }
  return { clauses: out, rejected };
}

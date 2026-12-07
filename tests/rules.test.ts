import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import cases from './cases.json';
import { analyzeWithRules } from '@/lib/rules/analyze';
import { parseChat } from '@/lib/rules/whatsapp';
import { extractQuantities } from '@/lib/rules/numbers';

const toMsgs = (lines: string[]) => parseChat(lines.join('\n')).messages;

describe('حالات القواعد 1–13 (tests/cases.json)', () => {
  for (const c of cases as any[]) {
    it(`#${c.id}: ${c.input[c.input.length - 1]}`, () => {
      const msgs = toMsgs(c.input);
      const a = analyzeWithRules(msgs);
      const last = a.rows[a.rows.length - 1];
      const q = extractQuantities(last.text);
      const e = c.expect;
      if (e.label) expect(last.label).toBe(e.label);
      if (e.reasonIncludes) expect(last.reason).toContain(e.reasonIncludes);
      if (e.price) expect(q.filter((x) => x.kind === 'money' && !x.payment).map((x) => x.value)).toContain(e.price);
      if (e.days) expect(q.filter((x) => x.kind === 'days').map((x) => x.value)).toContain(e.days);
      if (e.payment) expect(q.filter((x) => x.payment).map((x) => x.value)).toContain(e.payment);
      if (e.noPrice) expect(a.extracted.prices).toEqual([]);
      for (const [k, s] of Object.entries(e.clauses ?? {})) expect((a.clauses as any)[k].status, k).toBe(s);
      if (e.sameClausesAsWithout) {
        const without = analyzeWithRules(toMsgs(c.input.slice(0, -1)));
        expect(a.clauses).toEqual(without.clauses);
      }
    });
  }
});

describe('مثال القسم 15 كاملاً', () => {
  it('التصنيفات والبنود المتوقعة', () => {
    const a = analyzeWithRules(toMsgs([
      'أبو فهد: الشغل كامل بثمانية آلاف شامل المواد',
      'العميل: تمام بس أبيك تخلص خلال عشرة أيام',
      'أبو فهد: خمسة عشر يوم أفضل، ويمكن أخلص قبل',
      'العميل: طيب نشوف',
    ]));
    expect(a.rows.map((r) => r.label)).toEqual(['offer', 'conditional_acceptance', 'counter_offer', 'ambiguous']);
    expect(a.rows[1].reason).toContain('10');
    expect(a.rows[2].reason).toContain('وعد محتمل');
    const s = Object.fromEntries(Object.entries(a.clauses).map(([k, v]) => [k, v.status]));
    expect(s).toEqual({ price: 'clear', materials: 'clear', parties: 'unclear', scope: 'unclear', duration: 'conflicting', spec: 'missing', payments: 'missing', warranty: 'missing', acceptance: 'missing', delay: 'missing', changes: 'missing', dispute: 'missing' });
    expect(a.extracted.prices).toEqual([8000]);
    expect(a.extracted.days).toEqual([10, 15]);
    expect(a.questions.length).toBe(10);
    // كل اقتباس جزء حرفي من رسالته
    for (const c of Object.values(a.clauses)) if (c.quote) expect(a.rows[c.messageIdx!].text).toContain(c.quote);
  });
});

describe('محلل تصدير واتساب', () => {
  const fx = (f: string) => fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8');
  it('#15 ملف تصدير iOS عربي', () => {
    const r = parseChat(fx('ios-ar.txt'));
    expect(r.format).toBe('ios');
    expect(r.messages.map((m) => m.sender)).toEqual(['أبو فهد', 'العميل', 'أبو فهد', 'العميل']);
    expect(r.messages[0].text).toBe('الشغل كامل بثمانية آلاف شامل المواد');
    expect(r.messages[3].text).toBe('طيب نشوف');
    expect(r.messages[0].sentAt).toBe('2026-12-07T21:41:05.000Z');
  });
  it('#16 ملف Android إنجليزي مع رسالة متعددة الأسطر', () => {
    const r = parseChat(fx('android-en.txt'));
    expect(r.format).toBe('android');
    expect(r.messages.length).toBe(3);
    expect(r.messages[1].sender).toBe('Client');
    expect(r.messages[1].text).toBe('تمام بس أبيك تخلص خلال عشرة أيام\nوالعزل يكون نوع ممتاز\nوأبي ضمان سنة');
    expect(r.messages[0].sentAt).toBe('2026-12-07T21:41:00.000Z');
    expect(r.messages[2].text).toBe('خمسة عشر يوم أفضل');
  });
  it('Android عربي ويتجاهل الوسائط', () => {
    const r = parseChat(fx('android-ar.txt'));
    expect(r.messages.map((m) => m.sender)).toEqual(['أبو فهد', 'العميل']);
    expect(r.messages[0].sentAt).toBe('2026-12-07T21:41:00.000Z');
  });
  it('يحافظ على الأرقام الهندية في النص الأصلي', () => {
    const r = parseChat('أبو فهد: ٨٠٠٠ ريال');
    expect(r.messages[0].text).toBe('٨٠٠٠ ريال');
  });
});

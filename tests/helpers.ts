import { parseChat } from '@/lib/rules/whatsapp';
import { analyzeWithRules } from '@/lib/rules/analyze';
import { createAgreement, approve } from '@/lib/service';
import { prisma } from '@/lib/db';
import type { Terms } from '@/lib/terms';

export const SAMPLE = ['أبو فهد: الشغل كامل بثمانية آلاف شامل المواد', 'العميل: تمام بس أبيك تخلص خلال عشرة أيام', 'أبو فهد: خمسة عشر يوم أفضل، ويمكن أخلص قبل', 'العميل: طيب نشوف'].join('\n');

export const V1: Terms = {
  title: 'ترميم دورة المياه', template: 'bath', providerName: 'أبو فهد', clientName: 'العميل', price: 8000, days: 10, materialsBy: 'provider',
  spec: 'عزل A', payments: '', warranty: '', acceptance: '', delay: '', changes: '', dispute: '', scope: 'ترميم دورة المياه',
};

export async function makeActiveAgreement(terms: Terms = V1) {
  const messages = parseChat(SAMPLE).messages;
  const analysis = analyzeWithRules(messages);
  const res = await createAgreement({ chatText: SAMPLE, messages, analysis, terms, creatorRole: 'client', isExample: true });
  const parties = await prisma.party.findMany({ where: { agreementId: res.id } });
  const client = parties.find((p) => p.role === 'client')!;
  const provider = parties.find((p) => p.role === 'provider')!;
  const v1 = await prisma.version.findFirstOrThrow({ where: { agreementId: res.id, number: 1 } });
  await approve(res.id, client.id, 1, v1.termsHash, 'test');
  await approve(res.id, provider.id, 1, v1.termsHash, 'test');
  return { id: res.id, client, provider };
}

export async function reqByKey(agreementId: string, key: string) {
  return prisma.requirement.findFirstOrThrow({ where: { key, stage: { agreementId } } });
}

export const memStore = async (key: string) => `mem/${key}`;

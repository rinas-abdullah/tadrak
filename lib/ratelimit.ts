import { prisma } from './db';
/** حد بسيط بنافذة ثابتة مخزّن في القاعدة (يعمل على عدة نسخ serverless) */
export async function rateLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const now = new Date();
  const row = await prisma.rateLimit.findUnique({ where: { key } });
  if (!row || row.resetAt < now) {
    await prisma.rateLimit.upsert({ where: { key }, create: { key, count: 1, resetAt: new Date(now.getTime() + windowSec * 1000) }, update: { count: 1, resetAt: new Date(now.getTime() + windowSec * 1000) } });
    return true;
  }
  if (row.count >= limit) return false;
  await prisma.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
  return true;
}

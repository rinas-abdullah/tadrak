// الهوية برابط دعوة: رمز عشوائي 32 بايت (base64url) يُحفظ في cookie httpOnly.
// ليس تحققاً رسمياً من الهوية.
import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { prisma } from './db';

export const COOKIE = 'tadrak_tokens';
export const newToken = () => randomBytes(32).toString('base64url');

export async function getTokens(): Promise<string[]> {
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return [];
  return c.split('.').filter((t) => /^[A-Za-z0-9_-]{43}$/.test(t)).slice(0, 50);
}

export async function addToken(token: string) {
  const list = await getTokens();
  const next = [token, ...list.filter((t) => t !== token)].slice(0, 50);
  (await cookies()).set(COOKIE, next.join('.'), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 180 });
}

/** الطرف الحالي في هذا الاتفاق (حسب الـ cookie) أو null */
export async function currentParty(agreementId: string) {
  const tokens = await getTokens();
  if (!tokens.length) return null;
  return prisma.party.findFirst({ where: { agreementId, inviteToken: { in: tokens } } });
}

export async function myAgreementIds(): Promise<string[]> {
  const tokens = await getTokens();
  if (!tokens.length) return [];
  const parties = await prisma.party.findMany({ where: { inviteToken: { in: tokens } }, select: { agreementId: true } });
  return [...new Set(parties.map((p) => p.agreementId))];
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle, fail } from '@/lib/api';
import { addToken } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { appendLog } from '@/lib/audit';

/** فتح رابط الدعوة: يحفظ الرمز في cookie httpOnly */
export function POST(req: Request) {
  return handle(async () => {
    const { token } = await body(req, z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }));
    const p = await prisma.party.findUnique({ where: { inviteToken: token } });
    if (!p) return fail(404, 'رابط الدعوة غير صالح');
    await addToken(token);
    if (!p.joinedAt) {
      await prisma.party.update({ where: { id: p.id }, data: { joinedAt: new Date() } });
      await appendLog(p.agreementId, p.id, 'party_joined', { role: p.role });
    }
    return NextResponse.json({ agreementId: p.agreementId, role: p.role });
  });
}

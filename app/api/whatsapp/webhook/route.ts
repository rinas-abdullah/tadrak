// هيكل جاهز لـ WhatsApp Cloud API. مُعطّل افتراضياً (WHATSAPP_ENABLED=false).
// يحلل فقط ما يصل إلى رقم تَدراك؛ لا قراءة لمحادثات شخصية.
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { postEvent } from '@/lib/service';
import { verifySignature } from '@/lib/whatsapp-sig';

const enabled = () => process.env.WHATSAPP_ENABLED === 'true';

/** التحقق من hub.verify_token عند تسجيل الـ webhook */
export function GET(req: Request) {
  if (!enabled()) return new NextResponse('disabled', { status: 404 });
  const u = new URL(req.url);
  if (u.searchParams.get('hub.mode') === 'subscribe' && u.searchParams.get('hub.verify_token') === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(u.searchParams.get('hub.challenge') ?? '', { status: 200 });
  }
  return new NextResponse('forbidden', { status: 403 });
}

type WaMessage = { from: string; type: string; text?: { body: string } };

export async function POST(req: Request) {
  if (!enabled()) return new NextResponse('disabled', { status: 404 });
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get('x-hub-signature-256'), process.env.WHATSAPP_APP_SECRET ?? '')) {
    return new NextResponse('bad signature', { status: 401 });
  }
  const payload = JSON.parse(raw) as { entry?: { changes?: { value?: { messages?: WaMessage[] } }[] }[] };
  const messages = payload.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.messages ?? []) ?? []) ?? [];
  for (const m of messages) {
    if (m.type !== 'text' || !m.text?.body) continue;
    // ربط الرقم بطرف: آخر اتفاق نشط لهذا الرقم
    const phone = m.from.replace(/\D/g, '');
    const party = await prisma.party.findFirst({ where: { phone: { endsWith: phone.slice(-9) }, agreement: { status: 'active' } }, orderBy: { joinedAt: 'desc' } });
    if (!party) continue;
    await postEvent(party.agreementId, party.id, m.text.body.slice(0, 2000), party.id);
  }
  // يجب الرد بـ 200 بسرعة. الرد على المرسل: نافذة الرد الحر 24 ساعة ثم قوالب معتمدة فقط (غير منفّذ هنا).
  return NextResponse.json({ ok: true });
}

import { handle, fail } from '@/lib/api';
import { prisma } from '@/lib/db';
import { getFile, verifyFileSig } from '@/lib/storage';

/** يقدّم ملف الدليل فقط برابط موقّع ومؤقت */
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const u = new URL(req.url);
    if (!verifyFileSig(id, u.searchParams.get('exp'), u.searchParams.get('sig'))) return fail(403, 'الرابط منتهي أو غير صالح');
    const ev = await prisma.evidence.findUnique({ where: { id } });
    if (!ev) return fail(404, 'غير موجود');
    const data = await getFile(ev.storageKey);
    return new Response(new Uint8Array(data), { headers: {
      'Content-Type': ev.mimeType, 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(ev.fileName)}`,
      'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    } });
  });
}

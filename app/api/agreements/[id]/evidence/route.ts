import { NextResponse } from 'next/server';
import { handle, requireParty, fail } from '@/lib/api';
import { uploadEvidence } from '@/lib/service';
import { putFile } from '@/lib/storage';

export const maxDuration = 30;
const MAX = 10 * 1024 * 1024;
const OK_TYPES = /^(image\/(jpeg|png|webp|heic|heif|gif)|application\/pdf)$/;

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const party = await requireParty(id);
    const len = Number(req.headers.get('content-length') || 0);
    if (len > MAX + 64 * 1024) return fail(413, 'الحد الأعلى لحجم الملف 10MB');
    const form = await req.formData();
    const file = form.get('file');
    const requirementId = String(form.get('requirementId') ?? '');
    const clientSha256 = String(form.get('clientSha256') ?? '');
    const takenAt = String(form.get('clientTakenAt') ?? '');
    const captureCode = String(form.get('captureCode') ?? '') || null;
    if (!(file instanceof File)) return fail(400, 'لم يُرفق ملف');
    if (file.size > MAX) return fail(413, 'الحد الأعلى لحجم الملف 10MB');
    if (!OK_TYPES.test(file.type)) return fail(415, 'نوع الملف غير مدعوم (صورة أو PDF)');
    if (!/^[0-9a-f]{64}$/i.test(clientSha256)) return fail(400, 'بصمة المتصفح مفقودة');
    const d = takenAt ? new Date(takenAt) : null;
    const ev = await uploadEvidence({
      agreementId: id, partyId: party.id, requirementId, clientSha256, captureCode,
      clientTakenAt: d && !isNaN(d.getTime()) ? d : null,
      file: { name: file.name || 'file', type: file.type, bytes: Buffer.from(await file.arrayBuffer()) },
      store: putFile,
    });
    return NextResponse.json({ id: ev.id, sha256: ev.sha256, serverAt: ev.serverAt, versionNumber: ev.versionNumber });
  });
}

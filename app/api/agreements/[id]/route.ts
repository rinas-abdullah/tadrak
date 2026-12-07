import { NextResponse } from 'next/server';
import { z } from 'zod';
import { body, handle, requireParty } from '@/lib/api';
import { prisma } from '@/lib/db';
import { deleteFile } from '@/lib/storage';
import { toView } from '@/lib/view';
import { getView, AppError } from '@/lib/service';

type Ctx = { params: Promise<{ id: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const party = await requireParty(id);
    return NextResponse.json(toView(await getView(id, party.id)));
  });
}

/** حذف الاتفاق وملفاته (تأكيد مزدوج: نص التأكيد يجب أن يطابق عنوان الاتفاق) */
export function DELETE(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    await requireParty(id);
    const { confirm } = await body(req, z.object({ confirm: z.string() }));
    const a = await prisma.agreement.findUnique({ where: { id }, include: { evidence: true } });
    if (!a) throw new AppError(404, 'غير موجود');
    if (confirm.trim() !== a.title.trim()) throw new AppError(400, 'اكتب اسم الاتفاق كما هو للتأكيد');
    for (const e of a.evidence) await deleteFile(e.storageKey);
    await prisma.agreement.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  });
}

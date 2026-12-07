import { NextResponse } from 'next/server';
import { ZodError, type ZodSchema } from 'zod';
import { currentParty } from './auth';
import { AppError } from './service';

export function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export function handle(fn: () => Promise<Response>): Promise<Response> {
  return fn().catch((e: unknown) => {
    if (e instanceof AppError) return fail(e.status, e.message);
    if (e instanceof ZodError) return fail(400, 'مدخلات غير صالحة: ' + e.issues.map((i) => i.path.join('.')).join('، '));
    console.error(e);
    return fail(500, 'حدث خطأ غير متوقع');
  });
}

export async function body<T>(req: Request, schema: ZodSchema<T>): Promise<T> {
  let raw: unknown;
  try { raw = await req.json(); } catch { throw new AppError(400, 'JSON غير صالح'); }
  return schema.parse(raw);
}

export async function requireParty(agreementId: string) {
  const p = await currentParty(agreementId);
  if (!p) throw new AppError(403, 'لست طرفاً في هذا الاتفاق. افتح رابط الدعوة الخاص بك');
  return p;
}

export const clientIp = (req: Request) => (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';

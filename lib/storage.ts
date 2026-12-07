// تخزين الملفات: Vercel Blob إن وُجد BLOB_READ_WRITE_TOKEN، وإلا القاعدة نفسها على Vercel، وإلا مجلد ./uploads محلياً
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from './db';

const DIR = path.join(process.cwd(), 'uploads');
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;
const useDb = () => !useBlob() && (!!process.env.VERCEL || !!process.env.NETLIFY || process.env.FILE_STORAGE === 'db');

export async function putFile(key: string, data: Buffer, contentType: string): Promise<string> {
  if (useBlob()) {
    const { put } = await import('@vercel/blob');
    const res = await put(key, data, { access: 'public', contentType, addRandomSuffix: true });
    return res.url; // لا يُعرض للمستخدم؛ الوصول دائماً عبر رابط موقّع مؤقت من خادمنا
  }
  if (useDb()) {
    await prisma.fileBlob.upsert({ where: { key }, create: { key, data: new Uint8Array(data) }, update: {} });
    return `db:${key}`;
  }
  const file = path.join(DIR, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
  return key;
}

export async function getFile(storageKey: string): Promise<Buffer> {
  if (storageKey.startsWith('db:')) {
    const row = await prisma.fileBlob.findUnique({ where: { key: storageKey.slice(3) } });
    if (!row) throw new Error('file not found');
    return Buffer.from(row.data);
  }
  if (/^https?:\/\//.test(storageKey)) {
    const r = await fetch(storageKey);
    if (!r.ok) throw new Error('file fetch failed');
    return Buffer.from(await r.arrayBuffer());
  }
  const file = path.join(DIR, storageKey);
  if (!file.startsWith(DIR + path.sep)) throw new Error('bad key');
  return fs.readFile(file);
}

export async function deleteFile(storageKey: string) {
  try {
    if (storageKey.startsWith('db:')) { await prisma.fileBlob.delete({ where: { key: storageKey.slice(3) } }); return; }
    if (/^https?:\/\//.test(storageKey)) { const { del } = await import('@vercel/blob'); await del(storageKey); return; }
    await fs.unlink(path.join(DIR, storageKey));
  } catch { /* already gone */ }
}

// إن لم يُضبط FILE_URL_SECRET يُشتق سر من رابط القاعدة (غير معروف علناً) حتى يعمل النشر دون إعداد إضافي
const secret = () => process.env.FILE_URL_SECRET || createHash('sha256').update('tadrak-file-url:' + (process.env.DATABASE_URL ?? process.env.NETLIFY_DATABASE_URL ?? 'dev')).digest('hex');
const sign = (id: string, exp: number) => createHmac('sha256', secret()).update(`${id}.${exp}`).digest('base64url');

/** رابط موقّع صالح لمدة محدودة (افتراضياً 10 دقائق) */
export function signedFileUrl(evidenceId: string, ttlSec = 600): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  return `/api/files/${evidenceId}?exp=${exp}&sig=${sign(evidenceId, exp)}`;
}

export function verifyFileSig(id: string, exp: string | null, sig: string | null): boolean {
  if (!exp || !sig) return false;
  const e = Number(exp);
  if (!Number.isFinite(e) || e < Date.now() / 1000) return false;
  const a = Buffer.from(sign(id, e));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

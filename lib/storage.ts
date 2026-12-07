// تخزين الملفات: Vercel Blob في الإنتاج إن وُجد BLOB_READ_WRITE_TOKEN، وإلا مجلد ./uploads
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHmac, timingSafeEqual } from 'node:crypto';

const DIR = path.join(process.cwd(), 'uploads');
const useBlob = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function putFile(key: string, data: Buffer, contentType: string): Promise<string> {
  if (useBlob()) {
    const { put } = await import('@vercel/blob');
    const res = await put(key, data, { access: 'public', contentType, addRandomSuffix: true });
    return res.url; // لا يُعرض للمستخدم؛ الوصول دائماً عبر رابط موقّع مؤقت من خادمنا
  }
  const file = path.join(DIR, key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, data);
  return key;
}

export async function getFile(storageKey: string): Promise<Buffer> {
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
    if (/^https?:\/\//.test(storageKey)) { const { del } = await import('@vercel/blob'); await del(storageKey); return; }
    await fs.unlink(path.join(DIR, storageKey));
  } catch { /* already gone */ }
}

const secret = () => process.env.FILE_URL_SECRET || 'dev-only-secret-change-me';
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

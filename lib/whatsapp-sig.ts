import { createHmac, timingSafeEqual } from 'node:crypto';
/** التحقق من X-Hub-Signature-256 لطلبات WhatsApp Cloud API */
export function verifySignature(raw: string, header: string | null, secret: string): boolean {
  if (!secret || !header?.startsWith('sha256=')) return false;
  const expected = Buffer.from('sha256=' + createHmac('sha256', secret).update(raw).digest('hex'));
  const got = Buffer.from(header);
  return expected.length === got.length && timingSafeEqual(expected, got);
}

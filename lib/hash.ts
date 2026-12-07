import { createHash } from 'node:crypto';

/** JSON بترتيب مفاتيح ثابت (للبصمات) */
export function canonicalJSON(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (v instanceof Date) return JSON.stringify(v.toISOString());
  if (Array.isArray(v)) return '[' + v.map(canonicalJSON).join(',') + ']';
  const o = v as Record<string, unknown>;
  return '{' + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + canonicalJSON(o[k])).join(',') + '}';
}

export const sha256 = (data: string | Uint8Array | Buffer) => createHash('sha256').update(data).digest('hex');
export const termsHash = (terms: unknown) => sha256(canonicalJSON(terms));

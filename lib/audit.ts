// سجل إلحاقي فقط ومسلسل بالبصمات.
// قاعدة صارمة: لا يوجد في الكود أي update أو delete على AuditLog. appendLog() هي الكاتب الوحيد.
import { canonicalJSON, sha256 } from './hash';
import { prisma, type Tx } from './db';

export const GENESIS = '0'.repeat(64);

export function logHash(prevHash: string, seq: number, at: Date, actor: string, action: string, payload: unknown): string {
  return sha256([prevHash, seq, at.toISOString(), actor, action, canonicalJSON(payload)].join('|'));
}

async function appendWith(tx: Tx, agreementId: string, actor: string, action: string, payload: unknown) {
  const clean = JSON.parse(JSON.stringify(payload ?? {}));
  const last = await tx.auditLog.findFirst({ where: { agreementId }, orderBy: { seq: 'desc' } });
  const seq = (last?.seq ?? 0) + 1;
  const prevHash = last?.hash ?? GENESIS;
  const at = new Date();
  const hash = logHash(prevHash, seq, at, actor, action, clean);
  return tx.auditLog.create({ data: { agreementId, seq, at, actor, action, payload: clean, prevHash, hash } });
}

/** يضيف سطراً إلى السجل داخل transaction (أو داخل transaction قائمة إن مُرّرت) */
export async function appendLog(agreementId: string, actor: string, action: string, payload: unknown, tx?: Tx) {
  if (tx) return appendWith(tx, agreementId, actor, action, payload);
  return prisma.$transaction((t) => appendWith(t, agreementId, actor, action, payload));
}

export type LogRow = { seq: number; at: Date; actor: string; action: string; payload: unknown; prevHash: string; hash: string };

/** يعيد حساب السلسلة ويعيد أول سطر مكسور إن وُجد */
export function verifyRows(rows: LogRow[]): { ok: true; count: number } | { ok: false; brokenAt: number; reason: string } {
  let prev = GENESIS;
  const sorted = [...rows].sort((a, b) => a.seq - b.seq);
  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    if (r.seq !== i + 1) return { ok: false, brokenAt: r.seq, reason: 'تسلسل مفقود' };
    if (r.prevHash !== prev) return { ok: false, brokenAt: r.seq, reason: 'البصمة السابقة لا تطابق' };
    const h = logHash(r.prevHash, r.seq, new Date(r.at), r.actor, r.action, r.payload);
    if (h !== r.hash) return { ok: false, brokenAt: r.seq, reason: 'محتوى السطر تغيّر بعد تسجيله' };
    prev = r.hash;
  }
  return { ok: true, count: sorted.length };
}

export async function verifyChain(agreementId: string) {
  const rows = await prisma.auditLog.findMany({ where: { agreementId }, orderBy: { seq: 'asc' } });
  return verifyRows(rows);
}

// ينشئ جداول Postgres عند أول تشغيل إن لم تكن موجودة (بدل الاعتماد على القاعدة وقت البناء)
import { prisma } from './db';
import { PG_SCHEMA_SQL } from './pg-schema.generated';

let done: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!PG_SCHEMA_SQL) return Promise.resolve();
  done ??= (async () => {
    const rows = await prisma.$queryRawUnsafe<{ t: string | null }[]>(`SELECT to_regclass('public."AuditLog"')::text AS t`);
    if (rows[0]?.t) return;
    const stmts = PG_SCHEMA_SQL.split(/;\s*\n/).map((s) => s.replace(/^\s*--.*$/gm, '').trim()).filter(Boolean);
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(724501)');
      const again = await tx.$queryRawUnsafe<{ t: string | null }[]>(`SELECT to_regclass('public."AuditLog"')::text AS t`);
      if (again[0]?.t) return;
      for (const s of stmts) await tx.$executeRawUnsafe(s);
    }, { timeout: 60_000 });
    console.log('[tadrak] database schema created');
  })().catch((e) => { done = null; throw e; });
  return done;
}

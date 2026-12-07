// أمر البناء للإنتاج (Netlify أو Vercel أو Render).
// لا يعتمد على جاهزية القاعدة وقت البناء: يولّد SQL المخطط، وتُنشأ الجداول عند أول تشغيل (instrumentation.ts).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
const url = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
const isPg = !!url && /^postgres(ql)?:\/\//.test(url);
if (!isPg) console.warn('\n⚠ No Postgres URL at build time. Building anyway; add a database (Netlify: Extensions → Neon) so the site can store data.\n');
const buildUrl = isPg ? url : 'postgresql://placeholder:placeholder@localhost:5432/placeholder';

run('node scripts/prisma-provider.mjs postgresql');
run('npx prisma generate --schema prisma/postgres/schema.prisma', { DATABASE_URL: buildUrl });
const sql = execSync('npx prisma migrate diff --from-empty --to-schema-datamodel prisma/postgres/schema.prisma --script', { encoding: 'utf8' });
fs.writeFileSync('lib/pg-schema.generated.ts', `// مولَّد وقت البناء\nexport const PG_SCHEMA_SQL: string = ${JSON.stringify(sql)};\n`);
console.log('wrote lib/pg-schema.generated.ts');
run('npx next build', { DATABASE_URL: buildUrl });

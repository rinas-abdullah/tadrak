// أمر البناء للإنتاج (Netlify أو Vercel أو Render): يحوّل المخطط إلى Postgres، ويهيئ الجداول، ثم يبني Next.js
import { execSync } from 'node:child_process';
const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } });
const url = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
if (!url || !/^postgres(ql)?:\/\//.test(url)) {
  console.error('\n✗ DATABASE_URL (Postgres) غير مضبوط. على Netlify: Extensions ← Neon (Netlify DB). على Vercel: Storage ← Neon ← Connect. على Render: يُضبط تلقائياً من render.yaml.\n');
  process.exit(1);
}
// رابط مباشر (غير مُجمَّع) لتهيئة الجداول إن توفر
const direct = process.env.DATABASE_URL_UNPOOLED || process.env.NETLIFY_DATABASE_URL_UNPOOLED || process.env.POSTGRES_URL_NON_POOLING || url;
run('node scripts/prisma-provider.mjs postgresql');
run('npx prisma generate --schema prisma/postgres/schema.prisma', { DATABASE_URL: url });
run('npx prisma db push --skip-generate --schema prisma/postgres/schema.prisma', { DATABASE_URL: direct });
run('npx next build', { DATABASE_URL: url });

// يولّد prisma/postgres/schema.prisma للإنتاج (Postgres) من نفس المخطط
import fs from 'node:fs';
const provider = process.argv[2] || 'postgresql';
const src = fs.readFileSync('prisma/schema.prisma', 'utf8').replace(/provider = "sqlite"/, `provider = "${provider}"`)
  // محركات Prisma لبيئة الدوال السحابية (Netlify/Vercel/Lambda)
  .replace(/provider = "prisma-client-js"/, 'provider = "prisma-client-js"\n  binaryTargets = ["native", "rhel-openssl-3.0.x"]');
fs.mkdirSync('prisma/postgres', { recursive: true });
fs.writeFileSync('prisma/postgres/schema.prisma', src);
console.log('wrote prisma/postgres/schema.prisma');

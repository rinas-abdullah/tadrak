// يولّد prisma/postgres/schema.prisma للإنتاج (Postgres) من نفس المخطط
import fs from 'node:fs';
const provider = process.argv[2] || 'postgresql';
const src = fs.readFileSync('prisma/schema.prisma', 'utf8').replace(/provider = "sqlite"/, `provider = "${provider}"`);
fs.mkdirSync('prisma/postgres', { recursive: true });
fs.writeFileSync('prisma/postgres/schema.prisma', src);
console.log('wrote prisma/postgres/schema.prisma');

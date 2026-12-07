import { PrismaClient } from '@prisma/client';

// على Netlify يُضبط الرابط باسم NETLIFY_DATABASE_URL
const dbUrl = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || process.env.POSTGRES_PRISMA_URL;
const g = globalThis as unknown as { prisma?: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient(dbUrl ? { datasourceUrl: dbUrl } : undefined);
if (process.env.NODE_ENV !== 'production') g.prisma = prisma;
export type Tx = Omit<PrismaClient, '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'>;

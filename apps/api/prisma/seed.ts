import { config } from 'dotenv';
import { resolve } from 'node:path';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient, RoleCode } from '../src/generated/prisma/client.js';

config({ path: resolve(import.meta.dirname, '../../../.env') });
config({ path: resolve(import.meta.dirname, '../.env'), override: true });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to run prisma seed.');
}

const adapter = new PrismaMariaDb(databaseUrl);
const prisma = new PrismaClient({ adapter });

const SYSTEM_ROLES: ReadonlyArray<{ code: RoleCode; label: string }> = [
  { code: RoleCode.traveler, label: 'Traveler' },
  { code: RoleCode.moderator, label: 'Moderator' },
  { code: RoleCode.admin, label: 'Administrator' },
];

async function main(): Promise<void> {
  for (const role of SYSTEM_ROLES) {
    await prisma.role.upsert({
      where: { code: role.code },
      update: { label: role.label },
      create: { code: role.code, label: role.label },
    });
  }

  console.info(`Seeded ${SYSTEM_ROLES.length} system roles (traveler, moderator, admin).`);
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

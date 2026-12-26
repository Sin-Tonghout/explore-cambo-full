import { config } from 'dotenv';
import { resolve } from 'node:path';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient, RoleCode } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/modules/auth/password.js';

config({ path: resolve(import.meta.dirname, '../../../.env') });
config({ path: resolve(import.meta.dirname, '../.env'), override: true });

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const displayName = process.env.ADMIN_DISPLAY_NAME?.trim() || 'Administrator';

  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  if (!email || !password || password.length < 12) {
    throw new Error(
      'Set ADMIN_EMAIL and ADMIN_PASSWORD (min 12 chars) in your shell environment to bootstrap an admin user.',
    );
  }

  const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });
  try {
    const adminRole = await prisma.role.upsert({
      where: { code: RoleCode.admin },
      update: { label: 'Administrator' },
      create: { code: RoleCode.admin, label: 'Administrator' },
    });

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.upsert({
      where: { email },
      update: { passwordHash, displayName, status: 'active' },
      create: { email, passwordHash, displayName, status: 'active' },
    });

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: adminRole.id } },
      update: {},
      create: { userId: user.id, roleId: adminRole.id },
    });

    console.info(`Admin user ready: ${user.email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Admin bootstrap failed:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

import { config } from 'dotenv';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';

config({ path: resolve(import.meta.dirname, '../../../.env') });
config({ path: resolve(import.meta.dirname, '../.env'), override: true });
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required.');

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });

// Text comes from the newer project, so Khmer is never pasted into the terminal
const contentFile = 'C:/Users/USER/Documents/explore-cambo/apps/web/components/home-content.ts';
const content = await import(pathToFileURL(contentFile).href);
const demoPlaces = content.demoPlaces ?? content.default.demoPlaces;

// Keyed by the demo area name: page address and official province code
const targets: Record<string, { slug: string; code: string }> = {
  'Siem Reap': { slug: 'angkor-temples', code: '17' },
  Kampot: { slug: 'kampot-riverside', code: '07' },
  'Preah Sihanouk': { slug: 'koh-rong', code: '18' },
  'Phnom Penh': { slug: 'royal-palace', code: '12' },
  Battambang: { slug: 'phnom-sampeau', code: '02' },
  Mondulkiri: { slug: 'bou-sra-waterfall', code: '11' },
};

for (const place of demoPlaces) {
  const target = targets[place.en.area];
  if (!target) continue;
  if (await prisma.place.findUnique({ where: { slug: target.slug } })) {
    console.log(`Skipped ${target.slug}: already exists`);
    continue;
  }
  const area = await prisma.administrativeArea.findFirst({
    where: { officialCode: target.code, areaType: { in: ['province', 'capital'] }, isActive: true },
  });
  if (!area) {
    console.log(`Skipped ${target.slug}: no area with code ${target.code}`);
    continue;
  }
  await prisma.place.create({
    data: {
      slug: target.slug,
      areaId: area.id,
      status: 'draft',
      translations: {
        create: (['en', 'km'] as const).map((locale) => ({
          locale,
          name: place[locale].name,
          shortDescription: place[locale].text,
        })),
      },
    },
  });
  console.log(`Added draft ${target.slug} in ${area.nameEn}`);
}
await prisma.$disconnect();
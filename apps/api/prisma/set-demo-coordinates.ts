import { config } from 'dotenv';
import { resolve } from 'node:path';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client.js';

config({ path: resolve(import.meta.dirname, '../../../.env') });
config({ path: resolve(import.meta.dirname, '../.env'), override: true });
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL is required.');

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(databaseUrl) });

// Unverified map positions. Kampot and Koh Rong mark the town and island only.
const positions = [
  ['angkor-temples', 13.4125, 103.8667], // en.wikipedia.org/wiki/Angkor_Wat
  ['royal-palace', 11.5636, 104.9311], // wikidata.org/wiki/Q420618
  ['phnom-sampeau', 13.02146, 103.09749], // mapcarta.com/N2197800308
  ['bou-sra-waterfall', 12.5665, 107.4189], // en.wikipedia.org/wiki/Bou_Sra_Waterfall
  ['kampot-riverside', 10.6, 104.167], // en.wikipedia.org/wiki/Kampot_Municipality
  ['koh-rong', 10.7, 103.2333], // wikidata.org/wiki/Q1639699
] as const;

for (const [slug, latitude, longitude] of positions) {
  const { count } = await prisma.place.updateMany({
    where: { slug, status: 'draft', latitude: null, longitude: null },
    data: { latitude, longitude },
  });
  console.log(`${slug}: ${count === 1 ? 'updated' : 'skipped'}`);
}
await prisma.$disconnect();
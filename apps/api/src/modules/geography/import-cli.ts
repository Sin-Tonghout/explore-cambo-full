import { config } from 'dotenv';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { geographyImportRequestSchema } from '@explore-cambo/validation';
import { createPrismaClient } from '../../shared/prisma.js';
import { GeographyImporter } from './geography.importer.js';

config({ path: resolve(import.meta.dirname, '../../../../../.env') });
config({ path: resolve(import.meta.dirname, '../../../.env'), override: true });

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const fileArg = args.find((arg) => !arg.startsWith('--'));

  if (!fileArg) {
    throw new Error(
      'Usage: tsx src/modules/geography/import-cli.ts <path-to-geography.json> [--dry-run]',
    );
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run geography import.');
  }

  const rawText = await readFile(resolve(process.cwd(), fileArg), 'utf8');
  const parsedJson: unknown = JSON.parse(rawText);
  const payload = geographyImportRequestSchema.parse({
    ...(parsedJson && typeof parsedJson === 'object' ? parsedJson : {}),
    dryRun,
  });

  const prisma = createPrismaClient(databaseUrl);
  try {
    const importer = new GeographyImporter(prisma);
    const summary = await importer.importDataset(payload, {});
    console.info(JSON.stringify(summary, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error('Geography import failed:', error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

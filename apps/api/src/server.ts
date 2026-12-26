import { config } from 'dotenv';
import { resolve } from 'node:path';
import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './shared/logger.js';
import { createPrismaClient } from './shared/prisma.js';

config({ path: resolve(import.meta.dirname, '../../../.env') });
config({ path: resolve(import.meta.dirname, '../../.env'), override: true });

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const prisma = env.DATABASE_URL ? createPrismaClient(env.DATABASE_URL) : undefined;

const app = createApp(env, {
  logger,
  prisma,
  csrfSecret: env.CSRF_SECRET,
  checkDatabase: prisma
    ? async () => {
        await prisma.$queryRaw`SELECT 1`;
        return true;
      }
    : undefined,
});

const server = app.listen(env.API_PORT, env.API_HOST, () => {
  logger.info('Explore Cambo API started', {
    url: `http://${env.API_HOST}:${env.API_PORT}`,
    environment: env.NODE_ENV,
  });
});

function shutdown(signal: string): void {
  logger.info('Shutdown signal received', { signal });
  server.close(async (error) => {
    if (prisma) {
      await prisma.$disconnect();
    }
    if (error) {
      logger.error('Error while shutting down server', {
        errorMessage: error.message,
      });
      process.exit(1);
    }
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

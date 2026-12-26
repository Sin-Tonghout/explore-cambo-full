import { createApp } from './app.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './shared/logger.js';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL);
const app = createApp(env, { logger });

const server = app.listen(env.API_PORT, env.API_HOST, () => {
  logger.info('Explore Cambo API started', {
    url: `http://${env.API_HOST}:${env.API_PORT}`,
    environment: env.NODE_ENV,
  });
});

function shutdown(signal: string): void {
  logger.info('Shutdown signal received', { signal });
  server.close((error) => {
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

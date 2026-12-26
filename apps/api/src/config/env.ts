import { z } from 'zod';

const logLevels = ['debug', 'info', 'warn', 'error'] as const;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_HOST: z.string().min(1).default('127.0.0.1'),
  API_PUBLIC_URL: z.string().min(1).default('http://localhost:4000'),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  LOG_LEVEL: z.enum(logLevels).default('info'),
  DATABASE_URL: z.string().min(1).optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  CSRF_SECRET: z.string().min(32).optional(),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function loadEnv(raw: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid API environment configuration: ${details}`);
  }

  const env = parsed.data;

  if (env.NODE_ENV === 'production') {
    const missing: string[] = [];
    if (!env.DATABASE_URL) missing.push('DATABASE_URL');
    if (!env.SESSION_SECRET) missing.push('SESSION_SECRET');
    if (!env.CSRF_SECRET) missing.push('CSRF_SECRET');
    if (!env.COOKIE_SECURE) {
      throw new Error(
        'Invalid API environment configuration: COOKIE_SECURE must be true in production',
      );
    }
    if (missing.length > 0) {
      throw new Error(
        `Invalid API environment configuration: missing required production variables (${missing.join(', ')})`,
      );
    }
  }

  return env;
}

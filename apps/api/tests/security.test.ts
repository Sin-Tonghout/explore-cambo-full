import { describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { createCsrfToken, verifyCsrfToken } from '../src/middleware/csrf.js';
import { requireRole } from '../src/middleware/auth.js';
import { hashPassword, verifyPassword } from '../src/modules/auth/password.js';
import { generateSessionToken, hashSessionToken } from '../src/modules/auth/session-token.js';
import { ApiError } from '../src/shared/api-error.js';

describe('password hashing (scrypt)', () => {
  it('hashes with unique random salt and verifies matching passwords only', async () => {
    const hash1 = await hashPassword('explore-cambodia-2026');
    const hash2 = await hashPassword('explore-cambodia-2026');

    expect(hash1).not.toBe(hash2);
    expect(hash1.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('explore-cambodia-2026', hash1)).toBe(true);
    expect(await verifyPassword('wrong-password', hash1)).toBe(false);
    expect(await verifyPassword('explore-cambodia-2026', 'malformed')).toBe(false);
  });
});

describe('session token hashing', () => {
  it('produces opaque random tokens and deterministic SHA-256 hashes', () => {
    const token = generateSessionToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(hashSessionToken(token)).not.toBe(token);
    expect(hashSessionToken(token)).toHaveLength(64);
  });
});

describe('CSRF HMAC tokens', () => {
  const secret = 'test-csrf-secret-that-is-at-least-32-characters';

  it('verifies tokens signed with the same secret and rejects tampered tokens', () => {
    const token = createCsrfToken(secret);
    expect(verifyCsrfToken(token, secret)).toBe(true);
    expect(verifyCsrfToken(token, 'other-secret-that-is-at-least-32-characters')).toBe(false);
    expect(verifyCsrfToken(`${token}tampered`, secret)).toBe(false);
    expect(verifyCsrfToken('invalid-format', secret)).toBe(false);
  });
});

describe('requireRole middleware', () => {
  it('denies unauthenticated requests with 401', () => {
    const next = vi.fn();
    requireRole('admin')({} as Request, {} as Response, next);
    const err = next.mock.calls[0]?.[0] as ApiError;
    expect(err.statusCode).toBe(401);
  });

  it('denies users lacking required role with 403 and allows matching roles', () => {
    const denyNext = vi.fn();
    requireRole('admin')(
      {
        auth: {
          userId: 'u1',
          sessionId: 's1',
          email: 'traveler@example.com',
          username: null,
          displayName: 'Traveler',
          roles: ['traveler'],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      } as Request,
      {} as Response,
      denyNext,
    );
    expect((denyNext.mock.calls[0]?.[0] as ApiError).statusCode).toBe(403);

    const allowNext = vi.fn();
    requireRole('moderator', 'admin')(
      {
        auth: {
          userId: 'u2',
          sessionId: 's2',
          email: 'mod@example.com',
          username: null,
          displayName: 'Moderator',
          roles: ['moderator'],
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      } as Request,
      {} as Response,
      allowNext,
    );
    expect(allowNext).toHaveBeenCalledWith();
  });
});

import crypto from 'node:crypto';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

let cachedDevSecret: string | null = null;

export const isValidUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID_REGEX.test(value.trim());

export const isValidEmail = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length <= 150 && EMAIL_REGEX.test(value.trim());

export const isNonEmptyString = (value: unknown, maxLen = 500): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLen;

export const parsePagination = (
  limitParam: unknown,
  offsetParam: unknown,
  defaultLimit = 50,
  maxLimit = 200
): { limit: number; offset: number } | null => {
  let limit = defaultLimit;
  let offset = 0;

  if (limitParam !== undefined && limitParam !== '') {
    const parsed = Number(limitParam);
    if (!Number.isInteger(parsed) || parsed < 1) return null;
    limit = Math.min(parsed, maxLimit);
  }

  if (offsetParam !== undefined && offsetParam !== '') {
    const parsed = Number(offsetParam);
    if (!Number.isInteger(parsed) || parsed < 0) return null;
    offset = parsed;
  }

  return { limit, offset };
};

export const getJwtSecret = (): string => {
  const envSecret = (process.env.JWT_SECRET || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (envSecret && envSecret !== 'your_jwt_secret_key_here' && envSecret !== 'local_dev_secret_change_me') {
    if (isProd && envSecret.length < 16) {
      throw new Error('JWT_SECRET must be at least 16 characters in production.');
    }
    return envSecret;
  }

  if (isProd) {
    throw new Error('JWT_SECRET environment variable is required in production.');
  }

  if (!cachedDevSecret) {
    cachedDevSecret = envSecret || `ambrosia_dev_secret_${crypto.randomBytes(16).toString('hex')}`;
    console.warn('[auth] Using ephemeral/development JWT secret. Set JWT_SECRET in production.');
  }
  return cachedDevSecret;
};

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { sendError } from '../utils/response.js';
import { getJwtSecret, isValidUuid } from '../utils/validation.js';
import { findUserById } from '../modules/auth/queries/auth.queries.js';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'customer';
  email_verified?: boolean;
  token_version?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

const resolveTokenUser = async (token: string): Promise<AuthUser | null> => {
  const secret = getJwtSecret();
  const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] }) as AuthUser & { tv?: number };
  if (!decoded?.id || !isValidUuid(decoded.id)) {
    return null;
  }
  const dbUser = await findUserById(decoded.id);
  if (!dbUser || dbUser.is_blocked) {
    return null;
  }
  const currentVersion = Number(dbUser.token_version ?? 1);
  const tokenVersion = Number(decoded.tv ?? 1);
  if (tokenVersion !== currentVersion) {
    return null;
  }
  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    email_verified: Boolean(dbUser.email_verified),
    token_version: currentVersion,
  };
};

export const authenticateToken = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return sendError(res, 'Authorization token required', 401);
  }

  try {
    const user = await resolveTokenUser(token);
    if (!user) {
      return sendError(res, 'Session has expired or been revoked. Please sign in again.', 401);
    }
    req.user = user;
    next();
  } catch {
    return sendError(res, 'Invalid or expired session token', 401);
  }
};

export const optionalAuthenticateToken = async (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (!token) {
    return next();
  }

  try {
    const user = await resolveTokenUser(token);
    if (user) {
      req.user = user;
    }
  } catch {
    // Ignore invalid/expired token for optional auth endpoints
  }
  return next();
};

export const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== 'admin') {
    return sendError(res, 'Access denied. Administrator privileges required.', 403);
  }
  next();
};

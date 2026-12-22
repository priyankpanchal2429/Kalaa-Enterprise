import type { Request, Response, NextFunction } from 'express';
import { isAccessTokenRevoked, verifyAccessToken, type AccessTokenPayload } from '../utils/tokens.js';
import { AppError } from '../utils/AppError.js';

declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  let token = '';

  if (header?.startsWith('Bearer ')) {
    token = header.slice(7).trim();
  } else if (typeof req.query.accessToken === 'string' && req.path === '/stream') {
    // Allow EventSource SSE connection to pass short-lived access token via query param
    token = req.query.accessToken.trim();
  }

  if (!token) {
    return next(AppError.unauthorized('Missing authentication token'));
  }

  try {
    const payload = verifyAccessToken(token);
    if (isAccessTokenRevoked(payload)) {
      return next(AppError.unauthorized('Session has been revoked', 'SESSION_REVOKED'));
    }
    req.user = payload;
    next();
  } catch {
    next(AppError.unauthorized('Invalid or expired session token', 'TOKEN_EXPIRED'));
  }
}

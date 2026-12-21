import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import type { Role } from '@kalaa/shared';
import { env } from '../config/env.js';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  name: string;
}

export interface RefreshTokenPayload {
  sub: string;
  role: Role;
  jti: string;
}

export const REFRESH_COOKIE_NAME = 'ke_refresh_token';

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    algorithm: 'HS256',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  return decoded as AccessTokenPayload;
}

export function signRefreshToken(sub: string, role: Role): { token: string; jti: string; expiresAt: Date } {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);
  const token = jwt.sign({ sub, role, jti } satisfies RefreshTokenPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: `${env.JWT_REFRESH_EXPIRES_DAYS}d`,
    algorithm: 'HS256',
  });
  return { token, jti, expiresAt };
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
  return decoded as RefreshTokenPayload;
}

function getRefreshCookieOptions(res: Response): CookieOptions {
  // Vercel rewrites proxy /api/* same-origin; prefer Lax on first-party requests so iOS Safari PWA retains cookies.
  const isVercelProxy = Boolean(res.req?.headers?.['x-vercel-id']);
  const sameSite: CookieOptions['sameSite'] = isVercelProxy ? 'lax' : env.COOKIE_SAME_SITE;
  const secure =
    env.COOKIE_SECURE || env.NODE_ENV === 'production' || sameSite === 'none';

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/v1/auth',
  };
}

export function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...getRefreshCookieOptions(res),
    expires: expiresAt,
  });
}

export function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions(res));
}

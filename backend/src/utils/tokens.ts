import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';
import { ROLES, type Role } from '@kalaa/shared';
import { env } from '../config/env.js';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  name: string;
  iat?: number;
}

const revokedBeforeMap = new Map<string, number>();

/** Immediately invalidates already-issued access tokens for a suspended/reset user on this instance. */
export function revokeAccessTokensForUser(userId: string): void {
  revokedBeforeMap.set(userId, Date.now());
}

export function isAccessTokenRevoked(payload: AccessTokenPayload): boolean {
  const cutoff = revokedBeforeMap.get(payload.sub);
  if (!cutoff) return false;
  const issuedAtMs = (payload.iat ?? 0) * 1000;
  // Compare at second granularity so tokens signed within the same second remain distinct
  return issuedAtMs < cutoff;
}

export interface RefreshTokenPayload {
  sub: string;
  role: Role;
  jti: string;
}

export const REFRESH_COOKIE_NAME = 'ke_refresh_token';
export const ADMIN_REFRESH_COOKIE_NAME = 'ke_admin_refresh';
export const CUSTOMER_REFRESH_COOKIE_NAME = 'ke_customer_refresh';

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

export function getCookieNameForRole(role: Role): string {
  return role === ROLES.SUPER_ADMIN ? ADMIN_REFRESH_COOKIE_NAME : CUSTOMER_REFRESH_COOKIE_NAME;
}

export function getPortalCookieName(req: Request): string {
  const portal = String(req.headers['x-app-portal'] ?? '').toLowerCase();
  if (portal === 'admin') return ADMIN_REFRESH_COOKIE_NAME;
  if (portal === 'customer') return CUSTOMER_REFRESH_COOKIE_NAME;
  return REFRESH_COOKIE_NAME;
}

/** Resolve the portal-isolated refresh token so Admin and Customer PWAs stay independent on Android/Chrome. */
export function getRefreshTokenFromRequest(req: Request): string | undefined {
  const portal = String(req.headers['x-app-portal'] ?? '').toLowerCase();
  const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;

  if (portal === 'admin') {
    if (cookies[ADMIN_REFRESH_COOKIE_NAME]) return cookies[ADMIN_REFRESH_COOKIE_NAME];
    const legacy = cookies[REFRESH_COOKIE_NAME];
    if (legacy) {
      try {
        if (verifyRefreshToken(legacy).role === ROLES.SUPER_ADMIN) return legacy;
      } catch {
        // Ignore invalid legacy cookie
      }
    }
    return undefined;
  }

  if (portal === 'customer') {
    if (cookies[CUSTOMER_REFRESH_COOKIE_NAME]) return cookies[CUSTOMER_REFRESH_COOKIE_NAME];
    const legacy = cookies[REFRESH_COOKIE_NAME];
    if (legacy) {
      try {
        if (verifyRefreshToken(legacy).role === ROLES.CUSTOMER) return legacy;
      } catch {
        // Ignore invalid legacy cookie
      }
    }
    return undefined;
  }

  return (
    cookies[ADMIN_REFRESH_COOKIE_NAME] ??
    cookies[CUSTOMER_REFRESH_COOKIE_NAME] ??
    cookies[REFRESH_COOKIE_NAME]
  );
}

export function setRefreshCookie(
  res: Response,
  token: string,
  expiresAt: Date,
  role?: Role,
): void {
  const opts = getRefreshCookieOptions(res);
  const name = role ? getCookieNameForRole(role) : REFRESH_COOKIE_NAME;
  res.cookie(name, token, { ...opts, expires: expiresAt });
  if (role) {
    res.clearCookie(REFRESH_COOKIE_NAME, opts);
  }
}

export function clearRefreshCookie(res: Response, role?: Role): void {
  const opts = getRefreshCookieOptions(res);
  if (role) {
    res.clearCookie(getCookieNameForRole(role), opts);
  } else {
    const portal = String(res.req?.headers?.['x-app-portal'] ?? '').toLowerCase();
    if (portal === 'admin') res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, opts);
    else if (portal === 'customer') res.clearCookie(CUSTOMER_REFRESH_COOKIE_NAME, opts);
    else {
      res.clearCookie(ADMIN_REFRESH_COOKIE_NAME, opts);
      res.clearCookie(CUSTOMER_REFRESH_COOKIE_NAME, opts);
    }
  }
  res.clearCookie(REFRESH_COOKIE_NAME, opts);
}

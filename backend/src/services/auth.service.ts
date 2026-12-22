import crypto from 'node:crypto';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { CUSTOMER_STATUS, ROLES, type Role } from '@kalaa/shared';
import { AdminModel, CustomerModel, type IRefreshTokenEntry } from '../database/index.js';
import { AppError } from '../utils/AppError.js';
import { decryptSecret, encryptSecret, hashPassword, sha256, verifyPassword } from '../utils/crypto.js';
import { parseDeviceLabel } from '../utils/device.js';
import { nextFormattedCode } from '../database/sequence.js';
import {
  revokeAccessTokensForUser,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';
import { sseHub } from '../realtime/sseHub.js';
import { AuditService } from './audit.service.js';
import { NotificationService } from './notification.service.js';
import { SettingsService } from './settings.service.js';

const MAX_REFRESH_TOKENS_PER_USER = 10;

export class AuthService {
  static async registerCustomer(input: {
    name: string;
    companyName: string;
    mobile: string;
    password: string;
  }) {
    const settings = await SettingsService.getGlobal();
    if (!settings.allowSelfRegistration) {
      throw AppError.forbidden('Self-registration is currently disabled. Contact Kalaa Enterprise.');
    }

    const existing = await CustomerModel.findOne({ mobile: input.mobile });
    if (existing) {
      throw AppError.conflict('A customer account with this mobile number already exists.');
    }

    const customerCode = await nextFormattedCode('CUST', false, 4);
    const passwordHash = await hashPassword(input.password);

    const customer = await CustomerModel.create({
      customerCode,
      name: input.name,
      companyName: input.companyName,
      mobile: input.mobile,
      passwordHash,
      status: CUSTOMER_STATUS.PENDING,
      isActive: true,
    });

    await AuditService.log({
      actorType: 'CUSTOMER',
      actorId: customer._id.toString(),
      action: 'CUSTOMER_REGISTERED',
      targetModel: 'Customer',
      targetId: customer._id.toString(),
      metadata: { customerCode, mobile: input.mobile, companyName: input.companyName },
    });

    await NotificationService.notifyAdmins({
      category: 'REGISTRATION',
      title: 'New Customer Registration',
      body: `${customer.name} (${customer.companyName}) registered and awaits approval.`,
      url: '/admin/customers',
      data: { customerId: customer._id.toString() },
      sseEvent: 'customer:registered',
      ssePayload: {
        id: customer._id.toString(),
        customerCode: customer.customerCode,
        name: customer.name,
        companyName: customer.companyName,
      },
    });

    return {
      id: customer._id.toString(),
      customerCode: customer.customerCode,
      name: customer.name,
      companyName: customer.companyName,
      status: customer.status,
    };
  }

  static async loginCustomer(
    input: { mobile: string; password: string },
    meta?: { userAgent?: string; ip?: string },
  ) {
    const customer = await CustomerModel.findOne({ mobile: input.mobile }).select(
      '+passwordHash +refreshTokens',
    );
    if (!customer) {
      throw AppError.unauthorized('Invalid mobile number or password');
    }

    const valid = await verifyPassword(customer.passwordHash, input.password);
    if (!valid) {
      throw AppError.unauthorized('Invalid mobile number or password');
    }

    if (customer.status === CUSTOMER_STATUS.PENDING) {
      throw AppError.forbidden(
        'Your account is awaiting admin approval. You will be notified once approved.',
        'ACCOUNT_PENDING',
      );
    }
    if (customer.status === CUSTOMER_STATUS.REJECTED) {
      throw AppError.forbidden('Your registration was rejected. Please contact Kalaa Enterprise.', 'ACCOUNT_REJECTED');
    }
    if (customer.status === CUSTOMER_STATUS.SUSPENDED || !customer.isActive) {
      throw AppError.forbidden('Your account is suspended. Please contact Kalaa Enterprise.', 'ACCOUNT_SUSPENDED');
    }

    const accessToken = signAccessToken({
      sub: customer._id.toString(),
      role: ROLES.CUSTOMER,
      name: customer.name,
    });
    const refresh = signRefreshToken(customer._id.toString(), ROLES.CUSTOMER);

    const now = new Date();
    const activeTokens: IRefreshTokenEntry[] = (customer.refreshTokens ?? [])
      .filter((t) => t.expiresAt > now)
      .slice(-(MAX_REFRESH_TOKENS_PER_USER - 1));
    activeTokens.push({
      sessionId: crypto.randomUUID(),
      jtiHash: sha256(refresh.jti),
      deviceLabel: parseDeviceLabel(meta?.userAgent),
      userAgent: meta?.userAgent,
      ip: meta?.ip,
      lastActiveAt: now,
      expiresAt: refresh.expiresAt,
      createdAt: now,
    });

    await CustomerModel.updateOne(
      { _id: customer._id },
      { $set: { refreshTokens: activeTokens, lastLoginAt: now } },
    );

    return {
      accessToken,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      user: {
        id: customer._id.toString(),
        role: ROLES.CUSTOMER,
        customerCode: customer.customerCode,
        name: customer.name,
        companyName: customer.companyName,
        mobile: customer.mobile,
      },
    };
  }

  static async loginAdmin(
    input: { username: string; password: string; totpCode?: string },
    meta?: { userAgent?: string; ip?: string },
  ) {
    const admin = await AdminModel.findOne({ username: input.username.toLowerCase() }).select(
      '+passwordHash +refreshTokens +twoFactorSecretEnc',
    );
    if (!admin || !admin.isActive) {
      throw AppError.unauthorized('Invalid username or password');
    }

    const valid = await verifyPassword(admin.passwordHash, input.password);
    if (!valid) {
      throw AppError.unauthorized('Invalid username or password');
    }

    if (admin.twoFactorEnabled && admin.twoFactorSecretEnc) {
      if (!input.totpCode) {
        throw AppError.unauthorized('Two-factor authentication code required', 'TOTP_REQUIRED');
      }
      const secret = decryptSecret(admin.twoFactorSecretEnc);
      const isValidTotp = authenticator.verify({ token: input.totpCode, secret });
      if (!isValidTotp) {
        throw AppError.unauthorized('Invalid authentication code', 'TOTP_INVALID');
      }
    }

    const accessToken = signAccessToken({
      sub: admin._id.toString(),
      role: ROLES.SUPER_ADMIN,
      name: admin.name,
    });
    const refresh = signRefreshToken(admin._id.toString(), ROLES.SUPER_ADMIN);

    const now = new Date();
    const activeTokens: IRefreshTokenEntry[] = (admin.refreshTokens ?? [])
      .filter((t) => t.expiresAt > now)
      .slice(-(MAX_REFRESH_TOKENS_PER_USER - 1));
    activeTokens.push({
      sessionId: crypto.randomUUID(),
      jtiHash: sha256(refresh.jti),
      deviceLabel: parseDeviceLabel(meta?.userAgent),
      userAgent: meta?.userAgent,
      ip: meta?.ip,
      lastActiveAt: now,
      expiresAt: refresh.expiresAt,
      createdAt: now,
    });

    await AdminModel.updateOne(
      { _id: admin._id },
      { $set: { refreshTokens: activeTokens, lastLoginAt: now } },
    );

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: admin._id.toString(),
      action: 'ADMIN_LOGIN',
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    });

    return {
      accessToken,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
      user: {
        id: admin._id.toString(),
        role: ROLES.SUPER_ADMIN,
        name: admin.name,
        username: admin.username,
        twoFactorEnabled: admin.twoFactorEnabled,
      },
    };
  }

  private static async rotateSessionForActor(opts: {
    actorType: 'ADMIN' | 'CUSTOMER';
    actorId: string;
    role: Role;
    tokens: IRefreshTokenEntry[];
    jtiHash: string;
    now: Date;
    meta?: { userAgent?: string; ip?: string };
    clearAllTokens: () => Promise<void>;
    updateSingleSession: (sessionId: string, entry: IRefreshTokenEntry) => Promise<void>;
    saveTokens: (remaining: IRefreshTokenEntry[]) => Promise<void>;
  }) {
    const {
      actorType,
      actorId,
      role,
      tokens,
      jtiHash,
      now,
      meta,
      clearAllTokens,
      updateSingleSession,
      saveTokens,
    } = opts;

    let matched = tokens.find((t) => t.jtiHash === jtiHash && t.expiresAt > now);
    if (!matched) {
      const reusedSession = tokens.find((t) => t.prevJtiHash === jtiHash && t.expiresAt > now);
      if (reusedSession) {
        const msSinceRotation = now.getTime() - new Date(reusedSession.lastActiveAt ?? 0).getTime();
        if (msSinceRotation > 30_000) {
          await clearAllTokens();
          revokeAccessTokensForUser(actorId);
          sseHub.closeUserConnections(actorId);
          await AuditService.log({
            actorType,
            actorId,
            action: 'SESSION_COMPROMISE_DETECTED',
            ip: meta?.ip,
            userAgent: meta?.userAgent,
          });
          throw AppError.unauthorized(
            'Suspicious session activity detected. Please sign in again.',
            'SESSION_REVOKED',
          );
        }
        // Concurrent reload or aborted previous refresh within 30s grace window: rotate seamlessly
        matched = reusedSession;
      }
    }

    if (!matched) throw AppError.unauthorized('Refresh token revoked or expired');

    const next = signRefreshToken(actorId, role);
    const updatedEntry: IRefreshTokenEntry = {
      sessionId: matched.sessionId || crypto.randomUUID(),
      jtiHash: sha256(next.jti),
      prevJtiHash: jtiHash,
      deviceLabel: parseDeviceLabel(meta?.userAgent ?? matched.userAgent),
      userAgent: meta?.userAgent ?? matched.userAgent,
      ip: meta?.ip ?? matched.ip,
      lastActiveAt: now,
      expiresAt: next.expiresAt,
      createdAt: matched.createdAt ?? now,
    };

    if (matched.sessionId) {
      // Atomic positional update prevents concurrent device/tab refreshes from overwriting each other
      await updateSingleSession(matched.sessionId, updatedEntry);
    } else {
      const remaining = tokens.filter((t) => t.jtiHash !== matched.jtiHash && t.expiresAt > now);
      remaining.push(updatedEntry);
      await saveTokens(remaining);
    }
    return next;
  }

  static async rotateRefreshToken(rawToken: string, meta?: { userAgent?: string; ip?: string }) {
    let payload;
    try {
      payload = verifyRefreshToken(rawToken);
    } catch {
      throw AppError.unauthorized('Session expired. Please sign in again.');
    }

    const jtiHash = sha256(payload.jti);
    const now = new Date();

    if (payload.role === ROLES.SUPER_ADMIN) {
      const admin = await AdminModel.findById(payload.sub).select('+refreshTokens');
      if (!admin || !admin.isActive) throw AppError.unauthorized('Invalid session');

      const next = await this.rotateSessionForActor({
        actorType: 'ADMIN',
        actorId: admin._id.toString(),
        role: ROLES.SUPER_ADMIN,
        tokens: admin.refreshTokens,
        jtiHash,
        now,
        meta,
        clearAllTokens: async () => {
          await AdminModel.updateOne({ _id: admin._id }, { $set: { refreshTokens: [] } });
        },
        updateSingleSession: async (sessionId, entry) => {
          await AdminModel.updateOne(
            { _id: admin._id, 'refreshTokens.sessionId': sessionId },
            { $set: { 'refreshTokens.$': entry } },
          );
        },
        saveTokens: async (remaining) => {
          await AdminModel.updateOne({ _id: admin._id }, { $set: { refreshTokens: remaining } });
        },
      });

      return {
        accessToken: signAccessToken({ sub: admin._id.toString(), role: ROLES.SUPER_ADMIN, name: admin.name }),
        refreshToken: next.token,
        refreshExpiresAt: next.expiresAt,
        user: {
          id: admin._id.toString(),
          role: ROLES.SUPER_ADMIN,
          name: admin.name,
          username: admin.username,
          twoFactorEnabled: admin.twoFactorEnabled,
        },
      };
    }

    const customer = await CustomerModel.findById(payload.sub).select('+refreshTokens');
    if (!customer || !customer.isActive || customer.status !== CUSTOMER_STATUS.APPROVED) {
      throw AppError.unauthorized('Account is no longer active');
    }

    const next = await this.rotateSessionForActor({
      actorType: 'CUSTOMER',
      actorId: customer._id.toString(),
      role: ROLES.CUSTOMER,
      tokens: customer.refreshTokens,
      jtiHash,
      now,
      meta,
      clearAllTokens: async () => {
        await CustomerModel.updateOne({ _id: customer._id }, { $set: { refreshTokens: [] } });
      },
      updateSingleSession: async (sessionId, entry) => {
        await CustomerModel.updateOne(
          { _id: customer._id, 'refreshTokens.sessionId': sessionId },
          { $set: { 'refreshTokens.$': entry } },
        );
      },
      saveTokens: async (remaining) => {
        await CustomerModel.updateOne({ _id: customer._id }, { $set: { refreshTokens: remaining } });
      },
    });

    return {
      accessToken: signAccessToken({ sub: customer._id.toString(), role: ROLES.CUSTOMER, name: customer.name }),
      refreshToken: next.token,
      refreshExpiresAt: next.expiresAt,
      user: {
        id: customer._id.toString(),
        role: ROLES.CUSTOMER,
        customerCode: customer.customerCode,
        name: customer.name,
        companyName: customer.companyName,
        mobile: customer.mobile,
      },
    };
  }

  static async listSessions(userId: string, role: Role, currentRawRefreshToken?: string) {
    let currentHash = '';
    if (currentRawRefreshToken) {
      try {
        currentHash = sha256(verifyRefreshToken(currentRawRefreshToken).jti);
      } catch {
        currentHash = '';
      }
    }
    const now = new Date();
    const doc =
      role === ROLES.SUPER_ADMIN
        ? await AdminModel.findById(userId).select('+refreshTokens').lean()
        : await CustomerModel.findById(userId).select('+refreshTokens').lean();

    if (!doc) throw AppError.notFound('Account not found');

    return (doc.refreshTokens ?? [])
      .filter((t) => t.expiresAt > now)
      .sort((a, b) => new Date(b.lastActiveAt ?? b.createdAt).getTime() - new Date(a.lastActiveAt ?? a.createdAt).getTime())
      .map((t) => ({
        sessionId: t.sessionId || t.jtiHash.slice(0, 16),
        deviceLabel: t.deviceLabel || parseDeviceLabel(t.userAgent),
        lastActiveAt: t.lastActiveAt ?? t.createdAt,
        createdAt: t.createdAt,
        expiresAt: t.expiresAt,
        isCurrent: Boolean(currentHash && t.jtiHash === currentHash),
      }));
  }

  static async revokeSession(userId: string, role: Role, sessionId: string) {
    if (role === ROLES.SUPER_ADMIN) {
      const admin = await AdminModel.findById(userId).select('+refreshTokens');
      if (!admin) throw AppError.notFound('Account not found');
      admin.refreshTokens = (admin.refreshTokens ?? []).filter(
        (t) => (t.sessionId || t.jtiHash.slice(0, 16)) !== sessionId,
      );
      await admin.save();
      return;
    }
    const customer = await CustomerModel.findById(userId).select('+refreshTokens');
    if (!customer) throw AppError.notFound('Account not found');
    customer.refreshTokens = (customer.refreshTokens ?? []).filter(
      (t) => (t.sessionId || t.jtiHash.slice(0, 16)) !== sessionId,
    );
    await customer.save();
  }

  static async logoutAll(userId: string, role: Role) {
    if (role === ROLES.SUPER_ADMIN) {
      await AdminModel.updateOne({ _id: userId }, { $set: { refreshTokens: [] } });
    } else {
      await CustomerModel.updateOne({ _id: userId }, { $set: { refreshTokens: [] } });
    }
    revokeAccessTokensForUser(userId);
    sseHub.closeUserConnections(userId);
  }

  static async logout(rawToken?: string): Promise<void> {
    if (!rawToken) return;
    try {
      const payload = verifyRefreshToken(rawToken);
      const jtiHash = sha256(payload.jti);
      if (payload.role === ROLES.SUPER_ADMIN) {
        await AdminModel.updateOne({ _id: payload.sub }, { $pull: { refreshTokens: { jtiHash } } });
      } else {
        await CustomerModel.updateOne({ _id: payload.sub }, { $pull: { refreshTokens: { jtiHash } } });
      }
    } catch {
      // Token already invalid/expired; nothing to revoke
    }
  }

  static async setupAdmin2FA(adminId: string) {
    const admin = await AdminModel.findById(adminId);
    if (!admin) throw AppError.notFound('Admin not found');
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(admin.username, 'Kalaa Enterprise', secret);
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl);
    await AdminModel.updateOne(
      { _id: admin._id },
      { $set: { twoFactorSecretEnc: encryptSecret(secret), twoFactorEnabled: false } },
    );
    return { qrDataUrl, manualKey: secret };
  }

  static async enableAdmin2FA(adminId: string, code: string) {
    const admin = await AdminModel.findById(adminId).select('+twoFactorSecretEnc');
    if (!admin || !admin.twoFactorSecretEnc) {
      throw AppError.badRequest('Initialize 2FA setup first');
    }
    const secret = decryptSecret(admin.twoFactorSecretEnc);
    if (!authenticator.verify({ token: code, secret })) {
      throw AppError.badRequest('Invalid 6-digit authenticator code');
    }
    await AdminModel.updateOne({ _id: admin._id }, { $set: { twoFactorEnabled: true } });
    await AuditService.log({ actorType: 'ADMIN', actorId: adminId, action: 'ADMIN_2FA_ENABLED' });
    return { twoFactorEnabled: true };
  }

  static async disableAdmin2FA(adminId: string, password: string) {
    const admin = await AdminModel.findById(adminId).select('+passwordHash');
    if (!admin) throw AppError.notFound('Admin not found');
    if (!(await verifyPassword(admin.passwordHash, password))) {
      throw AppError.unauthorized('Current password is incorrect');
    }
    await AdminModel.updateOne(
      { _id: admin._id },
      { $set: { twoFactorEnabled: false }, $unset: { twoFactorSecretEnc: '' } },
    );
    await AuditService.log({ actorType: 'ADMIN', actorId: adminId, action: 'ADMIN_2FA_DISABLED' });
    return { twoFactorEnabled: false };
  }
}

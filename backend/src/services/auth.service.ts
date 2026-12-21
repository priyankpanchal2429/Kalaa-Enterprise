import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { CUSTOMER_STATUS, ROLES } from '@kalaa/shared';
import { AdminModel, CustomerModel } from '../database/index.js';
import { AppError } from '../utils/AppError.js';
import { decryptSecret, encryptSecret, hashPassword, sha256, verifyPassword } from '../utils/crypto.js';
import { nextFormattedCode } from '../database/sequence.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/tokens.js';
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

    const activeTokens = (customer.refreshTokens ?? [])
      .filter((t) => t.expiresAt > new Date())
      .slice(-(MAX_REFRESH_TOKENS_PER_USER - 1));
    activeTokens.push({
      jtiHash: sha256(refresh.jti),
      userAgent: meta?.userAgent,
      expiresAt: refresh.expiresAt,
      createdAt: new Date(),
    });

    await CustomerModel.updateOne(
      { _id: customer._id },
      { $set: { refreshTokens: activeTokens, lastLoginAt: new Date() } },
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

    const activeTokens = (admin.refreshTokens ?? [])
      .filter((t) => t.expiresAt > new Date())
      .slice(-(MAX_REFRESH_TOKENS_PER_USER - 1));
    activeTokens.push({
      jtiHash: sha256(refresh.jti),
      userAgent: meta?.userAgent,
      expiresAt: refresh.expiresAt,
      createdAt: new Date(),
    });

    await AdminModel.updateOne(
      { _id: admin._id },
      { $set: { refreshTokens: activeTokens, lastLoginAt: new Date() } },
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

  static async rotateRefreshToken(rawToken: string, userAgent?: string) {
    let payload;
    try {
      payload = verifyRefreshToken(rawToken);
    } catch {
      throw AppError.unauthorized('Session expired. Please sign in again.');
    }

    const jtiHash = sha256(payload.jti);

    if (payload.role === ROLES.SUPER_ADMIN) {
      const admin = await AdminModel.findById(payload.sub).select('+refreshTokens');
      if (!admin || !admin.isActive) throw AppError.unauthorized('Invalid session');
      const idx = admin.refreshTokens.findIndex((t) => t.jtiHash === jtiHash && t.expiresAt > new Date());
      if (idx === -1) throw AppError.unauthorized('Refresh token revoked or expired');

      const next = signRefreshToken(admin._id.toString(), ROLES.SUPER_ADMIN);
      const remaining = admin.refreshTokens.filter((_, i) => i !== idx && _.expiresAt > new Date());
      remaining.push({
        jtiHash: sha256(next.jti),
        userAgent,
        expiresAt: next.expiresAt,
        createdAt: new Date(),
      });
      await AdminModel.updateOne({ _id: admin._id }, { $set: { refreshTokens: remaining } });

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
    const idx = customer.refreshTokens.findIndex((t) => t.jtiHash === jtiHash && t.expiresAt > new Date());
    if (idx === -1) throw AppError.unauthorized('Refresh token revoked or expired');

    const next = signRefreshToken(customer._id.toString(), ROLES.CUSTOMER);
    const remaining = customer.refreshTokens.filter((_, i) => i !== idx && _.expiresAt > new Date());
    remaining.push({
      jtiHash: sha256(next.jti),
      userAgent,
      expiresAt: next.expiresAt,
      createdAt: new Date(),
    });
    await CustomerModel.updateOne({ _id: customer._id }, { $set: { refreshTokens: remaining } });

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

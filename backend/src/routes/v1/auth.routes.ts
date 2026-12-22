import { Router } from 'express';
import {
  ROLES,
  adminLoginSchema,
  changePasswordSchema,
  customerLoginSchema,
  customerRegisterSchema,
} from '@kalaa/shared';
import { AdminModel, CustomerModel } from '../../database/index.js';
import { AuthService } from '../../services/auth.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { hashPassword, verifyPassword } from '../../utils/crypto.js';
import {
  clearRefreshCookie,
  getRefreshTokenFromRequest,
  revokeAccessTokensForUser,
  setRefreshCookie,
} from '../../utils/tokens.js';
import { sseHub } from '../../realtime/sseHub.js';
import { AppError } from '../../utils/AppError.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { authRateLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';

export const authRouter = Router();

authRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  next();
});

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(customerRegisterSchema),
  asyncHandler(async (req, res) => {
    const result = await AuthService.registerCustomer(req.body);
    res.status(201).json({
      success: true,
      message: 'Registration submitted. Your account will be active once approved by Kalaa Enterprise.',
      data: result,
    });
  }),
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(customerLoginSchema),
  asyncHandler(async (req, res) => {
    const result = await AuthService.loginCustomer(req.body, {
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt, ROLES.CUSTOMER);
    res.json({
      success: true,
      data: { accessToken: result.accessToken, user: result.user },
    });
  }),
);

authRouter.post(
  '/admin/login',
  authRateLimiter,
  validateBody(adminLoginSchema),
  asyncHandler(async (req, res) => {
    const result = await AuthService.loginAdmin(req.body, {
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });
    setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt, ROLES.SUPER_ADMIN);
    res.json({
      success: true,
      data: { accessToken: result.accessToken, user: result.user },
    });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawToken = getRefreshTokenFromRequest(req);
    if (!rawToken) {
      throw AppError.unauthorized('No refresh session found');
    }
    try {
      const result = await AuthService.rotateRefreshToken(rawToken, {
        userAgent: req.headers['user-agent'],
        ip: req.ip,
      });
      setRefreshCookie(res, result.refreshToken, result.refreshExpiresAt, result.user.role);
      res.json({
        success: true,
        data: { accessToken: result.accessToken, user: result.user },
      });
    } catch (err) {
      if (err instanceof AppError && err.statusCode === 401 && err.code !== 'REFRESH_RETRY') {
        clearRefreshCookie(res);
      }
      throw err;
    }
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawToken = getRefreshTokenFromRequest(req);
    await AuthService.logout(rawToken);
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Signed out' });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user!.role === ROLES.SUPER_ADMIN) {
      const admin = await AdminModel.findById(req.user!.sub).lean();
      if (!admin || !admin.isActive) throw AppError.unauthorized('Account not active');
      res.json({
        success: true,
        data: {
          id: admin._id.toString(),
          role: ROLES.SUPER_ADMIN,
          name: admin.name,
          username: admin.username,
          twoFactorEnabled: admin.twoFactorEnabled,
        },
      });
      return;
    }
    const customer = await CustomerModel.findById(req.user!.sub).lean();
    if (!customer || !customer.isActive) throw AppError.unauthorized('Account not active');
    res.json({
      success: true,
      data: {
        id: customer._id.toString(),
        role: ROLES.CUSTOMER,
        customerCode: customer.customerCode,
        name: customer.name,
        companyName: customer.companyName,
        mobile: customer.mobile,
        address: customer.address,
        gstNumber: customer.gstNumber,
        status: customer.status,
      },
    });
  }),
);

authRouter.post(
  '/change-password',
  requireAuth,
  validateBody(changePasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (req.user!.role === ROLES.SUPER_ADMIN) {
      const admin = await AdminModel.findById(req.user!.sub).select('+passwordHash');
      if (!admin || !(await verifyPassword(admin.passwordHash, currentPassword))) {
        throw AppError.unauthorized('Current password is incorrect');
      }
      admin.passwordHash = await hashPassword(newPassword);
      admin.refreshTokens = [];
      await admin.save();
    } else {
      const customer = await CustomerModel.findById(req.user!.sub).select('+passwordHash');
      if (!customer || !(await verifyPassword(customer.passwordHash, currentPassword))) {
        throw AppError.unauthorized('Current password is incorrect');
      }
      customer.passwordHash = await hashPassword(newPassword);
      customer.refreshTokens = [];
      await customer.save();
    }
    clearRefreshCookie(res, req.user!.role);
    revokeAccessTokensForUser(req.user!.sub);
    sseHub.closeUserConnections(req.user!.sub);
    res.json({ success: true, message: 'Password updated. Please sign in again on your devices.' });
  }),
);

authRouter.get(
  '/sessions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rawToken = getRefreshTokenFromRequest(req);
    const sessions = await AuthService.listSessions(req.user!.sub, req.user!.role, rawToken);
    res.json({ success: true, data: sessions });
  }),
);

authRouter.delete(
  '/sessions/:sessionId',
  requireAuth,
  asyncHandler(async (req, res) => {
    await AuthService.revokeSession(req.user!.sub, req.user!.role, String(req.params.sessionId));
    res.json({ success: true, message: 'Session terminated' });
  }),
);

authRouter.post(
  '/logout-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    await AuthService.logoutAll(req.user!.sub, req.user!.role);
    clearRefreshCookie(res, req.user!.role);
    res.json({ success: true, message: 'Signed out from all devices' });
  }),
);

authRouter.post(
  '/admin/2fa/setup',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const data = await AuthService.setupAdmin2FA(req.user!.sub);
    res.json({ success: true, data });
  }),
);

authRouter.post(
  '/admin/2fa/enable',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const code = String(req.body?.code ?? '').trim();
    const data = await AuthService.enableAdmin2FA(req.user!.sub, code);
    res.json({ success: true, data });
  }),
);

authRouter.post(
  '/admin/2fa/disable',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const password = String(req.body?.password ?? '');
    const data = await AuthService.disableAdmin2FA(req.user!.sub, password);
    res.json({ success: true, data });
  }),
);

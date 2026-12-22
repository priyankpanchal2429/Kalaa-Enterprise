import { Router } from 'express';
import QRCode from 'qrcode';
import { ORDER_STATUS, ROLES, updateSettingsSchema } from '@kalaa/shared';
import {
  ActivityLogModel,
  CustomerModel,
  OrderModel,
  PaymentModel,
  ProductModel,
} from '../../database/index.js';
import { SettingsService } from '../../services/settings.service.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import { hasValidImageMagicBytes, imageUpload } from '../../middleware/upload.js';
import { deleteCloudinaryImage, uploadImageBuffer } from '../../config/cloudinary.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { AuditService } from '../../services/audit.service.js';
import { DemoService } from '../../services/demo.service.js';
import { env } from '../../config/env.js';

export const settingsRouter = Router();

settingsRouter.get(
  '/public',
  asyncHandler(async (_req, res) => {
    const info = await SettingsService.getPublicInfo();
    res.json({ success: true, data: info });
  }),
);

settingsRouter.use(requireAuth, requireRole(ROLES.SUPER_ADMIN));

settingsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const settings = await SettingsService.getGlobal();
    res.json({ success: true, data: settings });
  }),
);

settingsRouter.patch(
  '/',
  validateBody(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const updated = await SettingsService.updateGlobal(req.body);
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'SETTINGS_UPDATED',
      targetModel: 'AppSettings',
      targetId: 'GLOBAL',
      metadata: { fields: Object.keys(req.body) },
    });
    res.json({ success: true, data: updated });
  }),
);

settingsRouter.post(
  '/logo',
  imageUpload.single('logo'),
  asyncHandler(async (req, res) => {
    const file = req.file;
    if (!file) throw AppError.badRequest('Select a logo image');
    if (!hasValidImageMagicBytes(file.buffer)) {
      throw AppError.badRequest('Uploaded file is not a valid image');
    }
    const prev = await SettingsService.getGlobal();
    const prevPublicId = prev.logoPublicId;

    const result = await uploadImageBuffer(file.buffer, 'branding');
    const updated = await SettingsService.updateGlobal({
      logoUrl: result.url,
      logoPublicId: result.publicId,
    });
    if (prevPublicId && prevPublicId !== result.publicId) {
      await deleteCloudinaryImage(prevPublicId).catch(() => undefined);
    }
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'SETTINGS_LOGO_UPDATED',
      targetModel: 'AppSettings',
      targetId: 'GLOBAL',
    });
    res.json({ success: true, data: { logoUrl: updated.logoUrl } });
  }),
);

settingsRouter.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const [
      totalCustomers,
      pendingApprovals,
      totalProducts,
      totalOrders,
      newOrders,
      processingOrders,
      deliveredOrders,
      recentOrders,
      salesAgg,
      paymentsAgg,
      outstandingAgg,
    ] = await Promise.all([
      CustomerModel.countDocuments({ status: 'APPROVED' }),
      CustomerModel.countDocuments({ status: 'PENDING' }),
      ProductModel.countDocuments({ isActive: true }),
      OrderModel.countDocuments({}),
      OrderModel.countDocuments({ status: ORDER_STATUS.NEW_ORDER }),
      OrderModel.countDocuments({
        status: {
          $in: [
            ORDER_STATUS.CONFIRMED,
            ORDER_STATUS.PROCESSING,
            ORDER_STATUS.READY_FOR_DISPATCH,
            ORDER_STATUS.DISPATCHED,
            ORDER_STATUS.PARTIALLY_DELIVERED,
          ],
        },
      }),
      OrderModel.countDocuments({ status: ORDER_STATUS.DELIVERED }),
      OrderModel.find({}).sort({ createdAt: -1 }).limit(10).lean(),
      OrderModel.aggregate([
        { $match: { status: { $ne: ORDER_STATUS.CANCELLED } } },
        { $group: { _id: null, total: { $sum: '$totalPaise' } } },
      ]),
      PaymentModel.aggregate([
        {
          $group: {
            _id: '$type',
            total: { $sum: '$amountPaise' },
          },
        },
      ]),
      CustomerModel.aggregate([
        { $match: { cachedOutstandingPaise: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$cachedOutstandingPaise' } } },
      ]),
    ]);

    const paidRow = paymentsAgg.find((p: { _id: string }) => p._id === 'PAYMENT');
    const revRow = paymentsAgg.find((p: { _id: string }) => p._id === 'REVERSAL');
    const totalPaymentsReceivedPaise = Math.max(0, (paidRow?.total ?? 0) - (revRow?.total ?? 0));

    res.json({
      success: true,
      data: {
        totalCustomers,
        pendingApprovals,
        totalProducts,
        totalOrders,
        newOrders,
        processingOrders,
        deliveredOrders,
        totalSalesPaise: salesAgg[0]?.total ?? 0,
        totalPaymentsReceivedPaise,
        totalOutstandingPaise: outstandingAgg[0]?.total ?? 0,
        recentOrders,
      },
    });
  }),
);

settingsRouter.get(
  '/customer-qr',
  asyncHandler(async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const targetUrl =
      rawUrl && /^https?:\/\//i.test(rawUrl)
        ? rawUrl
        : `${env.CLIENT_ORIGIN.split(',')[0]?.trim().replace(/\/$/, '') || 'https://kalaaenterprise.vercel.app'}/customer/login`;
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 360,
      margin: 2,
      color: { dark: '#0f1115', light: '#ffffff' },
    });
    res.json({ success: true, data: { dataUrl, targetUrl } });
  }),
);

settingsRouter.get(
  '/audit-logs',
  asyncHandler(async (_req, res) => {
    const logs = await ActivityLogModel.find({}).sort({ createdAt: -1 }).limit(150).lean();
    res.json({ success: true, data: logs });
  }),
);

settingsRouter.get(
  '/demo-status',
  asyncHandler(async (_req, res) => {
    const status = await DemoService.getStatus();
    res.json({ success: true, data: status });
  }),
);

settingsRouter.post(
  '/demo-seed',
  asyncHandler(async (req, res) => {
    const status = await DemoService.seedDemoData(req.user!.sub);
    res.status(201).json({ success: true, data: status });
  }),
);

settingsRouter.delete(
  '/demo-seed',
  asyncHandler(async (_req, res) => {
    await DemoService.clearDemoData();
    const status = await DemoService.getStatus();
    res.json({ success: true, data: status });
  }),
);

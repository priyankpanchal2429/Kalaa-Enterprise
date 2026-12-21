import { Router } from 'express';
import {
  CUSTOMER_STATUS,
  ROLES,
  adminCreateCustomerSchema,
  adminResetCustomerPasswordSchema,
  adminUpdateCustomerSchema,
} from '@kalaa/shared';
import {
  CustomerLedgerModel,
  CustomerModel,
  InvoiceModel,
  OrderModel,
  PaymentModel,
} from '../../database/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { hashPassword } from '../../utils/crypto.js';
import { nextFormattedCode } from '../../database/sequence.js';
import { AuditService } from '../../services/audit.service.js';
import { AuthService } from '../../services/auth.service.js';
import { NotificationService } from '../../services/notification.service.js';

export const customersRouter = Router();

customersRouter.use(requireAuth, requireRole(ROLES.SUPER_ADMIN));

customersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter: Record<string, unknown> = {};
    if (typeof req.query.status === 'string' && req.query.status) {
      filter.status = req.query.status;
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const q = req.query.q.trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { companyName: { $regex: q, $options: 'i' } },
        { mobile: { $regex: q, $options: 'i' } },
        { customerCode: { $regex: q, $options: 'i' } },
      ];
    }
    const customers = await CustomerModel.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ success: true, data: customers });
  }),
);

customersRouter.post(
  '/',
  validateBody(adminCreateCustomerSchema),
  asyncHandler(async (req, res) => {
    const existing = await CustomerModel.findOne({ mobile: req.body.mobile });
    if (existing) throw AppError.conflict('Customer with this mobile number already exists');

    const customerCode = await nextFormattedCode('CUST', false, 4);
    const passwordHash = await hashPassword(req.body.password);
    const status = req.body.autoApprove ? CUSTOMER_STATUS.APPROVED : CUSTOMER_STATUS.PENDING;

    const customer = await CustomerModel.create({
      customerCode,
      name: req.body.name,
      companyName: req.body.companyName,
      mobile: req.body.mobile,
      address: req.body.address ?? '',
      gstNumber: req.body.gstNumber ?? '',
      passwordHash,
      status,
      isActive: true,
      ...(status === CUSTOMER_STATUS.APPROVED
        ? { approvedBy: req.user!.sub, approvedAt: new Date() }
        : {}),
    });

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'CUSTOMER_CREATED_BY_ADMIN',
      targetModel: 'Customer',
      targetId: customer._id.toString(),
    });

    res.status(201).json({ success: true, data: customer });
  }),
);

customersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const customer = await CustomerModel.findById(req.params.id).lean();
    if (!customer) throw AppError.notFound('Customer not found');

    const [orders, invoices, payments, ledger] = await Promise.all([
      OrderModel.find({ customerId: customer._id }).sort({ createdAt: -1 }).limit(50).lean(),
      InvoiceModel.find({ customerId: customer._id }).sort({ issuedAt: -1 }).limit(50).lean(),
      PaymentModel.find({ customerId: customer._id }).sort({ paymentDate: -1 }).limit(50).lean(),
      CustomerLedgerModel.find({ customerId: customer._id })
        .sort({ entryDate: -1, createdAt: -1 })
        .limit(100)
        .lean(),
    ]);

    res.json({ success: true, data: { customer, orders, invoices, payments, ledger } });
  }),
);

customersRouter.patch(
  '/:id',
  validateBody(adminUpdateCustomerSchema),
  asyncHandler(async (req, res) => {
    const prev = await CustomerModel.findById(req.params.id);
    if (!prev) throw AppError.notFound('Customer not found');

    const patch: Record<string, unknown> = { ...req.body };
    const becomingApproved =
      patch.status === CUSTOMER_STATUS.APPROVED && prev.status !== CUSTOMER_STATUS.APPROVED;
    if (becomingApproved) {
      patch.approvedBy = req.user!.sub;
      patch.approvedAt = new Date();
    }

    const updated = await CustomerModel.findByIdAndUpdate(
      req.params.id,
      { $set: patch },
      { new: true, runValidators: true },
    );

    if (becomingApproved) {
      await NotificationService.notifyCustomer({
        customerId: prev._id,
        category: 'REGISTRATION',
        title: 'Account Approved!',
        body: 'Welcome to Kalaa Enterprise. Your account is now approved and ready for ordering.',
        url: '/customer',
      });
    }

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'CUSTOMER_UPDATED',
      targetModel: 'Customer',
      targetId: prev._id.toString(),
      metadata: { fields: Object.keys(req.body) },
    });

    res.json({ success: true, data: updated });
  }),
);

customersRouter.post(
  '/:id/reset-password',
  validateBody(adminResetCustomerPasswordSchema),
  asyncHandler(async (req, res) => {
    const customer = await CustomerModel.findById(req.params.id);
    if (!customer) throw AppError.notFound('Customer not found');

    customer.passwordHash = await hashPassword(req.body.newPassword);
    customer.refreshTokens = []; // Force re-login on all devices
    await customer.save();

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'CUSTOMER_PASSWORD_RESET',
      targetModel: 'Customer',
      targetId: customer._id.toString(),
    });

    res.json({ success: true, message: 'Customer password reset successfully' });
  }),
);

customersRouter.get(
  '/:id/sessions',
  asyncHandler(async (req, res) => {
    const sessions = await AuthService.listSessions(String(req.params.id), ROLES.CUSTOMER);
    res.json({ success: true, data: sessions });
  }),
);

customersRouter.delete(
  '/:id/sessions/:sessionId',
  asyncHandler(async (req, res) => {
    await AuthService.revokeSession(String(req.params.id), ROLES.CUSTOMER, String(req.params.sessionId));
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'CUSTOMER_SESSION_REVOKED',
      targetModel: 'Customer',
      targetId: String(req.params.id),
      metadata: { sessionId: String(req.params.sessionId) },
    });
    res.json({ success: true, message: 'Customer session terminated' });
  }),
);

customersRouter.post(
  '/:id/logout-all',
  asyncHandler(async (req, res) => {
    await AuthService.logoutAll(String(req.params.id), ROLES.CUSTOMER);
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'CUSTOMER_LOGGED_OUT_ALL',
      targetModel: 'Customer',
      targetId: String(req.params.id),
    });
    res.json({ success: true, message: 'Customer signed out from all devices' });
  }),
);

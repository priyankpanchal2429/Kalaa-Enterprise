import mongoose, { Types, type ClientSession } from 'mongoose';
import {
  DEFAULT_REMINDER_TEMPLATES,
  INVOICE_STATUS,
  LEDGER_ENTRY_TYPE,
  PAYMENT_STATUS,
  PAYMENT_TYPE,
  calcGstPaise,
  formatINR,
  type LedgerEntryType,
  type PaymentMethod,
  type ReminderTemplateKey,
} from '@kalaa/shared';
import {
  CustomerLedgerModel,
  CustomerModel,
  InvoiceModel,
  NotificationModel,
  OrderItemModel,
  OrderModel,
  PaymentModel,
  type IInvoice,
  type IPayment,
} from '../database/index.js';
import { AppError } from '../utils/AppError.js';
import { parseIstDateBoundary, parseObjectId } from '../utils/validation.js';
import { nextFormattedCode } from '../database/sequence.js';
import { AuditService } from './audit.service.js';
import { NotificationService } from './notification.service.js';
import { SettingsService } from './settings.service.js';
import { sseHub } from '../realtime/sseHub.js';

export class LedgerService {
  /**
   * Append an immutable entry to CustomerLedger and refresh cached customer balance atomically.
   * MUST be called inside a MongoDB transaction session.
   */
  static async appendEntry(
    params: {
      customerId: Types.ObjectId;
      entryType: LedgerEntryType;
      refModel: 'Invoice' | 'Payment' | 'ManualAdjustment';
      refId?: Types.ObjectId;
      refNumber: string;
      debitPaise: number;
      creditPaise: number;
      description: string;
      entryDate: Date;
      recordedBy: Types.ObjectId;
      isPaymentDate?: boolean;
    },
    session: ClientSession,
  ) {
    const customer = await CustomerModel.findById(params.customerId).session(session);
    if (!customer) throw AppError.notFound('Customer not found');

    const isBilledAdjustment =
      params.entryType === LEDGER_ENTRY_TYPE.INVOICE_DEBIT ||
      params.entryType === LEDGER_ENTRY_TYPE.ADJUSTMENT_DEBIT;
    const newBilled =
      customer.cachedTotalBilledPaise +
      (isBilledAdjustment ? params.debitPaise : 0) -
      (params.entryType === LEDGER_ENTRY_TYPE.ADJUSTMENT_CREDIT ? params.creditPaise : 0);

    const newPaid =
      customer.cachedTotalPaidPaise +
      (params.entryType === LEDGER_ENTRY_TYPE.PAYMENT_CREDIT ? params.creditPaise : 0) -
      (params.entryType === LEDGER_ENTRY_TYPE.REVERSAL_DEBIT ? params.debitPaise : 0);

    const newBalance = customer.cachedOutstandingPaise + params.debitPaise - params.creditPaise;

    // Detect if this entry is backdated behind an existing row so running balances stay chronological
    const latestEntry = await CustomerLedgerModel.findOne({ customerId: params.customerId })
      .sort({ entryDate: -1, createdAt: -1 })
      .select('entryDate')
      .session(session)
      .lean();

    const [entry] = await CustomerLedgerModel.create(
      [
        {
          customerId: params.customerId,
          entryType: params.entryType,
          refModel: params.refModel,
          refId: params.refId,
          refNumber: params.refNumber,
          debitPaise: params.debitPaise,
          creditPaise: params.creditPaise,
          runningBalancePaise: newBalance,
          description: params.description,
          entryDate: params.entryDate,
          recordedBy: params.recordedBy,
        },
      ],
      { session },
    );

    if (latestEntry && params.entryDate.getTime() < new Date(latestEntry.entryDate).getTime()) {
      const chronological = await CustomerLedgerModel.find({ customerId: params.customerId })
        .sort({ entryDate: 1, createdAt: 1 })
        .session(session);
      let running = 0;
      const bulkOps: Array<{
        updateOne: { filter: { _id: Types.ObjectId }; update: { $set: { runningBalancePaise: number } } };
      }> = [];
      for (const row of chronological) {
        running += row.debitPaise - row.creditPaise;
        if (row.runningBalancePaise !== running) {
          bulkOps.push({
            updateOne: {
              filter: { _id: row._id },
              update: { $set: { runningBalancePaise: running } },
            },
          });
          if (entry && row._id.equals(entry._id)) {
            entry.runningBalancePaise = running;
          }
        }
      }
      if (bulkOps.length > 0) {
        await CustomerLedgerModel.bulkWrite(bulkOps, { session });
      }
    }

    const update: Record<string, unknown> = {
      cachedTotalBilledPaise: newBilled,
      cachedTotalPaidPaise: Math.max(0, newPaid),
      cachedOutstandingPaise: newBalance,
    };
    if (params.isPaymentDate) update.lastPaymentAt = params.entryDate;

    await CustomerModel.updateOne({ _id: params.customerId }, { $set: update }, { session });

    return entry;
  }

  /** Recompute customer totals via Mongo aggregation and compare against cached values for audit verification. */
  static async reconcileCustomerBalance(customerId: string) {
    const custObjId = parseObjectId(customerId, 'customer ID');
    const [customer, agg] = await Promise.all([
      CustomerModel.findById(custObjId)
        .select('cachedTotalBilledPaise cachedTotalPaidPaise cachedOutstandingPaise')
        .lean(),
      CustomerLedgerModel.aggregate<{
        totalDebit: number;
        totalCredit: number;
        totalPayments: number;
        totalReversals: number;
        entryCount: number;
      }>([
        { $match: { customerId: custObjId } },
        {
          $group: {
            _id: null,
            totalDebit: { $sum: '$debitPaise' },
            totalCredit: { $sum: '$creditPaise' },
            totalPayments: {
              $sum: {
                $cond: [{ $eq: ['$entryType', LEDGER_ENTRY_TYPE.PAYMENT_CREDIT] }, '$creditPaise', 0],
              },
            },
            totalReversals: {
              $sum: {
                $cond: [{ $eq: ['$entryType', LEDGER_ENTRY_TYPE.REVERSAL_DEBIT] }, '$debitPaise', 0],
              },
            },
            entryCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    if (!customer) throw AppError.notFound('Customer not found');

    const row = agg[0] ?? {
      totalDebit: 0,
      totalCredit: 0,
      totalPayments: 0,
      totalReversals: 0,
      entryCount: 0,
    };
    const computedOutstandingPaise = row.totalDebit - row.totalCredit;
    const netPaymentsPaise = Math.max(0, row.totalPayments - row.totalReversals);

    return {
      totalDebitPaise: row.totalDebit,
      totalCreditPaise: row.totalCredit,
      computedOutstandingPaise,
      netPaymentsPaise,
      entryCount: row.entryCount,
      cachedTotalBilledPaise: customer.cachedTotalBilledPaise,
      cachedTotalPaidPaise: customer.cachedTotalPaidPaise,
      cachedOutstandingPaise: customer.cachedOutstandingPaise,
      matchesCache: customer.cachedOutstandingPaise === computedOutstandingPaise,
    };
  }

  /** Fetch customer ledger statement + summary, optionally filtered by inclusive IST YYYY-MM-DD dates. */
  static async getStatement(
    customerId: string,
    opts: { fromDate?: string; toDate?: string } = {},
  ) {
    const custObjId = parseObjectId(customerId, 'customer ID');
    const startBoundary = parseIstDateBoundary(opts.fromDate, false);
    const endBoundary = parseIstDateBoundary(opts.toDate, true);
    if (startBoundary && endBoundary && startBoundary.getTime() > endBoundary.getTime()) {
      throw AppError.badRequest('From date cannot be later than To date');
    }

    const customer = await CustomerModel.findById(custObjId)
      .select(
        'customerCode name companyName mobile address gstNumber cachedTotalBilledPaise cachedTotalPaidPaise cachedOutstandingPaise lastPaymentAt',
      )
      .lean();
    if (!customer) throw AppError.notFound('Customer not found');

    const query: Record<string, unknown> = { customerId: customer._id };
    if (startBoundary || endBoundary) {
      const range: Record<string, Date> = {};
      if (startBoundary) range.$gte = startBoundary;
      if (endBoundary) range.$lte = endBoundary;
      query.entryDate = range;
    }

    const [entries, settings] = await Promise.all([
      CustomerLedgerModel.find(query).sort({ entryDate: 1, createdAt: 1 }).limit(500).lean(),
      SettingsService.getGlobal(),
    ]);

    const periodDebitPaise = entries.reduce((sum, e) => sum + e.debitPaise, 0);
    const periodCreditPaise = entries.reduce((sum, e) => sum + e.creditPaise, 0);

    return {
      seller: {
        companyName: settings.companyName,
        address: settings.address,
        mobile: settings.mobile,
        gstNumber: settings.gstNumber,
      },
      customer,
      entries,
      dateRange: { fromDate: opts.fromDate, toDate: opts.toDate },
      summary: {
        totalBilledPaise: customer.cachedTotalBilledPaise,
        totalPaidPaise: customer.cachedTotalPaidPaise,
        outstandingPaise: customer.cachedOutstandingPaise,
        periodDebitPaise,
        periodCreditPaise,
        entryCount: entries.length,
      },
    };
  }

  /** Send an account ledger statement alert (In-App + Push, or WhatsApp link) and audit it. */
  static async sendStatement(
    adminId: string,
    customerId: string,
    input: { fromDate?: string; toDate?: string; note?: string; channel?: 'IN_APP' | 'WHATSAPP' },
  ) {
    const stmt = await this.getStatement(customerId, {
      fromDate: input.fromDate,
      toDate: input.toDate,
    });

    const { customer, entries, summary, seller } = stmt;
    const periodLabel =
      input.fromDate || input.toDate
        ? `${input.fromDate || 'Start'} to ${input.toDate || 'Today'}`
        : 'All transactions';

    const recentLines = entries
      .slice(-5)
      .map((e) => {
        const dateStr = new Date(e.entryDate).toLocaleDateString('en-IN');
        const amt = e.debitPaise > 0 ? `+${formatINR(e.debitPaise)}` : `-${formatINR(e.creditPaise)}`;
        return `• ${dateStr} | ${e.refNumber}: ${amt} (Bal ${formatINR(e.runningBalancePaise)})`;
      })
      .join('\n');

    const parts = [
      `*${seller.companyName} — Account Ledger Statement*`,
      `Customer: ${customer.companyName} (${customer.customerCode})`,
      `Period: ${periodLabel}`,
      ``,
      `Total Billed: ${formatINR(summary.totalBilledPaise)}`,
      `Total Paid: ${formatINR(summary.totalPaidPaise)}`,
      `Outstanding Balance: ${formatINR(Math.max(0, summary.outstandingPaise))}`,
    ];
    if (recentLines) {
      parts.push('', `Recent Entries (${entries.length} total):`, recentLines);
    }
    if (input.note?.trim()) {
      parts.push('', `Note: ${input.note.trim()}`);
    }
    parts.push('', 'View full statement & download PDF in your Kalaa Enterprise app.');
    const message = parts.join('\n');

    const channel = input.channel === 'WHATSAPP' ? 'WHATSAPP' : 'IN_APP';
    const notifBody = `Billed: ${formatINR(summary.totalBilledPaise)} · Paid: ${formatINR(summary.totalPaidPaise)} · Due: ${formatINR(Math.max(0, summary.outstandingPaise))}${input.note?.trim() ? ` — ${input.note.trim()}` : ''}`;

    await NotificationService.notifyCustomer({
      customerId: customer._id,
      category: 'SYSTEM',
      title: `Ledger Statement — ${seller.companyName}`,
      body: notifBody,
      url: '/customer/payments',
      channel,
      sentBy: adminId,
      data: {
        type: 'LEDGER_STATEMENT',
        outstandingPaise: String(summary.outstandingPaise),
      },
    });

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'LEDGER_SENT',
      targetModel: 'Customer',
      targetId: customer._id.toString(),
      metadata: {
        channel,
        fromDate: input.fromDate,
        toDate: input.toDate,
        entryCount: entries.length,
      },
    });

    const waPhone = customer.mobile.replace(/\D/g, '');
    const normalizedPhone = waPhone.length === 10 ? `91${waPhone}` : waPhone;
    const whatsappUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;

    return { message, whatsappUrl, summary };
  }
}

export class InvoiceService {
  static async generateFromOrder(
    adminId: string,
    input: { orderId: string; gstRateBps?: number; notes?: string },
  ) {
    const orderObjId = parseObjectId(input.orderId, 'order ID');
    const session = await mongoose.startSession();
    let invoiceDoc: IInvoice | undefined;

    try {
      await session.withTransaction(async () => {
        const existing = await InvoiceModel.findOne({ orderId: orderObjId }).session(session);
        if (existing) {
          throw AppError.conflict(`Invoice ${existing.invoiceNumber} already exists for this order`);
        }

        const order = await OrderModel.findById(orderObjId).session(session);
        if (!order) throw AppError.notFound('Order not found');
        if (order.status === 'CANCELLED') {
          throw AppError.badRequest('Cannot generate invoice for a cancelled order');
        }

        const [customer, items, settings, priorPayments] = await Promise.all([
          CustomerModel.findById(order.customerId).session(session),
          OrderItemModel.find({ orderId: order._id }).session(session),
          SettingsService.getGlobal(),
          PaymentModel.find({
            orderId: order._id,
            type: PAYMENT_TYPE.PAYMENT,
            isReversed: false,
          }).session(session),
        ]);
        if (!customer) throw AppError.notFound('Customer not found');

        const gstRateBps = input.gstRateBps ?? settings.defaultGstRateBps ?? 0;
        const subtotalPaise = items.reduce((sum, i) => sum + i.lineTotalPaise, 0);
        const gstPaise = calcGstPaise(subtotalPaise, gstRateBps);
        const grandTotalPaise = subtotalPaise + gstPaise;

        const alreadyPaidPaise = priorPayments.reduce((sum, p) => sum + p.amountPaise, 0);
        const appliedPaidPaise = Math.min(grandTotalPaise, alreadyPaidPaise);
        const outstandingPaise = Math.max(0, grandTotalPaise - appliedPaidPaise);
        const invStatus =
          outstandingPaise === 0
            ? INVOICE_STATUS.PAID
            : appliedPaidPaise > 0
              ? INVOICE_STATUS.PARTIALLY_PAID
              : INVOICE_STATUS.ISSUED;

        const invoiceNumber = await nextFormattedCode(settings.invoicePrefix || 'INV', true, 4, session);
        const now = new Date();

        const [invoice] = await InvoiceModel.create(
          [
            {
              invoiceNumber,
              orderId: order._id,
              customerId: customer._id,
              sellerSnapshot: {
                companyName: settings.companyName,
                address: settings.address,
                mobile: settings.mobile,
                gstNumber: settings.gstNumber,
              },
              buyerSnapshot: {
                customerCode: customer.customerCode,
                name: customer.name,
                companyName: customer.companyName,
                mobile: customer.mobile,
                address: customer.address ?? '',
                gstNumber: customer.gstNumber ?? '',
              },
              lines: items.map((i) => ({
                name: i.productSnapshot.name,
                sku: i.productSnapshot.sku,
                variantLabel: i.productSnapshot.variantLabel,
                unit: i.productSnapshot.unit,
                quantity: i.orderedQty,
                unitPricePaise: i.unitPricePaise,
                lineTotalPaise: i.lineTotalPaise,
              })),
              subtotalPaise,
              gstRateBps,
              gstPaise,
              grandTotalPaise,
              amountPaidPaise: appliedPaidPaise,
              outstandingPaise,
              status: invStatus,
              notes: input.notes ?? '',
              issuedAt: now,
              issuedBy: new Types.ObjectId(adminId),
              isImmutable: true,
            },
          ],
          { session },
        );

        if (!invoice) throw AppError.internal('Failed to create invoice');
        invoiceDoc = invoice;

        order.gstPaise = gstPaise;
        order.totalPaise = grandTotalPaise;
        order.paymentStatus =
          outstandingPaise === 0
            ? PAYMENT_STATUS.PAID
            : appliedPaidPaise > 0
              ? PAYMENT_STATUS.PARTIALLY_PAID
              : PAYMENT_STATUS.UNPAID;
        await order.save({ session });

        await LedgerService.appendEntry(
          {
            customerId: customer._id,
            entryType: LEDGER_ENTRY_TYPE.INVOICE_DEBIT,
            refModel: 'Invoice',
            refId: invoice._id,
            refNumber: invoice.invoiceNumber,
            debitPaise: grandTotalPaise,
            creditPaise: 0,
            description: `Invoice ${invoice.invoiceNumber} for Order ${order.orderNumber}`,
            entryDate: now,
            recordedBy: new Types.ObjectId(adminId),
          },
          session,
        );
      });
    } catch (err) {
      if ((err as { code?: number })?.code === 11000) {
        throw AppError.conflict('An invoice already exists for this order');
      }
      throw err;
    } finally {
      await session.endSession();
    }

    if (!invoiceDoc) throw AppError.internal('Invoice creation failed');
    const created: IInvoice = invoiceDoc;

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'INVOICE_ISSUED',
      targetModel: 'Invoice',
      targetId: created._id.toString(),
      metadata: { invoiceNumber: created.invoiceNumber, grandTotalPaise: created.grandTotalPaise },
    });

    await NotificationService.notifyCustomer({
      customerId: created.customerId,
      category: 'INVOICE',
      title: 'New Invoice Generated',
      body: `Invoice ${created.invoiceNumber} for ${formatINR(created.grandTotalPaise)} has been issued.`,
      url: '/customer/payments',
      data: { invoiceId: created._id.toString(), invoiceNumber: created.invoiceNumber },
      sseEvent: 'ledger:updated',
      ssePayload: { invoiceNumber: created.invoiceNumber },
    });
    sseHub.emitToAdmins('order:updated', {
      _id: created.orderId?.toString(),
      invoiceNumber: created.invoiceNumber,
    });

    return created;
  }
}

export class PaymentService {
  static async recordPayment(
    adminId: string,
    input: {
      customerId: string;
      invoiceId?: string;
      orderId?: string;
      amountPaise: number;
      method: PaymentMethod;
      reference?: string;
      paymentDate: string;
      notes?: string;
      idempotencyKey?: string;
    },
  ) {
    if (input.idempotencyKey) {
      const existing = await PaymentModel.findOne({ idempotencyKey: input.idempotencyKey });
      if (existing) return { payment: existing, deduplicated: true };
    }

    const session = await mongoose.startSession();
    let paymentDoc: IPayment | undefined;
    let newOutstanding = 0;

    try {
      await session.withTransaction(async () => {
        const customer = await CustomerModel.findById(input.customerId).session(session);
        if (!customer) throw AppError.notFound('Customer not found');

        let linkedInvoiceId: Types.ObjectId | undefined;
        let linkedOrderId: Types.ObjectId | undefined = input.orderId
          ? new Types.ObjectId(input.orderId)
          : undefined;

        if (input.invoiceId) {
          const invoice = await InvoiceModel.findOne({
            _id: input.invoiceId,
            customerId: customer._id,
          }).session(session);
          if (!invoice) throw AppError.notFound('Invoice not found for this customer');
          if (input.amountPaise > invoice.outstandingPaise) {
            throw AppError.badRequest(
              `Payment amount (${formatINR(input.amountPaise)}) exceeds invoice remaining balance (${formatINR(invoice.outstandingPaise)})`,
            );
          }
          linkedInvoiceId = invoice._id;
          linkedOrderId = invoice.orderId;
          invoice.amountPaidPaise += input.amountPaise;
          invoice.outstandingPaise -= input.amountPaise;
          invoice.status =
            invoice.outstandingPaise === 0 ? INVOICE_STATUS.PAID : INVOICE_STATUS.PARTIALLY_PAID;
          await invoice.save({ session });

          await OrderModel.updateOne(
            { _id: invoice.orderId },
            {
              $set: {
                paymentStatus:
                  invoice.outstandingPaise === 0
                    ? PAYMENT_STATUS.PAID
                    : PAYMENT_STATUS.PARTIALLY_PAID,
              },
            },
            { session },
          );
        } else if (linkedOrderId) {
          const order = await OrderModel.findOne({
            _id: linkedOrderId,
            customerId: customer._id,
          }).session(session);
          if (!order) throw AppError.notFound('Order not found for this customer');
          if (order.status === 'CANCELLED') {
            throw AppError.badRequest('Cannot record payment against a cancelled order');
          }
          const linkedInvoice = await InvoiceModel.findOne({ orderId: order._id }).session(session);
          if (linkedInvoice) {
            if (input.amountPaise > linkedInvoice.outstandingPaise) {
              throw AppError.badRequest(
                `Payment amount (${formatINR(input.amountPaise)}) exceeds invoice remaining balance (${formatINR(linkedInvoice.outstandingPaise)})`,
              );
            }
            linkedInvoiceId = linkedInvoice._id;
            linkedInvoice.amountPaidPaise += input.amountPaise;
            linkedInvoice.outstandingPaise -= input.amountPaise;
            linkedInvoice.status =
              linkedInvoice.outstandingPaise === 0
                ? INVOICE_STATUS.PAID
                : INVOICE_STATUS.PARTIALLY_PAID;
            await linkedInvoice.save({ session });
            order.paymentStatus =
              linkedInvoice.outstandingPaise === 0
                ? PAYMENT_STATUS.PAID
                : PAYMENT_STATUS.PARTIALLY_PAID;
            await order.save({ session });
          } else {
            const prior = await PaymentModel.find({
              orderId: order._id,
              type: PAYMENT_TYPE.PAYMENT,
              isReversed: false,
            }).session(session);
            const totalOrderPaid = prior.reduce((sum, p) => sum + p.amountPaise, 0) + input.amountPaise;
            order.paymentStatus =
              totalOrderPaid >= order.totalPaise
                ? PAYMENT_STATUS.PAID
                : PAYMENT_STATUS.PARTIALLY_PAID;
            await order.save({ session });
          }
        }

        const paymentNumber = await nextFormattedCode('PAY', true, 4, session);
        const payDate = new Date(input.paymentDate);

        const [payment] = await PaymentModel.create(
          [
            {
              paymentNumber,
              customerId: customer._id,
              invoiceId: linkedInvoiceId,
              orderId: linkedOrderId,
              amountPaise: input.amountPaise,
              type: PAYMENT_TYPE.PAYMENT,
              method: input.method,
              reference: input.reference ?? '',
              paymentDate: payDate,
              notes: input.notes ?? '',
              idempotencyKey: input.idempotencyKey,
              recordedBy: new Types.ObjectId(adminId),
            },
          ],
          { session },
        );

        if (!payment) throw AppError.internal('Failed to record payment');
        paymentDoc = payment;

        const entry = await LedgerService.appendEntry(
          {
            customerId: customer._id,
            entryType: LEDGER_ENTRY_TYPE.PAYMENT_CREDIT,
            refModel: 'Payment',
            refId: payment._id,
            refNumber: payment.paymentNumber,
            debitPaise: 0,
            creditPaise: input.amountPaise,
            description: `Payment ${payment.paymentNumber} (${input.method}${input.reference ? ` · Ref: ${input.reference}` : ''})`,
            entryDate: payDate,
            recordedBy: new Types.ObjectId(adminId),
            isPaymentDate: true,
          },
          session,
        );
        newOutstanding = entry?.runningBalancePaise ?? 0;
      });
    } catch (err) {
      if (input.idempotencyKey && (err as { code?: number })?.code === 11000) {
        const existing = await PaymentModel.findOne({ idempotencyKey: input.idempotencyKey });
        if (existing) return { payment: existing, newOutstandingPaise: 0, deduplicated: true };
      }
      throw err;
    } finally {
      await session.endSession();
    }

    if (!paymentDoc) throw AppError.internal('Payment recording failed');
    const created: IPayment = paymentDoc;

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PAYMENT_RECORDED',
      targetModel: 'Payment',
      targetId: created._id.toString(),
      metadata: {
        paymentNumber: created.paymentNumber,
        amountPaise: created.amountPaise,
        method: created.method,
      },
    });

    await NotificationService.notifyCustomer({
      customerId: input.customerId,
      category: 'PAYMENT',
      title: 'Payment Received',
      body: `Payment of ${formatINR(created.amountPaise)} received (${created.paymentNumber}). Updated balance: ${formatINR(Math.max(0, newOutstanding))}.`,
      url: '/customer/payments',
      data: { paymentId: created._id.toString(), paymentNumber: created.paymentNumber },
      sseEvent: 'ledger:updated',
      ssePayload: { paymentNumber: created.paymentNumber, newOutstandingPaise: newOutstanding },
    });
    if (created.orderId) {
      sseHub.emitToAdmins('order:updated', {
        _id: created.orderId.toString(),
        paymentNumber: created.paymentNumber,
      });
    }

    return { payment: created, newOutstandingPaise: newOutstanding, deduplicated: false };
  }

  /**
   * Auditable reversal — never deletes original payment records.
   */
  static async reversePayment(adminId: string, paymentId: string, reason: string) {
    const payObjId = parseObjectId(paymentId, 'payment ID');
    const session = await mongoose.startSession();
    let reversalDoc: IPayment | undefined;
    let reversedCustomerId = '';
    let reversedAmountPaise = 0;
    let newOutstanding = 0;
    let originalNumber = '';

    try {
      await session.withTransaction(async () => {
        const original = await PaymentModel.findById(payObjId).session(session);
        if (!original) throw AppError.notFound('Payment not found');
        if (original.type !== PAYMENT_TYPE.PAYMENT) {
          throw AppError.badRequest('Only original payments can be reversed');
        }
        if (original.isReversed) {
          throw AppError.conflict('This payment has already been reversed');
        }

        reversedCustomerId = original.customerId.toString();
        reversedAmountPaise = original.amountPaise;
        originalNumber = original.paymentNumber;

        original.isReversed = true;
        await original.save({ session });

        if (original.invoiceId) {
          const invoice = await InvoiceModel.findById(original.invoiceId).session(session);
          if (invoice) {
            invoice.amountPaidPaise = Math.max(0, invoice.amountPaidPaise - original.amountPaise);
            invoice.outstandingPaise += original.amountPaise;
            invoice.status =
              invoice.amountPaidPaise === 0 ? INVOICE_STATUS.ISSUED : INVOICE_STATUS.PARTIALLY_PAID;
            await invoice.save({ session });

            await OrderModel.updateOne(
              { _id: invoice.orderId },
              {
                $set: {
                  paymentStatus:
                    invoice.amountPaidPaise === 0
                      ? PAYMENT_STATUS.UNPAID
                      : PAYMENT_STATUS.PARTIALLY_PAID,
                },
              },
              { session },
            );
          }
        } else if (original.orderId) {
          const remainingOrderPayments = await PaymentModel.find({
            orderId: original.orderId,
            type: PAYMENT_TYPE.PAYMENT,
            isReversed: false,
          }).session(session);
          const remainingPaid = remainingOrderPayments.reduce((s, p) => s + p.amountPaise, 0);
          const order = await OrderModel.findById(original.orderId).session(session);
          if (order) {
            order.paymentStatus =
              remainingPaid === 0
                ? PAYMENT_STATUS.UNPAID
                : remainingPaid >= order.totalPaise
                  ? PAYMENT_STATUS.PAID
                  : PAYMENT_STATUS.PARTIALLY_PAID;
            await order.save({ session });
          }
        }

        const revNumber = await nextFormattedCode('REV', true, 4, session);
        const now = new Date();
        const [reversal] = await PaymentModel.create(
          [
            {
              paymentNumber: revNumber,
              customerId: original.customerId,
              invoiceId: original.invoiceId,
              orderId: original.orderId,
              amountPaise: original.amountPaise,
              type: PAYMENT_TYPE.REVERSAL,
              reversalOfPaymentId: original._id,
              method: original.method,
              reference: `REV of ${original.paymentNumber}`,
              paymentDate: now,
              notes: reason,
              recordedBy: new Types.ObjectId(adminId),
            },
          ],
          { session },
        );
        reversalDoc = reversal;

        const entry = await LedgerService.appendEntry(
          {
            customerId: original.customerId,
            entryType: LEDGER_ENTRY_TYPE.REVERSAL_DEBIT,
            refModel: 'Payment',
            refId: reversal?._id,
            refNumber: revNumber,
            debitPaise: original.amountPaise,
            creditPaise: 0,
            description: `Reversal of ${original.paymentNumber}: ${reason}`,
            entryDate: now,
            recordedBy: new Types.ObjectId(adminId),
          },
          session,
        );
        newOutstanding = entry?.runningBalancePaise ?? 0;
      });
    } finally {
      await session.endSession();
    }

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PAYMENT_REVERSED',
      targetModel: 'Payment',
      targetId: paymentId,
      metadata: { reason },
    });

    if (reversedCustomerId) {
      await NotificationService.notifyCustomer({
        customerId: reversedCustomerId,
        category: 'PAYMENT',
        title: 'Payment Entry Reversed',
        body: `Receipt ${originalNumber} (${formatINR(reversedAmountPaise)}) was reversed: ${reason}. Updated due: ${formatINR(Math.max(0, newOutstanding))}.`,
        url: '/customer/payments',
        data: { paymentId, newOutstandingPaise: String(newOutstanding) },
        sseEvent: 'ledger:updated',
        ssePayload: { paymentNumber: originalNumber, newOutstandingPaise: newOutstanding },
      });
      if (reversalDoc?.orderId) {
        sseHub.emitToAdmins('order:updated', {
          _id: reversalDoc.orderId.toString(),
          paymentNumber: originalNumber,
        });
      }
    }

    return reversalDoc;
  }

  static async createAdjustment(
    adminId: string,
    input: {
      customerId: string;
      direction: 'DEBIT' | 'CREDIT';
      amountPaise: number;
      description: string;
      entryDate?: string;
    },
  ) {
    const custObjId = parseObjectId(input.customerId, 'customer ID');
    const session = await mongoose.startSession();
    let entry: Awaited<ReturnType<typeof LedgerService.appendEntry>> | undefined;
    try {
      await session.withTransaction(async () => {
        const refNumber = await nextFormattedCode('ADJ', true, 4, session);
        entry = await LedgerService.appendEntry(
          {
            customerId: custObjId,
            entryType:
              input.direction === 'DEBIT'
                ? LEDGER_ENTRY_TYPE.ADJUSTMENT_DEBIT
                : LEDGER_ENTRY_TYPE.ADJUSTMENT_CREDIT,
            refModel: 'ManualAdjustment',
            refNumber,
            debitPaise: input.direction === 'DEBIT' ? input.amountPaise : 0,
            creditPaise: input.direction === 'CREDIT' ? input.amountPaise : 0,
            description: input.description,
            entryDate: input.entryDate ? new Date(input.entryDate) : new Date(),
            recordedBy: new Types.ObjectId(adminId),
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'LEDGER_ADJUSTMENT',
      targetModel: 'Customer',
      targetId: input.customerId,
      metadata: { direction: input.direction, amountPaise: input.amountPaise, description: input.description },
    });

    await NotificationService.notifyCustomer({
      customerId: custObjId,
      category: 'PAYMENT',
      title: 'Ledger Adjusted',
      body: `${input.direction === 'DEBIT' ? 'Debit' : 'Credit'} adjustment of ${formatINR(input.amountPaise)}: ${input.description}.`,
      url: '/customer/payments',
      data: { refNumber: entry?.refNumber ?? '' },
      sseEvent: 'ledger:updated',
      ssePayload: { refNumber: entry?.refNumber, newOutstandingPaise: entry?.runningBalancePaise ?? 0 },
    });

    return entry;
  }
}

export class ReminderService {
  static async sendReminder(
    adminId: string,
    input: {
      customerId: string;
      templateKey: ReminderTemplateKey;
      customMessage?: string;
      sendWhatsAppLog?: boolean;
    },
  ) {
    const customer = await CustomerModel.findById(input.customerId);
    if (!customer) throw AppError.notFound('Customer not found');

    const settings = await SettingsService.getGlobal();
    const outstandingText = formatINR(Math.max(0, customer.cachedOutstandingPaise));

    let body = '';
    if (input.templateKey === 'CUSTOM') {
      if (!input.customMessage?.trim()) {
        throw AppError.badRequest('Enter a custom reminder message');
      }
      body = input.customMessage.trim();
    } else {
      const tpl =
        settings.reminderTemplates?.[input.templateKey] ??
        DEFAULT_REMINDER_TEMPLATES[input.templateKey];
      body = tpl.body
        .replaceAll('{{customerName}}', customer.name)
        .replaceAll('{{companyName}}', customer.companyName)
        .replaceAll('{{outstandingAmount}}', outstandingText);
    }

    await NotificationService.notifyCustomer({
      customerId: customer._id,
      category: 'REMINDER',
      title: 'Payment Reminder — Kalaa Enterprise',
      body,
      url: '/customer/payments',
      channel: input.sendWhatsAppLog ? 'WHATSAPP' : 'IN_APP',
      sentBy: adminId,
      data: { templateKey: input.templateKey, outstandingPaise: String(customer.cachedOutstandingPaise) },
    });

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: adminId,
      action: 'PAYMENT_REMINDER_SENT',
      targetModel: 'Customer',
      targetId: customer._id.toString(),
      metadata: { templateKey: input.templateKey, channel: input.sendWhatsAppLog ? 'WHATSAPP' : 'IN_APP' },
    });

    const waPhone = customer.mobile.replace(/\D/g, '');
    const normalizedPhone = waPhone.length === 10 ? `91${waPhone}` : waPhone;
    const whatsappUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(body)}`;

    return { message: body, whatsappUrl };
  }

  static async listHistory(customerId?: string) {
    const query: Record<string, unknown> = {
      recipientType: 'CUSTOMER',
      category: 'REMINDER',
    };
    if (customerId) query.recipientId = new Types.ObjectId(customerId);
    return NotificationModel.find(query).sort({ createdAt: -1 }).limit(100).lean();
  }
}

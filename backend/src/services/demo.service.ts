import { Types } from 'mongoose';
import {
  CUSTOMER_STATUS,
  INVOICE_STATUS,
  LEDGER_ENTRY_TYPE,
  ORDER_STATUS,
  PAYMENT_METHOD,
  PAYMENT_STATUS,
  PAYMENT_TYPE,
  calcGstPaise,
  type OrderStatus,
  type PaymentStatus,
  type ProductUnit,
} from '@kalaa/shared';
import {
  CategoryModel,
  CustomerLedgerModel,
  CustomerModel,
  DeliveryModel,
  InvoiceModel,
  NotificationModel,
  OrderItemModel,
  OrderModel,
  PaymentModel,
  ProductModel,
} from '../database/index.js';
import { hashPassword } from '../utils/crypto.js';

export const DEMO_CUSTOMER_MOBILE = '9000000001';
export const DEMO_CUSTOMER_PASSWORD = 'DemoUser@123';

const DEMO_CATEGORIES = [
  { name: 'Demo Industrial Valves', slug: 'demo-industrial-valves', sortOrder: 1 },
  { name: 'Demo Pipe Fittings', slug: 'demo-pipe-fittings', sortOrder: 2 },
  { name: 'Demo Adhesives & Tapes', slug: 'demo-adhesives', sortOrder: 3 },
];

const DEMO_CAT_SLUGS = DEMO_CATEGORIES.map((c) => c.slug);

async function pickAvailableDemoMobile(preferred: string, used: Set<string>): Promise<string> {
  const candidates = [
    preferred,
    `98${preferred.slice(2)}`,
    `97${preferred.slice(2)}`,
    ...Array.from({ length: 15 }, (_, i) => `9099000${String(100 + i)}`),
  ];
  for (const candidate of candidates) {
    if (used.has(candidate)) continue;
    const exists = await CustomerModel.exists({ mobile: candidate });
    if (!exists) {
      used.add(candidate);
      return candidate;
    }
  }
  const fallback = `9099${String(Date.now()).slice(-6)}`;
  used.add(fallback);
  return fallback;
}

/**
 * Seeds isolated, mathematically consistent sample business records prefixed with DEMO-*
 * so Admin and Customer portals can be previewed cleanly without disturbing real records.
 */
export class DemoService {
  static async getStatus() {
    const [customers, products, orders, primaryDemo] = await Promise.all([
      CustomerModel.countDocuments({ customerCode: /^DEMO-CUST-/ }),
      ProductModel.countDocuments({ sku: /^DEMO-SKU-/ }),
      OrderModel.countDocuments({ orderNumber: /^DEMO-ORD-/ }),
      CustomerModel.findOne({ customerCode: 'DEMO-CUST-01' }).select('mobile').lean(),
    ]);
    return {
      hasDemoData: customers > 0 || products > 0 || orders > 0,
      customers,
      products,
      orders,
      demoCredentials: {
        mobile: primaryDemo?.mobile ?? DEMO_CUSTOMER_MOBILE,
        password: DEMO_CUSTOMER_PASSWORD,
      },
    };
  }

  static async clearDemoData() {
    const demoCustomerDocs = await CustomerModel.find({ customerCode: /^DEMO-CUST-/ })
      .select('_id')
      .lean();
    const demoCustomerIds = demoCustomerDocs.map((c) => c._id);

    const demoOrderDocs = await OrderModel.find({ orderNumber: /^DEMO-ORD-/ })
      .select('_id')
      .lean();
    const demoOrderIds = demoOrderDocs.map((o) => o._id);

    await Promise.all([
      OrderItemModel.deleteMany({ orderId: { $in: demoOrderIds } }),
      DeliveryModel.deleteMany({ orderId: { $in: demoOrderIds } }),
      OrderModel.deleteMany({ _id: { $in: demoOrderIds } }),
      InvoiceModel.deleteMany({ invoiceNumber: /^DEMO-INV-/ }),
      PaymentModel.deleteMany({ paymentNumber: /^DEMO-PAY-/ }),
      CustomerLedgerModel.deleteMany({
        $or: [{ refNumber: /^DEMO-/ }, { customerId: { $in: demoCustomerIds } }],
      }),
      NotificationModel.deleteMany({
        $or: [{ recipientId: { $in: demoCustomerIds } }, { 'data.demo': 'true' }],
      }),
      ProductModel.deleteMany({ sku: /^DEMO-SKU-/ }),
      CategoryModel.deleteMany({ slug: { $in: DEMO_CAT_SLUGS } }),
      CustomerModel.deleteMany({ _id: { $in: demoCustomerIds } }),
    ]);
  }

  static async seedDemoData(adminId: string) {
    await this.clearDemoData();

    const adminObjId = Types.ObjectId.isValid(adminId) ? new Types.ObjectId(adminId) : undefined;
    const pwdHash = await hashPassword(DEMO_CUSTOMER_PASSWORD);
    const now = Date.now();
    const daysAgo = (d: number) => new Date(now - d * 86_400_000);

    const categories = await Promise.all(
      DEMO_CATEGORIES.map((cat) =>
        CategoryModel.findOneAndUpdate(
          { $or: [{ slug: cat.slug }, { name: cat.name }] },
          {
            $setOnInsert: {
              name: cat.name,
              slug: cat.slug,
              isActive: true,
              sortOrder: cat.sortOrder,
            },
          },
          { upsert: true, new: true },
        ),
      ),
    );
    const [catValves, catFittings, catAdhesives] = categories;

    const productSpecs: Array<{
      name: string;
      categoryId: Types.ObjectId;
      sku: string;
      brand: string;
      size: string;
      wholesalePaise: number;
      sellingPaise: number;
      unit: ProductUnit;
      stockQty: number;
      minOrderQty: number;
    }> = [
      {
        name: 'Heavy Brass Ball Valve 2"',
        categoryId: catValves!._id,
        sku: 'DEMO-SKU-101',
        brand: 'Kalaa Pro',
        size: '2 inch',
        wholesalePaise: 145000,
        sellingPaise: 175000,
        unit: 'Boxes',
        stockQty: 240,
        minOrderQty: 5,
      },
      {
        name: 'SS Gate Valve Heavy Duty',
        categoryId: catValves!._id,
        sku: 'DEMO-SKU-102',
        brand: 'Kalaa Pro',
        size: '1.5 inch',
        wholesalePaise: 215000,
        sellingPaise: 255000,
        unit: 'Pieces',
        stockQty: 140,
        minOrderQty: 4,
      },
      {
        name: 'UPVC Elbow 90° Pack',
        categoryId: catFittings!._id,
        sku: 'DEMO-SKU-103',
        brand: 'AquaFlow',
        size: '50 mm',
        wholesalePaise: 48000,
        sellingPaise: 62000,
        unit: 'Cartons',
        stockQty: 320,
        minOrderQty: 10,
      },
      {
        name: 'MS Flange Coupling Set',
        categoryId: catFittings!._id,
        sku: 'DEMO-SKU-104',
        brand: 'SteelGrip',
        size: '4 inch',
        wholesalePaise: 280000,
        sellingPaise: 325000,
        unit: 'Boxes',
        stockQty: 85,
        minOrderQty: 2,
      },
      {
        name: 'Heavy Duty CPVC Solvent 1L',
        categoryId: catAdhesives!._id,
        sku: 'DEMO-SKU-105',
        brand: 'BondMax',
        size: '1 Litre',
        wholesalePaise: 64000,
        sellingPaise: 79000,
        unit: 'Litres',
        stockQty: 190,
        minOrderQty: 5,
      },
      {
        name: 'PTFE Thread Seal Tape Box',
        categoryId: catAdhesives!._id,
        sku: 'DEMO-SKU-106',
        brand: 'BondMax',
        size: '12 mm',
        wholesalePaise: 32000,
        sellingPaise: 41000,
        unit: 'Boxes',
        stockQty: 500,
        minOrderQty: 10,
      },
    ];

    const products = await ProductModel.create(
      productSpecs.map((p) => ({
        name: p.name,
        categoryId: p.categoryId,
        sku: p.sku,
        brand: p.brand,
        size: p.size,
        description: `Wholesale supply item (${p.brand}, ${p.size})`,
        sellingPricePaise: p.sellingPaise,
        wholesalePricePaise: p.wholesalePaise,
        unit: p.unit,
        stockQty: p.stockQty,
        minOrderQty: p.minOrderQty,
        isAvailable: true,
        isActive: true,
      })),
    );

    const usedMobiles = new Set<string>();
    const [m1, m2, m3] = await Promise.all([
      pickAvailableDemoMobile(DEMO_CUSTOMER_MOBILE, usedMobiles),
      pickAvailableDemoMobile('9000000002', usedMobiles),
      pickAvailableDemoMobile('9000000003', usedMobiles),
    ]);

    const [c1, c2, c3] = await CustomerModel.create([
      {
        customerCode: 'DEMO-CUST-01',
        name: 'Priyank Panchal',
        companyName: 'Rajesh Engineering Works',
        mobile: m1,
        passwordHash: pwdHash,
        address: 'Plot 14, GIDC Industrial Estate, Ahmedabad',
        gstNumber: '24AABCR1234A1Z5',
        status: CUSTOMER_STATUS.APPROVED,
        isActive: true,
        ...(adminObjId ? { approvedBy: adminObjId } : {}),
        approvedAt: daysAgo(25),
        cachedTotalBilledPaise: 0,
        cachedTotalPaidPaise: 0,
        cachedOutstandingPaise: 0,
        lastPaymentAt: daysAgo(2),
      },
      {
        customerCode: 'DEMO-CUST-02',
        name: 'Suresh Patel',
        companyName: 'Apex Industrial Traders',
        mobile: m2,
        passwordHash: pwdHash,
        address: 'Sector 8, Vapi GIDC, Gujarat',
        gstNumber: '24AABCA5678B1Z2',
        status: CUSTOMER_STATUS.APPROVED,
        isActive: true,
        ...(adminObjId ? { approvedBy: adminObjId } : {}),
        approvedAt: daysAgo(20),
        cachedTotalBilledPaise: 0,
        cachedTotalPaidPaise: 0,
        cachedOutstandingPaise: 0,
        lastPaymentAt: daysAgo(4),
      },
      {
        customerCode: 'DEMO-CUST-03',
        name: 'Mehul Shah',
        companyName: 'Shree Ganesh Hardware',
        mobile: m3,
        passwordHash: pwdHash,
        address: 'Ring Road Market, Surat',
        status: CUSTOMER_STATUS.PENDING,
        isActive: false,
        cachedTotalBilledPaise: 0,
        cachedTotalPaidPaise: 0,
        cachedOutstandingPaise: 0,
      },
    ]);

    if (!c1 || !c2 || !c3) {
      throw new Error('Failed to create demo customers');
    }

    const orderDefs: Array<{
      num: string;
      customer: NonNullable<typeof c1>;
      days: number;
      status: OrderStatus;
      payStatus: PaymentStatus;
      items: Array<{ productIdx: number; qty: number; dispatched: number; delivered: number }>;
    }> = [
      {
        num: 'DEMO-ORD-1001',
        customer: c1,
        days: 12,
        status: ORDER_STATUS.DELIVERED,
        payStatus: PAYMENT_STATUS.PAID,
        items: [
          { productIdx: 0, qty: 40, dispatched: 40, delivered: 40 },
          { productIdx: 2, qty: 60, dispatched: 60, delivered: 60 },
        ],
      },
      {
        num: 'DEMO-ORD-1002',
        customer: c2,
        days: 8,
        status: ORDER_STATUS.DELIVERED,
        payStatus: PAYMENT_STATUS.PAID,
        items: [
          { productIdx: 1, qty: 40, dispatched: 40, delivered: 40 },
          { productIdx: 3, qty: 35, dispatched: 35, delivered: 35 },
        ],
      },
      {
        num: 'DEMO-ORD-1003',
        customer: c1,
        days: 5,
        status: ORDER_STATUS.PARTIALLY_DELIVERED,
        payStatus: PAYMENT_STATUS.PARTIALLY_PAID,
        items: [
          { productIdx: 0, qty: 50, dispatched: 35, delivered: 30 },
          { productIdx: 4, qty: 40, dispatched: 25, delivered: 20 },
        ],
      },
      {
        num: 'DEMO-ORD-1004',
        customer: c1,
        days: 2,
        status: ORDER_STATUS.DISPATCHED,
        payStatus: PAYMENT_STATUS.UNPAID,
        items: [
          { productIdx: 3, qty: 20, dispatched: 20, delivered: 0 },
          { productIdx: 5, qty: 50, dispatched: 50, delivered: 0 },
        ],
      },
      {
        num: 'DEMO-ORD-1005',
        customer: c1,
        days: 0,
        status: ORDER_STATUS.NEW_ORDER,
        payStatus: PAYMENT_STATUS.UNPAID,
        items: [
          { productIdx: 1, qty: 15, dispatched: 0, delivered: 0 },
          { productIdx: 4, qty: 25, dispatched: 0, delivered: 0 },
        ],
      },
    ];

    const createdOrders: Array<{
      order: { _id: Types.ObjectId };
      subtotalPaise: number;
      gstPaise: number;
      totalPaise: number;
      lines: Array<{
        name: string;
        sku: string;
        unit: ProductUnit;
        quantity: number;
        unitPricePaise: number;
        lineTotalPaise: number;
      }>;
    }> = [];

    const fallbackRecorderId = adminObjId ?? c1._id;

    for (const def of orderDefs) {
      const lines = def.items.map((it) => {
        const prod = products[it.productIdx]!;
        return {
          name: prod.name,
          sku: prod.sku,
          unit: prod.unit,
          quantity: it.qty,
          unitPricePaise: prod.wholesalePricePaise,
          lineTotalPaise: prod.wholesalePricePaise * it.qty,
        };
      });
      const subtotalPaise = lines.reduce((a, b) => a + b.lineTotalPaise, 0);
      const gstPaise = calcGstPaise(subtotalPaise, 1800);
      const totalPaise = subtotalPaise + gstPaise;

      const order = await OrderModel.create({
        orderNumber: def.num,
        customerId: def.customer._id,
        customerSnapshot: {
          customerCode: def.customer.customerCode,
          name: def.customer.name,
          companyName: def.customer.companyName,
          mobile: def.customer.mobile,
        },
        subtotalPaise,
        gstPaise,
        totalPaise,
        status: def.status,
        paymentStatus: def.payStatus,
        customerNotes: 'Standard wholesale dispatch',
        ...(def.status === ORDER_STATUS.NEW_ORDER ? {} : { confirmedAt: daysAgo(def.days) }),
        createdAt: daysAgo(def.days),
        updatedAt: daysAgo(def.days),
      });

      const orderItems = await OrderItemModel.create(
        def.items.map((it, idx) => {
          const prod = products[it.productIdx]!;
          return {
            orderId: order._id,
            productId: prod._id,
            productSnapshot: {
              name: prod.name,
              sku: prod.sku,
              unit: prod.unit,
            },
            orderedQty: it.qty,
            dispatchedQty: it.dispatched,
            deliveredQty: it.delivered,
            remainingQty: Math.max(0, it.qty - it.delivered),
            unitPricePaise: prod.wholesalePricePaise,
            lineTotalPaise: lines[idx]!.lineTotalPaise,
          };
        }),
      );

      if (def.items.some((it) => it.dispatched > 0 || it.delivered > 0)) {
        await DeliveryModel.create({
          orderId: order._id,
          customerId: def.customer._id,
          deliveryDate: daysAgo(Math.max(0, def.days - 1)),
          items: def.items.map((it, idx) => ({
            orderItemId: orderItems[idx]!._id,
            productName: products[it.productIdx]!.name,
            dispatchedQty: it.dispatched,
            deliveredQty: it.delivered,
          })),
          notes: 'Dispatched via Kalaa Logistics',
          recordedBy: fallbackRecorderId,
        });
      }

      createdOrders.push({ order, subtotalPaise, gstPaise, totalPaise, lines });
    }

    const [o1, o2, o3] = createdOrders;
    const inv2PartialPaid = Math.round(o3!.totalPaise * 0.35);
    const inv2Outstanding = o3!.totalPaise - inv2PartialPaid;

    const sellerSnapshot = {
      companyName: 'Kalaa Enterprise',
      address: 'Ahmedabad, Gujarat',
      mobile: '+91 9876543210',
      gstNumber: '24AAACK0000A1Z5',
    };

    const [inv1, inv2, inv3] = await InvoiceModel.create([
      {
        invoiceNumber: 'DEMO-INV-2026-01',
        orderId: o1!.order._id,
        customerId: c1._id,
        sellerSnapshot,
        buyerSnapshot: {
          customerCode: c1.customerCode,
          name: c1.name,
          companyName: c1.companyName,
          mobile: c1.mobile,
          address: c1.address ?? '',
          gstNumber: c1.gstNumber ?? '',
        },
        lines: o1!.lines,
        subtotalPaise: o1!.subtotalPaise,
        gstRateBps: 1800,
        gstPaise: o1!.gstPaise,
        grandTotalPaise: o1!.totalPaise,
        amountPaidPaise: o1!.totalPaise,
        outstandingPaise: 0,
        status: INVOICE_STATUS.PAID,
        issuedAt: daysAgo(11),
        issuedBy: fallbackRecorderId,
      },
      {
        invoiceNumber: 'DEMO-INV-2026-02',
        orderId: o2!.order._id,
        customerId: c2._id,
        sellerSnapshot,
        buyerSnapshot: {
          customerCode: c2.customerCode,
          name: c2.name,
          companyName: c2.companyName,
          mobile: c2.mobile,
          address: c2.address ?? '',
          gstNumber: c2.gstNumber ?? '',
        },
        lines: o2!.lines,
        subtotalPaise: o2!.subtotalPaise,
        gstRateBps: 1800,
        gstPaise: o2!.gstPaise,
        grandTotalPaise: o2!.totalPaise,
        amountPaidPaise: o2!.totalPaise,
        outstandingPaise: 0,
        status: INVOICE_STATUS.PAID,
        issuedAt: daysAgo(7),
        issuedBy: fallbackRecorderId,
      },
      {
        invoiceNumber: 'DEMO-INV-2026-03',
        orderId: o3!.order._id,
        customerId: c1._id,
        sellerSnapshot,
        buyerSnapshot: {
          customerCode: c1.customerCode,
          name: c1.name,
          companyName: c1.companyName,
          mobile: c1.mobile,
          address: c1.address ?? '',
          gstNumber: c1.gstNumber ?? '',
        },
        lines: o3!.lines,
        subtotalPaise: o3!.subtotalPaise,
        gstRateBps: 1800,
        gstPaise: o3!.gstPaise,
        grandTotalPaise: o3!.totalPaise,
        amountPaidPaise: inv2PartialPaid,
        outstandingPaise: inv2Outstanding,
        status: INVOICE_STATUS.PARTIALLY_PAID,
        issuedAt: daysAgo(4),
        issuedBy: fallbackRecorderId,
      },
    ]);

    const [pay1, pay2, pay3] = await PaymentModel.create([
      {
        paymentNumber: 'DEMO-PAY-001',
        customerId: c1._id,
        invoiceId: inv1!._id,
        orderId: o1!.order._id,
        amountPaise: o1!.totalPaise,
        type: PAYMENT_TYPE.PAYMENT,
        method: PAYMENT_METHOD.BANK_TRANSFER,
        reference: 'UTR884920112',
        paymentDate: daysAgo(9),
        notes: 'Full payment for DEMO-INV-2026-01',
        recordedBy: fallbackRecorderId,
      },
      {
        paymentNumber: 'DEMO-PAY-002',
        customerId: c1._id,
        invoiceId: inv3!._id,
        orderId: o3!.order._id,
        amountPaise: inv2PartialPaid,
        type: PAYMENT_TYPE.PAYMENT,
        method: PAYMENT_METHOD.UPI,
        reference: 'UPI442019283',
        paymentDate: daysAgo(2),
        notes: 'Part payment against DEMO-INV-2026-03',
        recordedBy: fallbackRecorderId,
      },
      {
        paymentNumber: 'DEMO-PAY-003',
        customerId: c2._id,
        invoiceId: inv2!._id,
        orderId: o2!.order._id,
        amountPaise: o2!.totalPaise,
        type: PAYMENT_TYPE.PAYMENT,
        method: PAYMENT_METHOD.CHEQUE,
        reference: 'CHQ-550192',
        paymentDate: daysAgo(4),
        notes: 'Settled DEMO-INV-2026-02',
        recordedBy: fallbackRecorderId,
      },
    ]);

    const c1TotalBilled = inv1!.grandTotalPaise + inv3!.grandTotalPaise;
    const c1TotalPaid = pay1!.amountPaise + pay2!.amountPaise;

    await Promise.all([
      CustomerModel.updateOne(
        { _id: c1._id },
        {
          $set: {
            cachedTotalBilledPaise: c1TotalBilled,
            cachedTotalPaidPaise: c1TotalPaid,
            cachedOutstandingPaise: inv2Outstanding,
          },
        },
      ),
      CustomerModel.updateOne(
        { _id: c2._id },
        {
          $set: {
            cachedTotalBilledPaise: inv2!.grandTotalPaise,
            cachedTotalPaidPaise: pay3!.amountPaise,
            cachedOutstandingPaise: 0,
          },
        },
      ),
    ]);

    await CustomerLedgerModel.create([
      {
        customerId: c1._id,
        entryType: LEDGER_ENTRY_TYPE.INVOICE_DEBIT,
        refModel: 'Invoice',
        refId: inv1!._id,
        refNumber: inv1!.invoiceNumber,
        debitPaise: inv1!.grandTotalPaise,
        creditPaise: 0,
        runningBalancePaise: inv1!.grandTotalPaise,
        description: `Invoice ${inv1!.invoiceNumber} issued`,
        entryDate: daysAgo(11),
        recordedBy: fallbackRecorderId,
      },
      {
        customerId: c1._id,
        entryType: LEDGER_ENTRY_TYPE.PAYMENT_CREDIT,
        refModel: 'Payment',
        refId: pay1!._id,
        refNumber: pay1!.paymentNumber,
        debitPaise: 0,
        creditPaise: pay1!.amountPaise,
        runningBalancePaise: 0,
        description: 'Payment received via Bank Transfer',
        entryDate: daysAgo(9),
        recordedBy: fallbackRecorderId,
      },
      {
        customerId: c1._id,
        entryType: LEDGER_ENTRY_TYPE.INVOICE_DEBIT,
        refModel: 'Invoice',
        refId: inv3!._id,
        refNumber: inv3!.invoiceNumber,
        debitPaise: inv3!.grandTotalPaise,
        creditPaise: 0,
        runningBalancePaise: inv3!.grandTotalPaise,
        description: `Invoice ${inv3!.invoiceNumber} issued`,
        entryDate: daysAgo(4),
        recordedBy: fallbackRecorderId,
      },
      {
        customerId: c1._id,
        entryType: LEDGER_ENTRY_TYPE.PAYMENT_CREDIT,
        refModel: 'Payment',
        refId: pay2!._id,
        refNumber: pay2!.paymentNumber,
        debitPaise: 0,
        creditPaise: pay2!.amountPaise,
        runningBalancePaise: inv2Outstanding,
        description: 'Payment received via UPI',
        entryDate: daysAgo(2),
        recordedBy: fallbackRecorderId,
      },
      {
        customerId: c2._id,
        entryType: LEDGER_ENTRY_TYPE.INVOICE_DEBIT,
        refModel: 'Invoice',
        refId: inv2!._id,
        refNumber: inv2!.invoiceNumber,
        debitPaise: inv2!.grandTotalPaise,
        creditPaise: 0,
        runningBalancePaise: inv2!.grandTotalPaise,
        description: `Invoice ${inv2!.invoiceNumber} issued`,
        entryDate: daysAgo(7),
        recordedBy: fallbackRecorderId,
      },
      {
        customerId: c2._id,
        entryType: LEDGER_ENTRY_TYPE.PAYMENT_CREDIT,
        refModel: 'Payment',
        refId: pay3!._id,
        refNumber: pay3!.paymentNumber,
        debitPaise: 0,
        creditPaise: pay3!.amountPaise,
        runningBalancePaise: 0,
        description: 'Payment received via Cheque',
        entryDate: daysAgo(4),
        recordedBy: fallbackRecorderId,
      },
    ]);

    await NotificationModel.create([
      {
        recipientType: 'CUSTOMER',
        recipientId: c1._id,
        category: 'ORDER',
        channel: 'IN_APP',
        title: 'Order DEMO-ORD-1004 Dispatched',
        body: 'Your consignment has been dispatched via Kalaa Logistics.',
        data: { demo: 'true', url: '/customer/orders' },
      },
      {
        recipientType: 'CUSTOMER',
        recipientId: c1._id,
        category: 'PAYMENT',
        channel: 'IN_APP',
        title: 'Payment Received',
        body: `Receipt ${pay2!.paymentNumber} credited to your ledger.`,
        data: { demo: 'true', url: '/customer/payments' },
      },
    ]);

    return this.getStatus();
  }
}

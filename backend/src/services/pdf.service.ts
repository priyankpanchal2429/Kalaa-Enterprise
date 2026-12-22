import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { formatINR } from '@kalaa/shared';
import type { ICustomer, ICustomerLedger, IInvoice } from '../database/index.js';

interface SellerInfo {
  companyName: string;
  address?: string;
  mobile?: string;
  gstNumber?: string;
}

function renderSellerHeader(
  doc: PDFKit.PDFDocument,
  seller: SellerInfo,
  rightHeading: string,
  rightLines: string[],
): void {
  doc.font('Helvetica-Bold').fontSize(20).fillColor('#1D1D1F').text(seller.companyName, 48, 48);
  doc.font('Helvetica').fontSize(9).fillColor('#6E6E73');
  if (seller.address) doc.text(seller.address);
  if (seller.mobile) doc.text(`Phone: ${seller.mobile}`);
  if (seller.gstNumber) doc.text(`GSTIN: ${seller.gstNumber}`);

  doc.font('Helvetica-Bold').fontSize(18).fillColor('#0F1115').text(rightHeading, 340, 48, { align: 'right', width: 207 });
  doc.font('Helvetica').fontSize(9.5).fillColor('#1D1D1F');
  let y = 74;
  for (const line of rightLines) {
    doc.text(line, 340, y, { align: 'right', width: 207 });
    y += 15;
  }

  doc.moveTo(48, 138).lineTo(547, 138).strokeColor('#D2D2D7').lineWidth(0.75).stroke();
}

export function streamInvoicePdf(invoice: IInvoice, res: Response): void {
  const doc = new PDFDocument({ size: 'A4', margin: 48 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${invoice.invoiceNumber}.pdf"`,
  );

  doc.pipe(res);

  renderSellerHeader(doc, invoice.sellerSnapshot, 'TAX INVOICE', [
    `Invoice #: ${invoice.invoiceNumber}`,
    `Date: ${new Date(invoice.issuedAt).toLocaleDateString('en-IN')}`,
    `Status: ${invoice.status}`,
  ]);

  // Bill To
  doc.fontSize(9).fillColor('#6E6E73').text('BILL TO', 48, 154);
  doc
    .fontSize(11)
    .fillColor('#1D1D1F')
    .text(invoice.buyerSnapshot.companyName, 48, 168)
    .fontSize(9)
    .text(`${invoice.buyerSnapshot.name} (${invoice.buyerSnapshot.customerCode})`)
    .text(`Mobile: ${invoice.buyerSnapshot.mobile}`);
  if (invoice.buyerSnapshot.address) doc.text(invoice.buyerSnapshot.address);
  if (invoice.buyerSnapshot.gstNumber) doc.text(`GSTIN: ${invoice.buyerSnapshot.gstNumber}`);

  // Table Header
  let y = 248;
  doc.rect(48, y, 499, 24).fill('#F2F2F7');
  doc.fillColor('#1D1D1F').fontSize(9).font('Helvetica-Bold');
  doc.text('Item', 56, y + 7, { width: 210 });
  doc.text('Qty', 274, y + 7, { width: 65, align: 'right' });
  doc.text('Rate', 348, y + 7, { width: 90, align: 'right' });
  doc.text('Amount', 446, y + 7, { width: 93, align: 'right' });
  doc.font('Helvetica');

  y += 28;
  for (const line of invoice.lines) {
    if (y > 700) {
      doc.addPage();
      y = 48;
    }
    const label = line.variantLabel ? `${line.name} (${line.variantLabel})` : line.name;
    doc.fontSize(9.5).fillColor('#1D1D1F').text(label, 56, y, { width: 210 });
    doc.fontSize(8).fillColor('#6E6E73').text(line.sku, 56, y + 12, { width: 210 });
    doc
      .fontSize(9.5)
      .fillColor('#1D1D1F')
      .text(`${line.quantity} ${line.unit}`, 274, y, { width: 65, align: 'right' })
      .text(formatINR(line.unitPricePaise), 348, y, { width: 90, align: 'right' })
      .text(formatINR(line.lineTotalPaise), 446, y, { width: 93, align: 'right' });

    y += 30;
    doc.moveTo(48, y - 4).lineTo(547, y - 4).strokeColor('#E5E5EA').lineWidth(0.5).stroke();
  }

  // Totals
  y += 12;
  const printTotalRow = (label: string, value: string, bold = false, color = '#1D1D1F') => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 11 : 9.5).fillColor(color);
    doc.text(label, 330, y, { width: 110, align: 'right' });
    doc.text(value, 446, y, { width: 93, align: 'right' });
    y += bold ? 20 : 16;
  };

  printTotalRow('Subtotal', formatINR(invoice.subtotalPaise));
  if (invoice.gstPaise > 0) {
    printTotalRow(`GST (${(invoice.gstRateBps / 100).toFixed(2)}%)`, formatINR(invoice.gstPaise));
  }
  doc.moveTo(348, y).lineTo(547, y).strokeColor('#D2D2D7').lineWidth(0.75).stroke();
  y += 8;
  printTotalRow('Grand Total', formatINR(invoice.grandTotalPaise), true);
  printTotalRow('Amount Paid', formatINR(invoice.amountPaidPaise), false, '#248A3D');
  printTotalRow(
    'Outstanding',
    formatINR(invoice.outstandingPaise),
    true,
    invoice.outstandingPaise > 0 ? '#D70015' : '#248A3D',
  );

  if (invoice.notes) {
    y += 16;
    doc.font('Helvetica').fontSize(9).fillColor('#6E6E73').text(`Notes: ${invoice.notes}`, 48, y, { width: 499 });
  }

  doc
    .fontSize(8)
    .fillColor('#8E8E93')
    .text('This is a computer-generated invoice issued by Kalaa Enterprise.', 48, 760, {
      align: 'center',
      width: 499,
    });

  doc.end();
}

export function streamLedgerPdf(
  params: {
    seller: SellerInfo;
    customer: Pick<
      ICustomer,
      | 'customerCode'
      | 'name'
      | 'companyName'
      | 'mobile'
      | 'address'
      | 'gstNumber'
      | 'cachedTotalBilledPaise'
      | 'cachedTotalPaidPaise'
      | 'cachedOutstandingPaise'
    >;
    entries: ICustomerLedger[];
    dateRange?: { fromDate?: string; toDate?: string };
  },
  res: Response,
): void {
  const { seller, customer, entries, dateRange } = params;
  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  const safeCode = customer.customerCode.replace(/[^a-zA-Z0-9_-]/g, '');

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Ledger-${safeCode}.pdf"`,
  );

  doc.pipe(res);

  const periodText =
    dateRange?.fromDate || dateRange?.toDate
      ? `Period: ${dateRange.fromDate || 'Start'} to ${dateRange.toDate || 'Today'}`
      : 'Period: All Transactions';

  renderSellerHeader(doc, seller, 'LEDGER STATEMENT', [
    `Account: ${customer.customerCode}`,
    `Generated: ${new Date().toLocaleDateString('en-IN')}`,
    periodText,
  ]);

  // Customer block
  doc.font('Helvetica').fontSize(9).fillColor('#6E6E73').text('ACCOUNT HOLDER', 48, 152);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor('#1D1D1F')
    .text(customer.companyName, 48, 166)
    .font('Helvetica')
    .fontSize(9)
    .text(`${customer.name} · Mobile: ${customer.mobile}`);
  if (customer.address) doc.text(customer.address);
  if (customer.gstNumber) doc.text(`GSTIN: ${customer.gstNumber}`);

  // Summary strip
  const summaryY = 224;
  doc.roundedRect(48, summaryY, 499, 52, 8).fill('#F6F7F9');
  const colW = 166;
  const drawMetric = (idx: number, label: string, val: string, color = '#0F1115') => {
    const x = 48 + idx * colW + 14;
    doc.font('Helvetica').fontSize(8.5).fillColor('#6E6E73').text(label, x, summaryY + 11);
    doc.font('Helvetica-Bold').fontSize(12).fillColor(color).text(val, x, summaryY + 25);
  };
  drawMetric(0, 'TOTAL BILLED', formatINR(customer.cachedTotalBilledPaise));
  drawMetric(1, 'TOTAL PAID', formatINR(customer.cachedTotalPaidPaise), '#15803D');
  drawMetric(
    2,
    'OUTSTANDING DUE',
    formatINR(Math.max(0, customer.cachedOutstandingPaise)),
    customer.cachedOutstandingPaise > 0 ? '#DC2626' : '#0F1115',
  );

  // Table header
  const drawTableHeader = (yPos: number) => {
    doc.rect(48, yPos, 499, 22).fill('#0F1115');
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF');
    doc.text('Date', 54, yPos + 7, { width: 64 });
    doc.text('Reference', 120, yPos + 7, { width: 88 });
    doc.text('Description', 210, yPos + 7, { width: 150 });
    doc.text('Debit', 362, yPos + 7, { width: 60, align: 'right' });
    doc.text('Credit', 424, yPos + 7, { width: 58, align: 'right' });
    doc.text('Balance', 484, yPos + 7, { width: 58, align: 'right' });
    doc.font('Helvetica');
  };

  let y = summaryY + 68;
  drawTableHeader(y);
  y += 28;

  if (entries.length === 0) {
    doc.fontSize(9.5).fillColor('#6E6E73').text('No ledger entries found in this period.', 48, y + 10, {
      align: 'center',
      width: 499,
    });
  } else {
    for (const entry of entries) {
      if (y > 730) {
        doc.addPage();
        y = 48;
        drawTableHeader(y);
        y += 28;
      }
      doc.fontSize(8.5).fillColor('#1D1D1F');
      doc.text(new Date(entry.entryDate).toLocaleDateString('en-IN'), 54, y, { width: 64 });
      doc.text(String(entry.refNumber ?? ''), 120, y, { width: 88 });
      doc.text(String(entry.description ?? ''), 210, y, { width: 150, ellipsis: true, height: 14 });
      doc
        .fillColor(entry.debitPaise > 0 ? '#DC2626' : '#6E6E73')
        .text(entry.debitPaise > 0 ? formatINR(entry.debitPaise) : '-', 362, y, { width: 60, align: 'right' });
      doc
        .fillColor(entry.creditPaise > 0 ? '#15803D' : '#6E6E73')
        .text(entry.creditPaise > 0 ? formatINR(entry.creditPaise) : '-', 424, y, { width: 58, align: 'right' });
      doc
        .fillColor('#0F1115')
        .text(formatINR(entry.runningBalancePaise), 484, y, { width: 58, align: 'right' });

      y += 22;
      doc.moveTo(48, y - 4).lineTo(547, y - 4).strokeColor('#E5E5EA').lineWidth(0.5).stroke();
    }
  }

  doc
    .font('Helvetica')
    .fontSize(8)
    .fillColor('#8E8E93')
    .text(`Computer-generated statement from ${seller.companyName}.`, 48, 760, {
      align: 'center',
      width: 499,
    });

  doc.end();
}

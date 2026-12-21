import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { formatINR } from '@kalaa/shared';
import type { IInvoice } from '../database/index.js';

export function streamInvoicePdf(invoice: IInvoice, res: Response): void {
  const doc = new PDFDocument({ size: 'A4', margin: 48 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${invoice.invoiceNumber}.pdf"`,
  );

  doc.pipe(res);

  // Header
  doc.fontSize(20).fillColor('#1D1D1F').text(invoice.sellerSnapshot.companyName, 48, 48);
  doc.fontSize(9).fillColor('#6E6E73');
  if (invoice.sellerSnapshot.address) doc.text(invoice.sellerSnapshot.address);
  if (invoice.sellerSnapshot.mobile) doc.text(`Phone: ${invoice.sellerSnapshot.mobile}`);
  if (invoice.sellerSnapshot.gstNumber) doc.text(`GSTIN: ${invoice.sellerSnapshot.gstNumber}`);

  doc.fontSize(22).fillColor('#0062CE').text('TAX INVOICE', 380, 48, { align: 'right' });
  doc
    .fontSize(10)
    .fillColor('#1D1D1F')
    .text(`Invoice #: ${invoice.invoiceNumber}`, 380, 76, { align: 'right' })
    .text(`Date: ${new Date(invoice.issuedAt).toLocaleDateString('en-IN')}`, 380, 92, {
      align: 'right',
    })
    .text(`Status: ${invoice.status}`, 380, 108, { align: 'right' });

  doc.moveTo(48, 138).lineTo(547, 138).strokeColor('#D2D2D7').lineWidth(0.75).stroke();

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
  printTotalRow('Outstanding', formatINR(invoice.outstandingPaise), true, invoice.outstandingPaise > 0 ? '#D70015' : '#248A3D');

  if (invoice.notes) {
    y += 16;
    doc.font('Helvetica').fontSize(9).fillColor('#6E6E73').text(`Notes: ${invoice.notes}`, 48, y, { width: 499 });
  }

  doc
    .fontSize(8)
    .fillColor('#8E8E93')
    .text(
      'This is a computer-generated invoice issued by Kalaa Enterprise.',
      48,
      780,
      { align: 'center', width: 499 },
    );

  doc.end();
}

import { formatINR } from '@kalaa/shared';

export interface ClientPdfLedgerEntry {
  entryDate: string;
  refNumber: string;
  description: string;
  debitPaise: number;
  creditPaise: number;
  runningBalancePaise: number;
}

export interface ClientPdfStatementInput {
  sellerName?: string;
  customerCode: string;
  customerName: string;
  companyName: string;
  mobile: string;
  totalBilledPaise: number;
  totalPaidPaise: number;
  outstandingPaise: number;
  entries: ClientPdfLedgerEntry[];
  periodLabel?: string;
}

function toAsciiPdfText(text: string): string {
  return text
    .replaceAll('₹', 'Rs. ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replaceAll('\\', '\\\\')
    .replaceAll('(', '\\(')
    .replaceAll(')', '\\)');
}

function moneyPdf(paise: number): string {
  return toAsciiPdfText(formatINR(paise));
}

function drawText(
  lines: string[],
  font: 'F1' | 'F2',
  size: number,
  x: number,
  y: number,
  text: string,
  rgb = '0.06 0.07 0.08',
): void {
  lines.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x} ${y} Tm (${toAsciiPdfText(text)}) Tj ET`);
}

function drawRule(lines: string[], y: number, rgb = '0.85 0.86 0.88'): void {
  lines.push(`${rgb} RG 0.6 w 48 ${y} m 547 ${y} l S`);
}

/**
 * Generates a standards-compliant A4 PDF statement directly in the browser so Ledger Statement PDFs
 * download cleanly even offline or if a server PDF endpoint is temporarily unreachable.
 */
export function buildLedgerStatementPdfBlob(input: ClientPdfStatementInput): Blob {
  const seller = input.sellerName?.trim() || 'Kalaa Enterprise';
  const entries = input.entries;
  const pageStreams: string[] = [];

  const renderPageHeader = (cmds: string[], pageNum: number) => {
    drawText(cmds, 'F2', 18, 48, 792, seller);
    drawText(cmds, 'F2', 14, 385, 792, 'LEDGER STATEMENT');
    drawText(cmds, 'F1', 9, 385, 776, `Account: ${input.customerCode}`, '0.4 0.42 0.46');
    drawText(
      cmds,
      'F1',
      9,
      385,
      763,
      `Generated: ${new Date().toLocaleDateString('en-IN')} (Pg ${pageNum})`,
      '0.4 0.42 0.46',
    );
    drawRule(cmds, 748);

    drawText(cmds, 'F2', 11, 48, 728, input.companyName);
    drawText(cmds, 'F1', 9.5, 48, 714, `${input.customerName} | Mobile: ${input.mobile}`, '0.35 0.37 0.41');
    if (input.periodLabel) {
      drawText(cmds, 'F1', 9, 48, 700, `Period: ${input.periodLabel}`, '0.4 0.42 0.46');
    }

    // Summary box
    cmds.push('0.96 0.97 0.98 rg 48 644 499 44 re f');
    drawText(cmds, 'F1', 8, 62, 672, 'TOTAL BILLED', '0.4 0.42 0.46');
    drawText(cmds, 'F2', 11, 62, 655, moneyPdf(input.totalBilledPaise));
    drawText(cmds, 'F1', 8, 228, 672, 'TOTAL PAID', '0.4 0.42 0.46');
    drawText(cmds, 'F2', 11, 228, 655, moneyPdf(input.totalPaidPaise), '0.08 0.50 0.24');
    drawText(cmds, 'F1', 8, 394, 672, 'OUTSTANDING', '0.4 0.42 0.46');
    drawText(
      cmds,
      'F2',
      11,
      394,
      655,
      moneyPdf(Math.max(0, input.outstandingPaise)),
      input.outstandingPaise > 0 ? '0.82 0.14 0.14' : '0.06 0.07 0.08',
    );

    // Table header bar
    cmds.push('0.06 0.07 0.08 rg 48 612 499 20 re f');
    drawText(cmds, 'F2', 8.5, 54, 619, 'DATE', '1 1 1');
    drawText(cmds, 'F2', 8.5, 118, 619, 'REFERENCE', '1 1 1');
    drawText(cmds, 'F2', 8.5, 204, 619, 'DESCRIPTION', '1 1 1');
    drawText(cmds, 'F2', 8.5, 364, 619, 'DEBIT', '1 1 1');
    drawText(cmds, 'F2', 8.5, 428, 619, 'CREDIT', '1 1 1');
    drawText(cmds, 'F2', 8.5, 490, 619, 'BALANCE', '1 1 1');
  };

  let cmds: string[] = [];
  let pageNum = 1;
  renderPageHeader(cmds, pageNum);
  let y = 594;

  if (entries.length === 0) {
    drawText(cmds, 'F1', 9.5, 48, y, 'No ledger transactions recorded in this period.', '0.45 0.47 0.50');
  } else {
    for (const row of entries) {
      if (y < 70) {
        drawText(cmds, 'F1', 8, 48, 42, `Statement from ${seller}`, '0.5 0.52 0.55');
        pageStreams.push(cmds.join('\n'));
        pageNum += 1;
        cmds = [];
        renderPageHeader(cmds, pageNum);
        y = 594;
      }

      const dateStr = new Date(row.entryDate).toLocaleDateString('en-IN');
      const desc = row.description.length > 28 ? `${row.description.slice(0, 26)}..` : row.description;
      const ref = row.refNumber.length > 15 ? row.refNumber.slice(0, 15) : row.refNumber;

      drawText(cmds, 'F1', 8.5, 54, y, dateStr);
      drawText(cmds, 'F1', 8.5, 118, y, ref);
      drawText(cmds, 'F1', 8.5, 204, y, desc);
      drawText(
        cmds,
        'F1',
        8.5,
        364,
        y,
        row.debitPaise > 0 ? moneyPdf(row.debitPaise) : '-',
        row.debitPaise > 0 ? '0.82 0.14 0.14' : '0.45 0.47 0.50',
      );
      drawText(
        cmds,
        'F1',
        8.5,
        428,
        y,
        row.creditPaise > 0 ? moneyPdf(row.creditPaise) : '-',
        row.creditPaise > 0 ? '0.08 0.50 0.24' : '0.45 0.47 0.50',
      );
      drawText(cmds, 'F2', 8.5, 490, y, moneyPdf(row.runningBalancePaise));
      drawRule(cmds, y - 6, '0.91 0.92 0.94');
      y -= 20;
    }
  }

  drawText(cmds, 'F1', 8, 48, 42, `Computer-generated statement from ${seller}.`, '0.5 0.52 0.55');
  pageStreams.push(cmds.join('\n'));

  // Assemble PDF 1.4 objects with byte-accurate xref table
  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const pageObjIds = pageStreams.map((_, i) => 5 + i * 2);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`,
  );
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

  const encoder = new TextEncoder();
  for (let i = 0; i < pageStreams.length; i++) {
    const pageId = 5 + i * 2;
    const contentId = pageId + 1;
    const stream = pageStreams[i]!;
    const byteLen = encoder.encode(stream).length;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`,
    );
    objects.push(`${contentId} 0 obj\n<< /Length ${byteLen} >>\nstream\n${stream}\nendstream\nendobj\n`);
  }

  let pdfBody = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(pdfBody).length);
    pdfBody += obj;
  }

  const xrefOffset = encoder.encode(pdfBody).length;
  pdfBody += `xref\n0 ${objects.length + 1}\n`;
  pdfBody += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdfBody += `${String(offsets[i]!).padStart(10, '0')} 00000 n \n`;
  }
  pdfBody += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([encoder.encode(pdfBody)], { type: 'application/pdf' });
}

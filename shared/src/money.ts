/**
 * Integer paise money utilities — single source of truth.
 * Never use floating-point rupee arithmetic in database storage or business logic.
 */

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees)) {
    throw new Error('Invalid rupee amount');
  }
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Money value must be a safe integer in paise');
  }
  return paise / 100;
}

export function assertSafePaise(paise: number, field = 'amount'): number {
  if (!Number.isSafeInteger(paise)) {
    throw new Error(`${field} must be a safe integer in paise`);
  }
  return paise;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Format integer paise as Indian Rupees (e.g. ₹1,25,000.00). */
export function formatINR(paise: number, options?: { compact?: boolean }): string {
  const safe = Number.isFinite(paise) ? paise : 0;
  const rupees = safe / 100;
  return options?.compact ? inrCompactFormatter.format(rupees) : inrFormatter.format(rupees);
}

/** Calculate line total in paise safely (unitPricePaise * qty). */
export function calcLineTotalPaise(unitPricePaise: number, quantity: number): number {
  assertSafePaise(unitPricePaise, 'unitPricePaise');
  if (!Number.isFinite(quantity) || quantity < 0) {
    throw new Error('Quantity must be a non-negative finite number');
  }
  return Math.round(unitPricePaise * quantity);
}

/** Calculate GST in paise using basis points (e.g. 18% = 1800 bps). */
export function calcGstPaise(subtotalPaise: number, gstRateBps: number): number {
  assertSafePaise(subtotalPaise, 'subtotalPaise');
  if (!Number.isInteger(gstRateBps) || gstRateBps < 0 || gstRateBps > 5000) {
    throw new Error('Invalid GST rate in basis points');
  }
  return Math.round((subtotalPaise * gstRateBps) / 10000);
}

/** Calculate bounded percentage [0, 100]; returns 0 when total <= 0 so unbilled accounts never show 100%. */
export function calculateRatioPercent(part: number, total: number): number {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0 || part <= 0) {
    return 0;
  }
  return Math.min(100, Math.round((part / total) * 100));
}

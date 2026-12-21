import { describe, it, expect } from 'vitest';
import {
  rupeesToPaise,
  paiseToRupees,
  calcLineTotalPaise,
  calcGstPaise,
  calculateRatioPercent,
  formatINR,
  mobileSchema,
  passwordSchema,
  recordPaymentSchema,
  ORDER_STATUS_TRANSITIONS,
} from '@kalaa/shared';

describe('Financial integer paise utilities', () => {
  it('converts rupees to exact integer paise without float drift', () => {
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30);
    expect(paiseToRupees(125050)).toBe(1250.5);
  });

  it('calculates line totals and GST accurately in paise', () => {
    expect(calcLineTotalPaise(25050, 10)).toBe(250500);
    // 18% GST (1800 bps) on ₹1,000.00 (100000 paise) = ₹180.00 (18000 paise)
    expect(calcGstPaise(100000, 1800)).toBe(18000);
    // 5% GST (500 bps) on ₹25,000.00 = ₹1,250.00
    expect(calcGstPaise(2500000, 500)).toBe(125000);
  });

  it('formats Indian Rupee numbering properly', () => {
    expect(formatINR(12500000)).toBe('₹1,25,000.00');
    expect(formatINR(2500000, { compact: true })).toBe('₹25,000');
  });

  it('calculates bounded percentages without returning 100% for zero billing', () => {
    expect(calculateRatioPercent(0, 0)).toBe(0);
    expect(calculateRatioPercent(0, 1000)).toBe(0);
    expect(calculateRatioPercent(500, 1000)).toBe(50);
    expect(calculateRatioPercent(1500, 1000)).toBe(100);
    expect(calculateRatioPercent(-100, 1000)).toBe(0);
  });
});

describe('Security & input validation schemas', () => {
  it('normalizes valid Indian mobile numbers and rejects invalid ones', () => {
    expect(mobileSchema.parse('+91 98765-43210')).toBe('9876543210');
    expect(mobileSchema.parse('9876543210')).toBe('9876543210');
    expect(() => mobileSchema.parse('12345')).toThrow();
    expect(() => mobileSchema.parse('1234567890')).toThrow();
  });

  it('enforces strong password rules', () => {
    expect(passwordSchema.parse('Kalaa2026')).toBe('Kalaa2026');
    expect(() => passwordSchema.parse('short1')).toThrow();
    expect(() => passwordSchema.parse('onlyletters')).toThrow();
  });

  it('rejects non-positive or float payment amounts', () => {
    expect(() =>
      recordPaymentSchema.parse({
        customerId: '507f1f77bcf86cd799439011',
        amountPaise: -100,
        method: 'UPI',
        paymentDate: '2026-12-21',
      }),
    ).toThrow();
    expect(() =>
      recordPaymentSchema.parse({
        customerId: '507f1f77bcf86cd799439011',
        amountPaise: 100.5,
        method: 'UPI',
        paymentDate: '2026-12-21',
      }),
    ).toThrow();
  });

  it('prevents invalid backwards transitions on delivered/cancelled orders', () => {
    expect(ORDER_STATUS_TRANSITIONS.DELIVERED).toEqual([]);
    expect(ORDER_STATUS_TRANSITIONS.CANCELLED).toEqual([]);
    expect(ORDER_STATUS_TRANSITIONS.NEW_ORDER).toContain('CONFIRMED');
  });
});

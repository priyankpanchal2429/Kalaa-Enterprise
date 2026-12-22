import { Types } from 'mongoose';
import { AppError } from './AppError.js';

/** Escapes special regex metacharacters so user search input cannot cause ReDoS or Mongo regex syntax errors. */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Validates and converts a string parameter into a Mongo ObjectId, throwing a clean 400 AppError. */
export function parseObjectId(value: string | undefined, label = 'identifier'): Types.ObjectId {
  if (!value || !Types.ObjectId.isValid(value)) {
    throw AppError.badRequest(`Invalid ${label}`, undefined, 'INVALID_ID');
  }
  return new Types.ObjectId(value);
}

/** Parses YYYY-MM-DD in IST (+05:30) as inclusive start or end of day, validating syntax. */
export function parseIstDateBoundary(value: string | undefined, endOfDay: boolean): Date | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    throw AppError.badRequest('Date filter must use YYYY-MM-DD format', undefined, 'VALIDATION_ERROR');
  }
  const iso = `${trimmed}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}+05:30`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw AppError.badRequest('Invalid date value', undefined, 'VALIDATION_ERROR');
  }
  return parsed;
}

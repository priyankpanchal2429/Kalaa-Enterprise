import type { Request, Response, NextFunction } from 'express';
import type { ZodSchema } from 'zod';
import { AppError } from '../utils/AppError.js';

export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const field = issue?.path?.length ? `${issue.path.join('.')}: ` : '';
      return next(
        AppError.badRequest(
          issue ? `${field}${issue.message}` : 'Invalid request data',
          parsed.error.flatten().fieldErrors,
          'VALIDATION_ERROR',
        ),
      );
    }
    req.body = parsed.data;
    next();
  };
}

export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      return next(
        AppError.badRequest('Invalid URL parameter', parsed.error.flatten().fieldErrors, 'VALIDATION_ERROR'),
      );
    }
    next();
  };
}

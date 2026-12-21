import mongoose from 'mongoose';
import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.NODE_ENV === 'production' ? 'info' : 'debug',
  redact: [
    'req.headers.authorization',
    'req.headers.cookie',
    'password',
    'passwordHash',
    'refreshToken',
    'totpSecretEnc',
  ],
});

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  // Note: do NOT set global sanitizeFilter:true — it wraps trusted server-side
  // operators ($in, $gt, $or, $regex) in $eq and breaks queries with CastError.
  // Untrusted input is already stripped by sanitizeRequest middleware + Zod validation.
  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10000,
  });
  logger.info('MongoDB connected');
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
}

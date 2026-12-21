import { Types } from 'mongoose';
import { ActivityLogModel } from '../database/index.js';
import { logger } from '../database/connection.js';

export interface AuditInput {
  actorType: 'ADMIN' | 'CUSTOMER' | 'SYSTEM';
  actorId?: string;
  action: string;
  targetModel?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
}

export class AuditService {
  static async log(input: AuditInput): Promise<void> {
    try {
      await ActivityLogModel.create({
        actorType: input.actorType,
        actorId: input.actorId ? new Types.ObjectId(input.actorId) : undefined,
        action: input.action,
        targetModel: input.targetModel,
        targetId: input.targetId,
        metadata: input.metadata,
        ip: input.ip,
        userAgent: input.userAgent,
      });
    } catch (err) {
      logger.warn({ err, action: input.action }, 'Failed to write audit log');
    }
  }
}

import mongoose, { Schema, type Types } from 'mongoose';
import { CUSTOMER_STATUS, ROLES, type CustomerStatus, type Role } from '@kalaa/shared';

export interface IRefreshTokenEntry {
  sessionId: string;
  jtiHash: string;
  prevJtiHash?: string;
  deviceLabel?: string;
  userAgent?: string;
  ip?: string;
  lastActiveAt: Date;
  expiresAt: Date;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshTokenEntry>(
  {
    sessionId: { type: String, required: true },
    jtiHash: { type: String, required: true },
    prevJtiHash: { type: String },
    deviceLabel: { type: String },
    userAgent: { type: String },
    ip: { type: String },
    lastActiveAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

export interface IAdmin {
  _id: Types.ObjectId;
  name: string;
  username: string;
  passwordHash: string;
  role: Role;
  twoFactorEnabled: boolean;
  twoFactorSecretEnc?: string;
  isActive: boolean;
  lastLoginAt?: Date;
  refreshTokens: IRefreshTokenEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new Schema<IAdmin>(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: [ROLES.SUPER_ADMIN], default: ROLES.SUPER_ADMIN },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactorSecretEnc: { type: String, select: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    refreshTokens: { type: [refreshTokenSchema], default: [], select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.passwordHash;
        delete ret.twoFactorSecretEnc;
        delete ret.refreshTokens;
        return ret;
      },
    },
  },
);

export const AdminModel = mongoose.model<IAdmin>('Admin', adminSchema, 'admins');

export interface ICustomer {
  _id: Types.ObjectId;
  customerCode: string;
  name: string;
  companyName: string;
  mobile: string;
  passwordHash: string;
  address?: string;
  gstNumber?: string;
  status: CustomerStatus;
  isActive: boolean;
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  lastLoginAt?: Date;
  cachedTotalBilledPaise: number;
  cachedTotalPaidPaise: number;
  cachedOutstandingPaise: number;
  lastPaymentAt?: Date;
  refreshTokens: IRefreshTokenEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<ICustomer>(
  {
    customerCode: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    companyName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
    address: { type: String, trim: true, default: '' },
    gstNumber: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: Object.values(CUSTOMER_STATUS),
      default: CUSTOMER_STATUS.PENDING,
      index: true,
    },
    isActive: { type: Boolean, default: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
    approvedAt: { type: Date },
    lastLoginAt: { type: Date },
    cachedTotalBilledPaise: { type: Number, default: 0 },
    cachedTotalPaidPaise: { type: Number, default: 0 },
    cachedOutstandingPaise: { type: Number, default: 0, index: true },
    lastPaymentAt: { type: Date },
    refreshTokens: { type: [refreshTokenSchema], default: [], select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.passwordHash;
        delete ret.refreshTokens;
        return ret;
      },
    },
  },
);

customerSchema.index({ lastPaymentAt: 1, cachedOutstandingPaise: -1 });
customerSchema.index({ name: 'text', companyName: 'text', mobile: 'text', customerCode: 'text' });

export const CustomerModel = mongoose.model<ICustomer>('Customer', customerSchema, 'customers');

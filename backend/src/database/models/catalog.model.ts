import mongoose, { Schema, type Types } from 'mongoose';
import { PRODUCT_UNITS, type ProductUnit } from '@kalaa/shared';

export interface ICategory {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export const CategoryModel = mongoose.model<ICategory>('Category', categorySchema, 'categories');

export interface IProductVariant {
  _id: Types.ObjectId;
  label: string;
  sku: string;
  size?: string;
  sellingPricePaise: number;
  wholesalePricePaise: number;
  stockQty: number;
  minOrderQty: number;
  isActive: boolean;
}

export interface IProductImage {
  url: string;
  publicId: string;
  sortOrder: number;
}

export interface IProduct {
  _id: Types.ObjectId;
  name: string;
  categoryId: Types.ObjectId;
  description: string;
  brand: string;
  size: string;
  sku: string;
  sellingPricePaise: number;
  wholesalePricePaise: number;
  unit: ProductUnit;
  stockQty: number;
  minOrderQty: number;
  isAvailable: boolean;
  isActive: boolean;
  archivedAt?: Date;
  images: IProductImage[];
  variants: IProductVariant[];
  createdAt: Date;
  updatedAt: Date;
}

const productVariantSchema = new Schema<IProductVariant>(
  {
    label: { type: String, required: true, trim: true },
    sku: { type: String, required: true, trim: true },
    size: { type: String, trim: true, default: '' },
    sellingPricePaise: { type: Number, required: true, min: 0 },
    wholesalePricePaise: { type: Number, required: true, min: 0 },
    stockQty: { type: Number, default: 0, min: 0 },
    minOrderQty: { type: Number, default: 1, min: 1 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true },
);

const productImageSchema = new Schema<IProductImage>(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: false },
);

const productSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    description: { type: String, default: '' },
    brand: { type: String, default: '', trim: true },
    size: { type: String, default: '', trim: true },
    sku: { type: String, required: true, unique: true, trim: true },
    sellingPricePaise: { type: Number, required: true, min: 0 },
    wholesalePricePaise: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: PRODUCT_UNITS, required: true },
    stockQty: { type: Number, default: 0, min: 0 },
    minOrderQty: { type: Number, default: 1, min: 1 },
    isAvailable: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true, index: true },
    archivedAt: { type: Date },
    images: { type: [productImageSchema], default: [] },
    variants: { type: [productVariantSchema], default: [] },
  },
  { timestamps: true },
);

productSchema.index({ isActive: 1, categoryId: 1 });
productSchema.index({ isActive: 1, wholesalePricePaise: 1 });
productSchema.index({ isActive: 1, name: 1 });
productSchema.index({ name: 'text', description: 'text', brand: 'text', sku: 'text' });

export const ProductModel = mongoose.model<IProduct>('Product', productSchema, 'products');

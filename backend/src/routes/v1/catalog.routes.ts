import { Router } from 'express';
import {
  ROLES,
  categorySchema,
  createProductSchema,
  updateProductSchema,
} from '@kalaa/shared';
import { CategoryModel, ProductModel } from '../../database/index.js';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/rbac.js';
import { validateBody } from '../../middleware/validate.js';
import { hasValidImageMagicBytes, imageUpload } from '../../middleware/upload.js';
import { deleteCloudinaryImage, uploadImageBuffer } from '../../config/cloudinary.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { AppError } from '../../utils/AppError.js';
import { AuditService } from '../../services/audit.service.js';

export const catalogRouter = Router();

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/* ─── Categories ──────────────────────────────────────────────────────────── */

catalogRouter.get(
  '/categories',
  requireAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter = isAdmin && req.query.includeInactive === 'true' ? {} : { isActive: true };
    const categories = await CategoryModel.find(filter).sort({ sortOrder: 1, name: 1 }).lean();
    res.json({ success: true, data: categories });
  }),
);

catalogRouter.post(
  '/categories',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(categorySchema),
  asyncHandler(async (req, res) => {
    const slug = toSlug(req.body.name);
    const cat = await CategoryModel.create({ ...req.body, slug });
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'CATEGORY_CREATED',
      targetModel: 'Category',
      targetId: cat._id.toString(),
    });
    res.status(201).json({ success: true, data: cat });
  }),
);

catalogRouter.patch(
  '/categories/:id',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(categorySchema.partial()),
  asyncHandler(async (req, res) => {
    const patch = { ...req.body };
    if (patch.name) patch.slug = toSlug(patch.name);
    const cat = await CategoryModel.findByIdAndUpdate(req.params.id, { $set: patch }, { new: true });
    if (!cat) throw AppError.notFound('Category not found');
    res.json({ success: true, data: cat });
  }),
);

/* ─── Products ────────────────────────────────────────────────────────────── */

catalogRouter.get(
  '/products',
  requireAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = {};
    if (!isAdmin || req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (typeof req.query.categoryId === 'string' && req.query.categoryId) {
      filter.categoryId = req.query.categoryId;
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const q = req.query.q.trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { sku: { $regex: q, $options: 'i' } },
        { brand: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
      ];
    }

    let sort: Record<string, 1 | -1> = { createdAt: -1 };
    if (req.query.sort === 'price_asc') sort = { wholesalePricePaise: 1 };
    else if (req.query.sort === 'price_desc') sort = { wholesalePricePaise: -1 };
    else if (req.query.sort === 'name_asc') sort = { name: 1 };

    const products = await ProductModel.find(filter)
      .populate('categoryId', 'name slug')
      .sort(sort)
      .lean();

    res.json({ success: true, data: products });
  }),
);

catalogRouter.get(
  '/products/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = { _id: req.params.id };
    if (!isAdmin) filter.isActive = true;

    const product = await ProductModel.findOne(filter).populate('categoryId', 'name slug').lean();
    if (!product) throw AppError.notFound('Product not found');
    res.json({ success: true, data: product });
  }),
);

catalogRouter.post(
  '/products',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(createProductSchema),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.create(req.body);
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'PRODUCT_CREATED',
      targetModel: 'Product',
      targetId: product._id.toString(),
      metadata: { sku: product.sku, name: product.name },
    });
    res.status(201).json({ success: true, data: product });
  }),
);

catalogRouter.patch(
  '/products/:id',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(updateProductSchema),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true },
    );
    if (!product) throw AppError.notFound('Product not found');
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'PRODUCT_UPDATED',
      targetModel: 'Product',
      targetId: product._id.toString(),
    });
    res.json({ success: true, data: product });
  }),
);

catalogRouter.delete(
  '/products/:id',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    // Archive instead of hard deleting so order history stays intact
    const product = await ProductModel.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: false, isAvailable: false, archivedAt: new Date() } },
      { new: true },
    );
    if (!product) throw AppError.notFound('Product not found');
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'PRODUCT_ARCHIVED',
      targetModel: 'Product',
      targetId: product._id.toString(),
    });
    res.json({ success: true, message: 'Product archived', data: product });
  }),
);

catalogRouter.post(
  '/products/:id/images',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  imageUpload.array('images', 6),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw AppError.notFound('Product not found');

    const files = (req.files as Express.Multer.File[]) ?? [];
    if (files.length === 0) throw AppError.badRequest('Select at least one image');

    for (const f of files) {
      if (!hasValidImageMagicBytes(f.buffer)) {
        throw AppError.badRequest(`File "${f.originalname}" is not a valid image`);
      }
    }

    const uploaded = await Promise.all(
      files.map(async (f, idx) => {
        const result = await uploadImageBuffer(f.buffer, 'products');
        return { url: result.url, publicId: result.publicId, sortOrder: product.images.length + idx };
      }),
    );

    product.images.push(...uploaded);
    await product.save();
    res.status(201).json({ success: true, data: product.images });
  }),
);

catalogRouter.delete(
  '/products/:id/images/:publicId',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const publicId = decodeURIComponent(String(req.params.publicId ?? ''));
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw AppError.notFound('Product not found');

    product.images = product.images.filter((img) => img.publicId !== publicId);
    await product.save();
    await deleteCloudinaryImage(publicId);
    res.json({ success: true, data: product.images });
  }),
);

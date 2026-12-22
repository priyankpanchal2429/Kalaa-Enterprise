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
import { escapeRegex, parseObjectId } from '../../utils/validation.js';
import { AuditService } from '../../services/audit.service.js';

export const catalogRouter = Router();

const toSlug = (name: string) => {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `category-${Date.now().toString(36)}`;
};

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
    const catObjId = parseObjectId(String(req.params.id), 'category ID');
    const patch = { ...req.body };
    if (patch.name) patch.slug = toSlug(patch.name);
    const cat = await CategoryModel.findByIdAndUpdate(
      catObjId,
      { $set: patch },
      { new: true, runValidators: true },
    );
    if (!cat) throw AppError.notFound('Category not found');
    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'CATEGORY_UPDATED',
      targetModel: 'Category',
      targetId: cat._id.toString(),
    });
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
    if (!isAdmin) {
      const activeCats = await CategoryModel.find({ isActive: true }).select('_id').lean();
      const activeCatIds = activeCats.map((c) => c._id);
      if (typeof req.query.categoryId === 'string' && req.query.categoryId) {
        const requestedCat = parseObjectId(req.query.categoryId, 'category ID');
        if (!activeCatIds.some((id) => id.equals(requestedCat))) {
          res.json({ success: true, data: [] });
          return;
        }
        filter.categoryId = requestedCat;
      } else {
        filter.categoryId = { $in: activeCatIds };
      }
    } else if (typeof req.query.categoryId === 'string' && req.query.categoryId) {
      filter.categoryId = parseObjectId(req.query.categoryId, 'category ID');
    }

    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const q = escapeRegex(req.query.q.trim());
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
      .limit(300)
      .lean();

    res.json({ success: true, data: products });
  }),
);

catalogRouter.get(
  '/products/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const prodObjId = parseObjectId(String(req.params.id), 'product ID');
    const isAdmin = req.user!.role === ROLES.SUPER_ADMIN;
    const filter: Record<string, unknown> = { _id: prodObjId };
    if (!isAdmin) filter.isActive = true;

    const product = await ProductModel.findOne(filter).populate('categoryId', 'name slug isActive').lean();
    if (!product) throw AppError.notFound('Product not found');
    if (!isAdmin && !(product.categoryId as { isActive?: boolean } | null)?.isActive) {
      throw AppError.notFound('Product not found');
    }
    res.json({ success: true, data: product });
  }),
);

catalogRouter.post(
  '/products',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  validateBody(createProductSchema),
  asyncHandler(async (req, res) => {
    const catExists = await CategoryModel.exists({ _id: req.body.categoryId });
    if (!catExists) throw AppError.badRequest('Selected category does not exist');

    const variantSkus = new Set<string>();
    for (const v of req.body.variants ?? []) {
      const normalized = v.sku.trim().toUpperCase();
      if (variantSkus.has(normalized)) {
        throw AppError.badRequest(`Duplicate variant SKU: ${v.sku}`);
      }
      variantSkus.add(normalized);
    }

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
    const prodObjId = parseObjectId(String(req.params.id), 'product ID');
    if (req.body.categoryId) {
      const catExists = await CategoryModel.exists({ _id: req.body.categoryId });
      if (!catExists) throw AppError.badRequest('Selected category does not exist');
    }
    if (Array.isArray(req.body.variants)) {
      const variantSkus = new Set<string>();
      for (const v of req.body.variants) {
        const normalized = String(v.sku ?? '').trim().toUpperCase();
        if (variantSkus.has(normalized)) {
          throw AppError.badRequest(`Duplicate variant SKU: ${v.sku}`);
        }
        variantSkus.add(normalized);
      }
    }

    const product = await ProductModel.findByIdAndUpdate(
      prodObjId,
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
    const prodObjId = parseObjectId(String(req.params.id), 'product ID');
    // Archive instead of hard deleting so order history stays intact
    const product = await ProductModel.findByIdAndUpdate(
      prodObjId,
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
    const prodObjId = parseObjectId(String(req.params.id), 'product ID');
    const product = await ProductModel.findById(prodObjId);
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

    try {
      product.images.push(...uploaded);
      await product.save();
    } catch (err) {
      await Promise.all(uploaded.map((img) => deleteCloudinaryImage(img.publicId).catch(() => undefined)));
      throw err;
    }

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'PRODUCT_IMAGES_ADDED',
      targetModel: 'Product',
      targetId: product._id.toString(),
      metadata: { count: uploaded.length },
    });

    res.status(201).json({ success: true, data: product.images });
  }),
);

catalogRouter.delete(
  '/products/:id/images/:publicId',
  requireAuth,
  requireRole(ROLES.SUPER_ADMIN),
  asyncHandler(async (req, res) => {
    const prodObjId = parseObjectId(String(req.params.id), 'product ID');
    const publicId = decodeURIComponent(String(req.params.publicId ?? ''));
    const product = await ProductModel.findById(prodObjId);
    if (!product) throw AppError.notFound('Product not found');

    const hadImage = product.images.some((img) => img.publicId === publicId);
    if (!hadImage) throw AppError.notFound('Image not found on this product');

    product.images = product.images.filter((img) => img.publicId !== publicId);
    await product.save();
    await deleteCloudinaryImage(publicId);

    await AuditService.log({
      actorType: 'ADMIN',
      actorId: req.user!.sub,
      action: 'PRODUCT_IMAGE_REMOVED',
      targetModel: 'Product',
      targetId: product._id.toString(),
      metadata: { publicId },
    });

    res.json({ success: true, data: product.images });
  }),
);

import { INITIAL_CATALOG_SEED } from '@kalaa/shared';
import { connectDB, disconnectDB } from '../connection.js';
import { CategoryModel, ProductModel } from '../models/index.js';

const toSlug = (name: string) =>
  name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function main() {
  await connectDB();

  for (const item of INITIAL_CATALOG_SEED) {
    const slug = toSlug(item.category);
    const category = await CategoryModel.findOneAndUpdate(
      { slug },
      { $setOnInsert: { name: item.category, slug, isActive: true } },
      { upsert: true, new: true },
    );

    await ProductModel.findOneAndUpdate(
      { sku: item.sku },
      {
        $setOnInsert: {
          name: item.name,
          categoryId: category._id,
          sku: item.sku,
          unit: item.unit,
          sellingPricePaise: 0,
          wholesalePricePaise: 0,
          stockQty: 0,
          minOrderQty: 1,
          isAvailable: true,
          isActive: true,
          variants: (item.variants ?? []).map((v) => ({
            label: v.label,
            sku: v.sku,
            size: v.size ?? '',
            sellingPricePaise: 0,
            wholesalePricePaise: 0,
            stockQty: 0,
            minOrderQty: 1,
            isActive: true,
          })),
        },
      },
      { upsert: true },
    );
  }

  console.log(`Seeded ${INITIAL_CATALOG_SEED.length} catalog items (idempotent). Update prices in Admin Panel.`);
  await disconnectDB();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

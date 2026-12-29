import crypto from 'node:crypto';
import { query, pool } from '../../../config/db.js';

export interface ProductFilters {
  categorySlug?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  isFeatured?: boolean;
  placement?: string;
  style?: string;
  fabric?: string;
  color?: string;
  size?: string;
  tag?: string;
  inStock?: boolean;
  includeInactive?: boolean;
  sortBy?: 'featured' | 'price-asc' | 'price-desc' | 'newest';
  limit?: number;
  offset?: number;
}

const buildProductWhere = (filters: ProductFilters) => {
  const whereClauses: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (!filters.includeInactive) {
    whereClauses.push('p.is_active = true');
  }

  if (filters.categorySlug && filters.categorySlug !== 'all') {
    const slug = filters.categorySlug.trim().toLowerCase();
    if (slug === 'new-arrivals') {
      whereClauses.push(`LOWER(COALESCE(p.tag, '')) = 'new arrival'`);
    } else if (slug === 'bestsellers') {
      whereClauses.push(`LOWER(COALESCE(p.tag, '')) = 'bestseller'`);
    } else if (slug === 'sale') {
      whereClauses.push(`(LOWER(COALESCE(p.tag, '')) = 'sale' OR p.discount_percentage >= 40)`);
    } else if (slug === 'buy-3-at-2699') {
      whereClauses.push(`p.price <= 1800`);
    } else {
      whereClauses.push(`LOWER(c.slug) = LOWER($${paramIndex++})`);
      values.push(slug);
    }
  }

  if (filters.search) {
    whereClauses.push(
      `(LOWER(p.title) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(p.description, '')) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(p.fabric, '')) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(p.style, '')) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(p.color, '')) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(c.name, '')) LIKE LOWER($${paramIndex}))`
    );
    values.push(`%${filters.search.trim()}%`);
    paramIndex++;
  }

  if (filters.minPrice !== undefined) {
    whereClauses.push(`p.price >= $${paramIndex++}`);
    values.push(filters.minPrice);
  }

  if (filters.maxPrice !== undefined) {
    whereClauses.push(`p.price <= $${paramIndex++}`);
    values.push(filters.maxPrice);
  }

  if (filters.isFeatured !== undefined) {
    whereClauses.push(
      filters.isFeatured
        ? `(p.is_featured = true OR p.placements @> '["featured_grid"]'::jsonb)`
        : `(p.is_featured = false AND NOT (COALESCE(p.placements, '[]'::jsonb) @> '["featured_grid"]'::jsonb))`
    );
  }

  if (filters.placement) {
    whereClauses.push(`COALESCE(p.placements, '[]'::jsonb) @> $${paramIndex++}::jsonb`);
    values.push(JSON.stringify([filters.placement.trim()]));
  }

  if (filters.style) {
    whereClauses.push(`(LOWER(COALESCE(p.style, '')) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(p.fabric, '')) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(p.tag, '')) LIKE LOWER($${paramIndex}) OR LOWER(p.title) LIKE LOWER($${paramIndex}))`);
    values.push(`%${filters.style.trim()}%`);
    paramIndex++;
  }

  if (filters.fabric) {
    whereClauses.push(`LOWER(COALESCE(p.fabric, '')) LIKE LOWER($${paramIndex++})`);
    values.push(`%${filters.fabric.trim()}%`);
  }

  if (filters.color) {
    whereClauses.push(`LOWER(COALESCE(p.color, '')) LIKE LOWER($${paramIndex++})`);
    values.push(`%${filters.color.trim()}%`);
  }

  if (filters.tag) {
    whereClauses.push(`LOWER(COALESCE(p.tag, '')) = LOWER($${paramIndex++})`);
    values.push(filters.tag.trim());
  }

  if (filters.size) {
    whereClauses.push(
      `EXISTS (SELECT 1 FROM product_variants pv_sz WHERE pv_sz.product_id = p.id AND LOWER(pv_sz.size) = LOWER($${paramIndex++}) AND pv_sz.stock_quantity > 0)`
    );
    values.push(filters.size.trim());
  }

  if (filters.inStock) {
    whereClauses.push(
      `EXISTS (SELECT 1 FROM product_variants pv_st WHERE pv_st.product_id = p.id AND pv_st.stock_quantity > 0)`
    );
  }

  return {
    whereSql: whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '',
    values,
    paramIndex,
  };
};

export const countProducts = async (filters: ProductFilters = {}): Promise<number> => {
  const { whereSql, values } = buildProductWhere(filters);
  const res = await query(
    `SELECT COUNT(p.id)::int as cnt FROM products p LEFT JOIN categories c ON c.id = p.category_id ${whereSql}`,
    values
  );
  return Number(res.rows[0]?.cnt || 0);
};

export const getAllProducts = async (filters: ProductFilters = {}) => {
  const { whereSql, values, paramIndex: initialIndex } = buildProductWhere(filters);
  let paramIndex = initialIndex;

  let orderBy = 'p.created_at DESC';
  if (filters.sortBy === 'featured') orderBy = 'p.is_featured DESC, p.created_at DESC';
  if (filters.sortBy === 'price-asc') orderBy = 'p.price ASC';
  if (filters.sortBy === 'price-desc') orderBy = 'p.price DESC';
  if (filters.sortBy === 'newest') orderBy = 'p.created_at DESC';

  let limitSql = '';
  if (filters.limit !== undefined) {
    limitSql = `LIMIT $${paramIndex++}`;
    values.push(filters.limit);
  }
  let offsetSql = '';
  if (filters.offset !== undefined) {
    offsetSql = `OFFSET $${paramIndex++}`;
    values.push(filters.offset);
  }

  const sql = `
    SELECT 
      p.*,
      c.name as category_name,
      c.slug as category_slug,
      COALESCE(img.images, '[]'::json) as images,
      COALESCE(var.sizes, '[]'::json) as sizes,
      COALESCE(var.variants, '[]'::json) as variants,
      COALESCE(var.total_stock, 0)::int as total_stock
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN LATERAL (
      SELECT json_agg(pi.image_url ORDER BY pi.display_order ASC, pi.id ASC) as images
      FROM product_images pi
      WHERE pi.product_id = p.id
    ) img ON true
    LEFT JOIN LATERAL (
      SELECT 
        json_agg(pv.size ORDER BY pv.id ASC) as sizes,
        json_agg(
          jsonb_build_object('id', pv.id, 'size', pv.size, 'stock', pv.stock_quantity, 'sku', pv.sku)
          ORDER BY pv.id ASC
        ) as variants,
        SUM(pv.stock_quantity) as total_stock
      FROM product_variants pv
      WHERE pv.product_id = p.id
    ) var ON true
    ${whereSql}
    ORDER BY ${orderBy}
    ${limitSql} ${offsetSql}
  `;

  const result = await query(sql, values);
  return result.rows;
};

export const getProductBySlug = async (slug: string, includeInactive = false) => {
  const activeFilter = includeInactive ? '' : 'AND p.is_active = true';
  const sql = `
    SELECT 
      p.*,
      c.name as category_name,
      c.slug as category_slug,
      COALESCE(img.image_objects, '[]'::json) as image_objects,
      COALESCE(img.images, '[]'::json) as images,
      COALESCE(var.variants, '[]'::json) as variants,
      COALESCE(var.sizes, '[]'::json) as sizes,
      COALESCE(var.total_stock, 0)::int as total_stock
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN LATERAL (
      SELECT 
        json_agg(jsonb_build_object('url', pi.image_url, 'order', pi.display_order) ORDER BY pi.display_order ASC, pi.id ASC) as image_objects,
        json_agg(pi.image_url ORDER BY pi.display_order ASC, pi.id ASC) as images
      FROM product_images pi
      WHERE pi.product_id = p.id
    ) img ON true
    LEFT JOIN LATERAL (
      SELECT 
        json_agg(jsonb_build_object('id', pv.id, 'size', pv.size, 'stock', pv.stock_quantity, 'sku', pv.sku) ORDER BY pv.id ASC) as variants,
        json_agg(pv.size ORDER BY pv.id ASC) as sizes,
        SUM(pv.stock_quantity) as total_stock
      FROM product_variants pv
      WHERE pv.product_id = p.id
    ) var ON true
    WHERE LOWER(p.slug) = LOWER($1) ${activeFilter}
    LIMIT 1
  `;
  const result = await query(sql, [slug.trim()]);
  return result.rows[0];
};

export const getProductById = async (id: string) => {
  const sql = `
    SELECT 
      p.*,
      c.name as category_name,
      c.slug as category_slug,
      COALESCE(img.images, '[]'::json) as images,
      COALESCE(var.variants, '[]'::json) as variants
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN LATERAL (
      SELECT json_agg(pi.image_url ORDER BY pi.display_order ASC, pi.id ASC) as images
      FROM product_images pi
      WHERE pi.product_id = p.id
    ) img ON true
    LEFT JOIN LATERAL (
      SELECT json_agg(jsonb_build_object('id', pv.id, 'size', pv.size, 'stock', pv.stock_quantity, 'sku', pv.sku) ORDER BY pv.id ASC) as variants
      FROM product_variants pv
      WHERE pv.product_id = p.id
    ) var ON true
    WHERE p.id = $1
    LIMIT 1
  `;
  const result = await query(sql, [id]);
  return result.rows[0];
};

const makeSku = (slug: string, size: string) => {
  const prefix = slug.replace(/[^a-zA-Z0-9]/g, '').substring(0, 8).toUpperCase() || 'AMB';
  const sizeCode = size.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'STD';
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${sizeCode}-${rand}`;
};

export const createProduct = async (
  productData: any,
  images: string[] = [],
  sizes: { size: string; stock: number; sku?: string }[] = []
) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertProductSql = `
      INSERT INTO products (
        title, slug, category_id, price, original_price, discount_percentage,
        tag, description, material_and_care, shipping_and_returns,
        fabric, style, color, placements, is_featured, is_active
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, $15, $16)
      RETURNING *
    `;

    const placementsArr: string[] = Array.isArray(productData.placements)
      ? Array.from(new Set(productData.placements.map((p: unknown) => String(p).trim()).filter(Boolean)))
      : Boolean(productData.is_featured)
        ? ['featured_grid']
        : [];
    const isFeaturedSynced = Boolean(productData.is_featured) || placementsArr.includes('featured_grid');
    if (isFeaturedSynced && !placementsArr.includes('featured_grid')) {
      placementsArr.push('featured_grid');
    }

    const cleanSlug = productData.slug.trim().toLowerCase();
    const productRes = await client.query(insertProductSql, [
      productData.title.trim(),
      cleanSlug,
      productData.category_id || null,
      productData.price,
      productData.original_price ?? null,
      productData.discount_percentage ?? 0,
      productData.tag || null,
      productData.description || null,
      productData.material_and_care || null,
      productData.shipping_and_returns || null,
      productData.fabric || null,
      productData.style || null,
      productData.color || null,
      JSON.stringify(placementsArr),
      isFeaturedSynced,
      productData.is_active !== undefined ? Boolean(productData.is_active) : true,
    ]);

    const createdProduct = productRes.rows[0];

    for (let i = 0; i < images.length; i++) {
      const url = typeof images[i] === 'string' ? images[i].trim() : '';
      if (!url) continue;
      await client.query(
        `INSERT INTO product_images (product_id, image_url, display_order) VALUES ($1, $2, $3)`,
        [createdProduct.id, url, i + 1]
      );
    }

    for (const v of sizes) {
      const sizeLabel = String(v.size || '').trim();
      if (!sizeLabel) continue;
      const stockQty = Number.isInteger(Number(v.stock)) && Number(v.stock) >= 0 ? Number(v.stock) : 10;
      const customSku = typeof v.sku === 'string' && v.sku.trim() ? v.sku.trim().toUpperCase() : makeSku(cleanSlug, sizeLabel);
      await client.query(
        `INSERT INTO product_variants (product_id, size, stock_quantity, sku) VALUES ($1, $2, $3, $4)`,
        [createdProduct.id, sizeLabel, stockQty, customSku]
      );
    }

    await client.query('COMMIT');
    return await getProductById(createdProduct.id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const updateProduct = async (id: string, productData: any) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingRes = await client.query(`SELECT * FROM products WHERE id = $1 FOR UPDATE`, [id]);
    const existing = existingRes.rows[0];
    if (!existing) {
      await client.query('ROLLBACK');
      return null;
    }

    const nextSlug =
      typeof productData.slug === 'string' && productData.slug.trim()
        ? productData.slug.trim().toLowerCase()
        : existing.slug;

    const strOrExisting = (key: string) =>
      key in productData
        ? (typeof productData[key] === 'string' && productData[key].trim() !== '' ? productData[key].trim() : null)
        : existing[key];

    const nextPlacements: string[] = Array.isArray(productData.placements)
      ? Array.from(new Set(productData.placements.map((p: unknown) => String(p).trim()).filter(Boolean)))
      : Array.isArray(existing.placements)
        ? existing.placements.map(String)
        : [];
    const nextIsFeatured =
      'placements' in productData
        ? nextPlacements.includes('featured_grid')
        : 'is_featured' in productData
          ? Boolean(productData.is_featured)
          : Boolean(existing.is_featured);
    if (nextIsFeatured && !nextPlacements.includes('featured_grid')) {
      nextPlacements.push('featured_grid');
    }

    const sql = `
      UPDATE products
      SET 
        title = $2,
        slug = $3,
        category_id = $4,
        price = $5,
        original_price = $6,
        discount_percentage = $7,
        tag = $8,
        description = $9,
        material_and_care = $10,
        shipping_and_returns = $11,
        fabric = $12,
        style = $13,
        color = $14,
        placements = $15::jsonb,
        is_featured = $16,
        is_active = $17
      WHERE id = $1
      RETURNING *
    `;

    await client.query(sql, [
      id,
      'title' in productData && typeof productData.title === 'string' && productData.title.trim()
        ? productData.title.trim()
        : existing.title,
      nextSlug,
      'category_id' in productData ? (productData.category_id || null) : existing.category_id,
      'price' in productData && productData.price !== undefined ? productData.price : existing.price,
      'original_price' in productData ? (productData.original_price ?? null) : existing.original_price,
      'discount_percentage' in productData && productData.discount_percentage !== undefined
        ? productData.discount_percentage
        : existing.discount_percentage,
      strOrExisting('tag'),
      strOrExisting('description'),
      strOrExisting('material_and_care'),
      strOrExisting('shipping_and_returns'),
      strOrExisting('fabric'),
      strOrExisting('style'),
      strOrExisting('color'),
      JSON.stringify(nextPlacements),
      nextIsFeatured,
      'is_active' in productData ? Boolean(productData.is_active) : existing.is_active,
    ]);

    if (Array.isArray(productData.images)) {
      await client.query(`DELETE FROM product_images WHERE product_id = $1`, [id]);
      for (let i = 0; i < productData.images.length; i++) {
        const url = typeof productData.images[i] === 'string' ? productData.images[i].trim() : '';
        if (!url) continue;
        await client.query(
          `INSERT INTO product_images (product_id, image_url, display_order) VALUES ($1, $2, $3)`,
          [id, url, i + 1]
        );
      }
    }

    if (Array.isArray(productData.sizes)) {
      const existingVariantsRes = await client.query(
        `SELECT id, size FROM product_variants WHERE product_id = $1`,
        [id]
      );
      const existingBySize = new Map<string, string>();
      for (const row of existingVariantsRes.rows) {
        existingBySize.set(String(row.size).trim().toLowerCase(), row.id);
      }

      const incomingSizes = new Set<string>();
      for (const v of productData.sizes) {
        const sizeLabel = String(v.size || '').trim();
        if (!sizeLabel) continue;
        const sizeKey = sizeLabel.toLowerCase();
        incomingSizes.add(sizeKey);
        const stockQty = Number.isInteger(Number(v.stock)) && Number(v.stock) >= 0 ? Number(v.stock) : 0;

        const existingVariantId = existingBySize.get(sizeKey);
        const customSku = typeof v.sku === 'string' && v.sku.trim() ? v.sku.trim().toUpperCase() : undefined;
        if (existingVariantId) {
          await client.query(
            `UPDATE product_variants SET stock_quantity = $2, size = $3, sku = COALESCE($4, sku) WHERE id = $1`,
            [existingVariantId, stockQty, sizeLabel, customSku || null]
          );
        } else {
          await client.query(
            `INSERT INTO product_variants (product_id, size, stock_quantity, sku) VALUES ($1, $2, $3, $4)`,
            [id, sizeLabel, stockQty, customSku || makeSku(nextSlug, sizeLabel)]
          );
        }
      }

      for (const [sizeKey, variantId] of existingBySize.entries()) {
        if (!incomingSizes.has(sizeKey)) {
          await client.query(`DELETE FROM product_variants WHERE id = $1`, [variantId]);
        }
      }
    }

    await client.query('COMMIT');
    return await getProductById(id);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const deleteProduct = async (id: string, forceHard = false) => {
  if (!forceHard) {
    const refRes = await query(`SELECT COUNT(*)::int AS cnt FROM order_items WHERE product_id = $1`, [id]);
    if (Number(refRes.rows[0]?.cnt || 0) > 0) {
      const archived = await query(
        `UPDATE products SET is_active = false WHERE id = $1 RETURNING id, is_active`,
        [id]
      );
      return archived.rows[0] ? { ...archived.rows[0], softDeleted: true } : null;
    }
  }
  const sql = `DELETE FROM products WHERE id = $1 RETURNING id`;
  const result = await query(sql, [id]);
  return result.rows[0];
};

export const bulkUpdateProducts = async (ids: string[], action: 'activate' | 'deactivate' | 'delete') => {
  if (action === 'activate' || action === 'deactivate') {
    const active = action === 'activate';
    const res = await query(
      `UPDATE products SET is_active = $2 WHERE id = ANY($1::uuid[]) RETURNING id`,
      [ids, active]
    );
    return { updatedCount: res.rowCount || 0 };
  }
  let affected = 0;
  for (const id of ids) {
    const r = await deleteProduct(id, false);
    if (r) affected++;
  }
  return { updatedCount: affected };
};

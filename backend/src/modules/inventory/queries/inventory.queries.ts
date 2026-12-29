import { pool, query } from '../../../config/db.js';

export const getInventoryList = async (lowStockOnly = false, includeInactive = false) => {
  const where: string[] = [];
  if (!includeInactive) {
    where.push('p.is_active = true');
  }
  if (lowStockOnly) {
    where.push('pv.stock_quantity <= 5');
  }
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

  const sql = `
    SELECT 
      pv.id as variant_id,
      pv.sku,
      pv.size,
      pv.stock_quantity,
      p.id as product_id,
      p.title as product_title,
      p.slug as product_slug,
      p.price as product_price,
      p.is_active as product_active,
      c.name as category_name,
      (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY display_order ASC LIMIT 1) as product_image
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    ${whereSql}
    ORDER BY pv.stock_quantity ASC, p.title ASC
  `;

  const result = await query(sql);
  return result.rows;
};

export const updateVariantStock = async (
  variantId: string,
  stockQuantity: number,
  options?: { sku?: string; reason?: string; changedBy?: string }
) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const curRes = await client.query(`SELECT * FROM product_variants WHERE id = $1 FOR UPDATE`, [variantId]);
    const current = curRes.rows[0];
    if (!current) {
      await client.query('ROLLBACK');
      return null;
    }

    const nextSku = typeof options?.sku === 'string' && options.sku.trim()
      ? options.sku.trim().toUpperCase()
      : current.sku;

    const updRes = await client.query(
      `UPDATE product_variants SET stock_quantity = $2, sku = $3 WHERE id = $1 RETURNING *`,
      [variantId, stockQuantity, nextSku]
    );

    const prevStock = Number(current.stock_quantity);
    if (prevStock !== stockQuantity) {
      await client.query(
        `INSERT INTO inventory_logs (variant_id, product_id, previous_stock, new_stock, delta, reason, changed_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          variantId,
          current.product_id,
          prevStock,
          stockQuantity,
          stockQuantity - prevStock,
          options?.reason || 'admin_adjustment',
          options?.changedBy || 'admin',
        ]
      );
    }

    await client.query('COMMIT');
    return updRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const getInventoryLogs = async (limit = 100) => {
  const sql = `
    SELECT
      il.*,
      pv.size,
      pv.sku,
      p.title as product_title
    FROM inventory_logs il
    LEFT JOIN product_variants pv ON pv.id = il.variant_id
    LEFT JOIN products p ON p.id = il.product_id
    ORDER BY il.created_at DESC
    LIMIT $1
  `;
  const res = await query(sql, [limit]);
  return res.rows;
};

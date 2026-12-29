import { query } from '../../../config/db.js';

export const getAllCoupons = async () => {
  const sql = `SELECT * FROM coupons ORDER BY COALESCE(created_at, NOW()) DESC, code ASC`;
  const result = await query(sql);
  return result.rows;
};

export const findCouponById = async (id: string) => {
  const result = await query(`SELECT * FROM coupons WHERE id = $1 LIMIT 1`, [id]);
  return result.rows[0];
};

export const findCouponByCode = async (code: string) => {
  const sql = `
    SELECT * FROM coupons 
    WHERE UPPER(code) = UPPER($1)
    LIMIT 1
  `;
  const result = await query(sql, [code.trim().toUpperCase()]);
  return result.rows[0];
};

export const createCoupon = async (data: {
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_value?: number;
  max_discount_amount?: number | null;
  usage_limit?: number | null;
  starts_at?: string | null;
  expires_at?: string | null;
}) => {
  const sql = `
    INSERT INTO coupons (code, discount_type, discount_value, min_order_value, max_discount_amount, usage_limit, starts_at, expires_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *
  `;
  const result = await query(sql, [
    data.code.trim().toUpperCase(),
    data.discount_type,
    data.discount_value,
    data.min_order_value ?? 0,
    data.max_discount_amount ?? null,
    data.usage_limit ?? null,
    data.starts_at ?? null,
    data.expires_at ?? null,
  ]);
  return result.rows[0];
};

export const updateCoupon = async (
  id: string,
  data: {
    code?: string;
    discount_type?: 'percentage' | 'fixed';
    discount_value?: number;
    min_order_value?: number;
    max_discount_amount?: number | null;
    usage_limit?: number | null;
    starts_at?: string | null;
    expires_at?: string | null;
    is_active?: boolean;
  }
) => {
  const existing = await findCouponById(id);
  if (!existing) return null;

  const sql = `
    UPDATE coupons
    SET
      code = $2,
      discount_type = $3,
      discount_value = $4,
      min_order_value = $5,
      max_discount_amount = $6,
      usage_limit = $7,
      starts_at = $8,
      expires_at = $9,
      is_active = $10
    WHERE id = $1
    RETURNING *
  `;
  const result = await query(sql, [
    id,
    data.code ? data.code.trim().toUpperCase() : existing.code,
    data.discount_type ?? existing.discount_type,
    data.discount_value ?? existing.discount_value,
    'min_order_value' in data ? (data.min_order_value ?? 0) : existing.min_order_value,
    'max_discount_amount' in data ? (data.max_discount_amount ?? null) : existing.max_discount_amount,
    'usage_limit' in data ? (data.usage_limit ?? null) : existing.usage_limit,
    'starts_at' in data ? (data.starts_at ?? null) : existing.starts_at,
    'expires_at' in data ? (data.expires_at ?? null) : existing.expires_at,
    'is_active' in data ? Boolean(data.is_active) : existing.is_active,
  ]);
  return result.rows[0];
};

export const toggleCouponStatus = async (id: string, is_active: boolean) => {
  const sql = `
    UPDATE coupons 
    SET is_active = $2
    WHERE id = $1
    RETURNING *
  `;
  const result = await query(sql, [id, is_active]);
  return result.rows[0];
};

export const deleteCoupon = async (id: string) => {
  const sql = `DELETE FROM coupons WHERE id = $1 RETURNING id`;
  const result = await query(sql, [id]);
  return result.rows[0];
};

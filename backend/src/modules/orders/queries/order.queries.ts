import crypto from 'node:crypto';
import { PoolClient } from 'pg';
import { query, pool } from '../../../config/db.js';
import { isValidUuid } from '../../../utils/validation.js';

export class OrderValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface OrderItemInput {
  id?: string;
  product_id?: string;
  size: string;
  quantity: number;
}

interface VerifiedLineItem {
  productId: string;
  variantId: string;
  title: string;
  image: string | null;
  size: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderQuote {
  items: VerifiedLineItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  couponCode: string | null;
}

const DEFAULT_FREE_SHIPPING_THRESHOLD = 2000;
const DEFAULT_STANDARD_SHIPPING_FEE = 150;

const getShippingConfig = async (client: PoolClient) => {
  try {
    const res = await client.query(`SELECT data FROM site_sections WHERE key = 'shipping_policy' LIMIT 1`);
    const data = res.rows[0]?.data || {};
    const threshold = Number(data.free_shipping_threshold);
    const fee = Number(data.standard_shipping_fee);
    return {
      freeThreshold: Number.isFinite(threshold) && threshold >= 0 ? threshold : DEFAULT_FREE_SHIPPING_THRESHOLD,
      standardFee: Number.isFinite(fee) && fee >= 0 ? fee : DEFAULT_STANDARD_SHIPPING_FEE,
    };
  } catch {
    return {
      freeThreshold: DEFAULT_FREE_SHIPPING_THRESHOLD,
      standardFee: DEFAULT_STANDARD_SHIPPING_FEE,
    };
  }
};

export const computeOrderQuote = async (
  client: PoolClient,
  rawItems: OrderItemInput[],
  couponCode?: string,
  lockRows = false
): Promise<OrderQuote> => {
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > 50) {
    throw new OrderValidationError('Order must contain between 1 and 50 line items', 400);
  }

  const merged = new Map<string, { productId: string; size: string; quantity: number }>();
  for (const item of rawItems) {
    const productId = String(item?.product_id || item?.id || '').trim();
    const size = String(item?.size || '').trim();
    const qty = Number(item?.quantity);

    if (!isValidUuid(productId)) {
      throw new OrderValidationError('Each item must include a valid product ID', 400);
    }
    if (!size || size.length > 20) {
      throw new OrderValidationError('Each item must include a valid size', 400);
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw new OrderValidationError('Item quantity must be a whole number between 1 and 50', 400);
    }

    const key = `${productId}:${size.toLowerCase()}`;
    const prev = merged.get(key);
    if (prev) {
      prev.quantity += qty;
    } else {
      merged.set(key, { productId, size, quantity: qty });
    }
  }

  const verifiedItems: VerifiedLineItem[] = [];
  let subtotal = 0;

  for (const entry of merged.values()) {
    const lockClause = lockRows ? 'FOR UPDATE OF pv' : '';
    const res = await client.query(
      `
      SELECT 
        p.id as product_id,
        p.title,
        p.price,
        p.is_active,
        pv.id as variant_id,
        pv.size as variant_size,
        pv.stock_quantity,
        (SELECT image_url FROM product_images WHERE product_id = p.id ORDER BY display_order ASC, id ASC LIMIT 1) as image
      FROM products p
      JOIN product_variants pv ON pv.product_id = p.id AND LOWER(pv.size) = LOWER($2)
      WHERE p.id = $1
      LIMIT 1
      ${lockClause}
      `,
      [entry.productId, entry.size]
    );

    const row = res.rows[0];
    if (!row || !row.is_active) {
      throw new OrderValidationError('One or more products in your bag are no longer available', 400);
    }
    if (row.stock_quantity < entry.quantity) {
      throw new OrderValidationError(
        row.stock_quantity <= 0
          ? `${row.title} (Size ${row.variant_size}) is out of stock`
          : `Only ${row.stock_quantity} left in stock for ${row.title} (Size ${row.variant_size})`,
        409
      );
    }

    const unitPrice = Number(row.price);
    subtotal += unitPrice * entry.quantity;
    verifiedItems.push({
      productId: row.product_id,
      variantId: row.variant_id,
      title: row.title,
      image: row.image || null,
      size: row.variant_size,
      quantity: entry.quantity,
      unitPrice,
    });
  }

  subtotal = Math.round(subtotal * 100) / 100;
  let discount = 0;
  let appliedCoupon: string | null = null;

  if (typeof couponCode === 'string' && couponCode.trim() !== '') {
    const code = couponCode.trim().toUpperCase();
    const couponRes = await client.query(
      `SELECT * FROM coupons WHERE UPPER(code) = $1 LIMIT 1 ${lockRows ? 'FOR UPDATE' : ''}`,
      [code]
    );
    const coupon = couponRes.rows[0];
    if (!coupon) {
      throw new OrderValidationError('Invalid coupon code', 400);
    }
    if (!coupon.is_active) {
      throw new OrderValidationError('This coupon is no longer active', 400);
    }
    if (coupon.starts_at && new Date(coupon.starts_at) > new Date()) {
      throw new OrderValidationError('This coupon is not active yet', 400);
    }
    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      throw new OrderValidationError('This coupon has expired', 400);
    }
    if (coupon.usage_limit !== null && coupon.times_used >= coupon.usage_limit) {
      throw new OrderValidationError('This coupon usage limit has been reached', 400);
    }
    const minOrder = parseFloat(coupon.min_order_value || '0');
    if (subtotal < minOrder) {
      throw new OrderValidationError(
        `Minimum order value for coupon ${coupon.code} is ₹${minOrder.toLocaleString('en-IN')}`,
        400
      );
    }

    const discountVal = parseFloat(coupon.discount_value);
    if (coupon.discount_type === 'percentage') {
      discount = Math.round((subtotal * discountVal) / 100);
      if (coupon.max_discount_amount !== null && coupon.max_discount_amount !== undefined) {
        const cap = parseFloat(coupon.max_discount_amount);
        if (Number.isFinite(cap) && cap > 0) {
          discount = Math.min(discount, cap);
        }
      }
    } else {
      discount = Math.min(discountVal, subtotal);
    }
    discount = Math.min(discount, subtotal);
    appliedCoupon = coupon.code;
  }

  const shippingCfg = await getShippingConfig(client);
  const shippingFee = subtotal >= shippingCfg.freeThreshold || subtotal === 0 ? 0 : shippingCfg.standardFee;
  const total = Math.max(0, Math.round((subtotal - discount + shippingFee) * 100) / 100);

  return {
    items: verifiedItems,
    subtotal,
    discount,
    shippingFee,
    total,
    couponCode: appliedCoupon,
  };
};

export const previewOrderQuote = async (rawItems: OrderItemInput[], couponCode?: string): Promise<OrderQuote> => {
  const client = await pool.connect();
  try {
    return await computeOrderQuote(client, rawItems, couponCode, false);
  } finally {
    client.release();
  }
};

export const savePendingCheckout = async (params: {
  razorpay_order_id: string;
  user_id?: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: Record<string, any>;
  items: OrderItemInput[];
  quote: OrderQuote;
  payment_method: string;
}) => {
  const sql = `
    INSERT INTO pending_checkouts (
      razorpay_order_id, user_id, customer_name, customer_email, customer_phone,
      shipping_address, items, coupon_code, subtotal, discount, shipping_fee, total,
      payment_method, status, expires_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'pending', NOW() + INTERVAL '2 hours')
    ON CONFLICT (razorpay_order_id) DO NOTHING
  `;
  await query(sql, [
    params.razorpay_order_id,
    params.user_id || null,
    params.customer_name.trim(),
    params.customer_email.trim().toLowerCase(),
    params.customer_phone.trim(),
    JSON.stringify(params.shipping_address),
    JSON.stringify(params.items),
    params.quote.couponCode,
    params.quote.subtotal,
    params.quote.discount,
    params.quote.shippingFee,
    params.quote.total,
    params.payment_method,
  ]);
};

export const getPendingCheckout = async (razorpayOrderId: string) => {
  const res = await query(`SELECT * FROM pending_checkouts WHERE razorpay_order_id = $1 LIMIT 1`, [
    razorpayOrderId.trim(),
  ]);
  return res.rows[0];
};

export const markPendingCheckoutCompleted = async (razorpayOrderId: string) => {
  await query(`UPDATE pending_checkouts SET status = 'completed' WHERE razorpay_order_id = $1`, [
    razorpayOrderId.trim(),
  ]);
};

export const getAllOrders = async (status?: string, search?: string, limit = 50, offset = 0) => {
  const whereClauses: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (status && status !== 'all') {
    whereClauses.push(`LOWER(o.status) = LOWER($${paramIndex++})`);
    values.push(status);
  }

  if (search) {
    whereClauses.push(
      `(LOWER(o.id) LIKE LOWER($${paramIndex}) OR LOWER(o.customer_name) LIKE LOWER($${paramIndex}) OR LOWER(o.customer_email) LIKE LOWER($${paramIndex}))`
    );
    values.push(`%${search.trim()}%`);
    paramIndex++;
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const limitParam = paramIndex++;
  values.push(limit);
  const offsetParam = paramIndex++;
  values.push(offset);

  const sql = `
    SELECT 
      o.*,
      COALESCE(
        json_agg(
          jsonb_build_object(
            'id', oi.id,
            'product_id', oi.product_id,
            'title', oi.product_title,
            'image', oi.product_image,
            'size', oi.size,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price
          )
        ) FILTER (WHERE oi.id IS NOT NULL),
        '[]'
      ) as items,
      COUNT(oi.id)::int as total_item_count
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    ${whereSql}
    GROUP BY o.id
    ORDER BY o.created_at DESC
    LIMIT $${limitParam} OFFSET $${offsetParam}
  `;

  const result = await query(sql, values);
  return result.rows;
};

export const getOrdersForUser = async (
  userId: string,
  email: string,
  emailVerified: boolean,
  limit = 50,
  offset = 0
) => {
  const sql = `
    SELECT 
      o.*,
      COALESCE(
        json_agg(
          jsonb_build_object(
            'id', oi.id,
            'product_id', oi.product_id,
            'title', oi.product_title,
            'image', oi.product_image,
            'size', oi.size,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price
          )
        ) FILTER (WHERE oi.id IS NOT NULL),
        '[]'
      ) as items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE o.user_id = $1
       OR ($3 = true AND o.user_id IS NULL AND LOWER(o.customer_email) = LOWER($2))
    GROUP BY o.id
    ORDER BY o.created_at DESC
    LIMIT $4 OFFSET $5
  `;
  const result = await query(sql, [userId, email, emailVerified, limit, offset]);
  return result.rows;
};

export const getOrderById = async (id: string) => {
  const sql = `
    SELECT 
      o.*,
      COALESCE(
        json_agg(
          jsonb_build_object(
            'id', oi.id,
            'product_id', oi.product_id,
            'title', oi.product_title,
            'image', oi.product_image,
            'size', oi.size,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price
          )
        ) FILTER (WHERE oi.id IS NOT NULL),
        '[]'
      ) as items
    FROM orders o
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE LOWER(o.id) = LOWER($1)
    GROUP BY o.id
    LIMIT 1
  `;
  const result = await query(sql, [id.trim()]);
  return result.rows[0];
};

export const getOrderByRazorpayOrderId = async (razorpayOrderId: string) => {
  const sql = `SELECT id FROM orders WHERE razorpay_order_id = $1 LIMIT 1`;
  const res = await query(sql, [razorpayOrderId]);
  if (!res.rows[0]) return null;
  return getOrderById(res.rows[0].id);
};

export const createAuthoritativeOrder = async (params: {
  user_id?: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: Record<string, any>;
  items: OrderItemInput[];
  coupon_code?: string;
  payment_method: 'COD' | 'UPI' | 'Card' | 'Razorpay';
  payment_status: 'Pending' | 'Paid';
  razorpay_order_id?: string | null;
  razorpay_payment_id?: string | null;
}) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (params.razorpay_order_id) {
      const dup = await client.query(
        `SELECT id FROM orders WHERE razorpay_order_id = $1 LIMIT 1`,
        [params.razorpay_order_id]
      );
      if (dup.rows[0]) {
        await client.query('COMMIT');
        return await getOrderById(dup.rows[0].id);
      }
    }

    const quote = await computeOrderQuote(client, params.items, params.coupon_code, true);
    const orderId = `AMB-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    await client.query(
      `
      INSERT INTO orders (
        id, user_id, customer_name, customer_email, customer_phone,
        shipping_address, subtotal, discount, shipping_fee, total,
        coupon_code, status, payment_method, payment_status,
        razorpay_order_id, razorpay_payment_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Confirmed', $12, $13, $14, $15)
      `,
      [
        orderId,
        params.user_id || null,
        params.customer_name.trim(),
        params.customer_email.trim().toLowerCase(),
        params.customer_phone.trim(),
        JSON.stringify(params.shipping_address),
        quote.subtotal,
        quote.discount,
        quote.shippingFee,
        quote.total,
        quote.couponCode,
        params.payment_method,
        params.payment_status,
        params.razorpay_order_id || null,
        params.razorpay_payment_id || null,
      ]
    );

    for (const item of quote.items) {
      await client.query(
        `
        INSERT INTO order_items (order_id, product_id, product_title, product_image, size, quantity, unit_price)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        `,
        [orderId, item.productId, item.title, item.image, item.size, item.quantity, item.unitPrice]
      );

      const stockRes = await client.query(
        `
        UPDATE product_variants
        SET stock_quantity = stock_quantity - $1
        WHERE id = $2 AND stock_quantity >= $1
        RETURNING id, stock_quantity
        `,
        [item.quantity, item.variantId]
      );

      if (stockRes.rowCount !== 1) {
        throw new OrderValidationError(`Insufficient stock for ${item.title} (Size ${item.size})`, 409);
      }

      const newStock = Number(stockRes.rows[0].stock_quantity);
      await client.query(
        `
        INSERT INTO inventory_logs (variant_id, product_id, previous_stock, new_stock, delta, reason, changed_by)
        VALUES ($1, $2, $3, $4, $5, 'order_placed', $6)
        `,
        [item.variantId, item.productId, newStock + item.quantity, newStock, -item.quantity, orderId]
      );
    }

    if (quote.couponCode) {
      const couponUpdate = await client.query(
        `
        UPDATE coupons
        SET times_used = times_used + 1
        WHERE UPPER(code) = $1
          AND is_active = true
          AND (starts_at IS NULL OR starts_at <= NOW())
          AND (expires_at IS NULL OR expires_at > NOW())
          AND (usage_limit IS NULL OR times_used < usage_limit)
        RETURNING id
        `,
        [quote.couponCode]
      );
      if (couponUpdate.rowCount !== 1) {
        throw new OrderValidationError('Coupon is no longer valid or has reached its usage limit', 409);
      }
    }

    if (params.razorpay_order_id) {
      await client.query(
        `UPDATE pending_checkouts SET status = 'completed' WHERE razorpay_order_id = $1`,
        [params.razorpay_order_id]
      );
    }

    await client.query('COMMIT');
    return await getOrderById(orderId);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const updateOrderStatus = async (
  id: string,
  status: string,
  trackingCarrier?: string,
  trackingNumber?: string,
  cancellationReason?: string
) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingRes = await client.query(
      `SELECT * FROM orders WHERE LOWER(id) = LOWER($1) FOR UPDATE`,
      [id.trim()]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      await client.query('ROLLBACK');
      return null;
    }

    if (existing.status === 'Cancelled' && status !== 'Cancelled') {
      throw new OrderValidationError('Cancelled orders cannot be transitioned back to an active state', 400);
    }

    // Restore variant stock & coupon usage cleanly on transition into Cancelled
    if (status === 'Cancelled' && existing.status !== 'Cancelled') {
      const itemsRes = await client.query(
        `SELECT product_id, size, quantity FROM order_items WHERE order_id = $1`,
        [existing.id]
      );
      for (const item of itemsRes.rows) {
        if (item.product_id) {
          const upd = await client.query(
            `
            UPDATE product_variants
            SET stock_quantity = stock_quantity + $1
            WHERE product_id = $2 AND LOWER(size) = LOWER($3)
            RETURNING id, stock_quantity
            `,
            [item.quantity, item.product_id, item.size]
          );
          if (upd.rows[0]) {
            const newStock = Number(upd.rows[0].stock_quantity);
            await client.query(
              `
              INSERT INTO inventory_logs (variant_id, product_id, previous_stock, new_stock, delta, reason, changed_by)
              VALUES ($1, $2, $3, $4, $5, 'order_cancelled', $6)
              `,
              [upd.rows[0].id, item.product_id, newStock - item.quantity, newStock, item.quantity, existing.id]
            );
          }
        }
      }
      if (existing.coupon_code) {
        await client.query(
          `UPDATE coupons SET times_used = GREATEST(0, times_used - 1) WHERE UPPER(code) = UPPER($1)`,
          [existing.coupon_code]
        );
      }
    }

    const nextCarrier = trackingCarrier !== undefined
      ? (trackingCarrier.trim() || null)
      : existing.tracking_carrier;
    const nextNumber = trackingNumber !== undefined
      ? (trackingNumber.trim() || null)
      : existing.tracking_number;

    const updatedRes = await client.query(
      `
      UPDATE orders
      SET
        status = $2,
        tracking_carrier = $3,
        tracking_number = $4,
        cancelled_at = CASE WHEN $2 = 'Cancelled' AND cancelled_at IS NULL THEN NOW() ELSE cancelled_at END,
        cancellation_reason = COALESCE($5, cancellation_reason)
      WHERE id = $1
      RETURNING *
      `,
      [existing.id, status, nextCarrier, nextNumber, cancellationReason?.trim() || null]
    );

    await client.query('COMMIT');
    return updatedRes.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const updatePaymentStatus = async (id: string, paymentStatus: string) => {
  const sql = `
    UPDATE orders
    SET payment_status = $2
    WHERE LOWER(id) = LOWER($1)
    RETURNING *
  `;
  const result = await query(sql, [id.trim(), paymentStatus]);
  return result.rows[0];
};

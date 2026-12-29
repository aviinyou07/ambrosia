import crypto from 'node:crypto';
import { pool, query } from '../../../config/db.js';

export const getAllReturns = async (status?: string, search?: string, limit = 50, offset = 0) => {
  const where: string[] = [];
  const params: any[] = [];
  let idx = 1;

  if (status && status !== 'all') {
    where.push(`LOWER(rr.status) = LOWER($${idx++})`);
    params.push(status);
  }
  if (search) {
    where.push(
      `(LOWER(rr.id) LIKE LOWER($${idx}) OR LOWER(rr.order_id) LIKE LOWER($${idx}) OR LOWER(rr.customer_email) LIKE LOWER($${idx}))`
    );
    params.push(`%${search.trim()}%`);
    idx++;
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  params.push(limit, offset);

  const sql = `
    SELECT 
      rr.*,
      o.customer_name,
      o.customer_phone,
      o.total as order_total,
      o.status as order_status,
      o.payment_method,
      o.payment_status
    FROM return_requests rr
    LEFT JOIN orders o ON LOWER(o.id) = LOWER(rr.order_id)
    ${whereSql}
    ORDER BY rr.created_at DESC
    LIMIT $${idx} OFFSET $${idx + 1}
  `;

  const result = await query(sql, params);
  return result.rows;
};

export const getReturnsForUser = async (email: string) => {
  const sql = `
    SELECT rr.*, o.total as order_total, o.status as order_status
    FROM return_requests rr
    LEFT JOIN orders o ON LOWER(o.id) = LOWER(rr.order_id)
    WHERE LOWER(rr.customer_email) = LOWER($1)
    ORDER BY rr.created_at DESC
  `;
  const result = await query(sql, [email.trim().toLowerCase()]);
  return result.rows;
};

export const getReturnById = async (id: string) => {
  const sql = `
    SELECT 
      rr.*,
      o.customer_name,
      o.customer_phone,
      o.total as order_total,
      o.status as order_status,
      o.payment_method,
      o.payment_status,
      COALESCE(
        json_agg(
          jsonb_build_object(
            'id', oi.id,
            'title', oi.product_title,
            'image', oi.product_image,
            'size', oi.size,
            'quantity', oi.quantity,
            'unit_price', oi.unit_price
          )
        ) FILTER (WHERE oi.id IS NOT NULL),
        '[]'
      ) as items
    FROM return_requests rr
    LEFT JOIN orders o ON LOWER(o.id) = LOWER(rr.order_id)
    LEFT JOIN order_items oi ON oi.order_id = o.id
    WHERE LOWER(rr.id) = LOWER($1)
    GROUP BY rr.id, o.customer_name, o.customer_phone, o.total, o.status, o.payment_method, o.payment_status
  `;
  const result = await query(sql, [id.trim()]);
  return result.rows[0];
};

export const findActiveReturnForOrder = async (orderId: string) => {
  const sql = `
    SELECT id, status FROM return_requests
    WHERE LOWER(order_id) = LOWER($1)
      AND status IN ('Pending', 'Approved', 'Pickup Scheduled')
    LIMIT 1
  `;
  const result = await query(sql, [orderId.trim()]);
  return result.rows[0];
};

export const createReturnRequest = async (data: {
  order_id: string;
  customer_email: string;
  request_type: string;
  reason: string;
  comments?: string;
}) => {
  const returnId = `RET-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const sql = `
    INSERT INTO return_requests (id, order_id, customer_email, request_type, reason, comments, status)
    VALUES ($1, $2, $3, $4, $5, $6, 'Pending')
    RETURNING *
  `;
  const result = await query(sql, [
    returnId,
    data.order_id.trim().toUpperCase(),
    data.customer_email.trim().toLowerCase(),
    data.request_type,
    data.reason.trim(),
    data.comments?.trim() || null,
  ]);
  return result.rows[0];
};

export const updateReturnStatus = async (
  id: string,
  status: string,
  adminNotes?: string,
  refundAmount?: number | null,
  pickupTracking?: string
) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const curRes = await client.query(
      `SELECT * FROM return_requests WHERE LOWER(id) = LOWER($1) FOR UPDATE`,
      [id.trim()]
    );
    const existing = curRes.rows[0];
    if (!existing) {
      await client.query('ROLLBACK');
      return null;
    }

    const terminalRestockStates = ['Completed', 'Refunded'];
    const wasRestocked = terminalRestockStates.includes(existing.status);
    const nowRestock = terminalRestockStates.includes(status);

    // Restock items once if transition enters Completed/Refunded for a Return
    if (nowRestock && !wasRestocked && existing.request_type === 'Return') {
      const itemsRes = await client.query(
        `SELECT product_id, size, quantity FROM order_items WHERE LOWER(order_id) = LOWER($1)`,
        [existing.order_id]
      );
      for (const item of itemsRes.rows) {
        if (item.product_id) {
          const upd = await client.query(
            `UPDATE product_variants SET stock_quantity = stock_quantity + $1
             WHERE product_id = $2 AND LOWER(size) = LOWER($3)
             RETURNING id, stock_quantity`,
            [item.quantity, item.product_id, item.size]
          );
          if (upd.rows[0]) {
            const nextQty = Number(upd.rows[0].stock_quantity);
            await client.query(
              `INSERT INTO inventory_logs (variant_id, product_id, previous_stock, new_stock, delta, reason, changed_by)
               VALUES ($1, $2, $3, $4, $5, 'return_received', $6)`,
              [upd.rows[0].id, item.product_id, nextQty - item.quantity, nextQty, item.quantity, existing.id]
            );
          }
        }
      }
    }

    if (status === 'Refunded') {
      await client.query(
        `UPDATE orders SET payment_status = 'Refunded' WHERE LOWER(id) = LOWER($1)`,
        [existing.order_id]
      );
    }

    const updatedRes = await client.query(
      `
      UPDATE return_requests
      SET
        status = $2,
        admin_notes = COALESCE($3, admin_notes),
        refund_amount = COALESCE($4, refund_amount),
        pickup_tracking = COALESCE($5, pickup_tracking)
      WHERE id = $1
      RETURNING *
      `,
      [
        existing.id,
        status,
        adminNotes !== undefined ? adminNotes.trim() || null : null,
        refundAmount !== undefined && refundAmount !== null && Number.isFinite(refundAmount) ? refundAmount : null,
        pickupTracking !== undefined ? pickupTracking.trim() || null : null,
      ]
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

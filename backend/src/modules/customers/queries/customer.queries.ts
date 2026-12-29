import { pool, query } from '../../../config/db.js';

export const getAllCustomers = async (search?: string, limit = 100, offset = 0) => {
  let whereSql = '';
  const params: any[] = [];
  let paramIndex = 1;

  if (search) {
    whereSql = `WHERE (LOWER(u.name) LIKE LOWER($${paramIndex}) OR LOWER(u.email) LIKE LOWER($${paramIndex}) OR LOWER(COALESCE(u.phone, '')) LIKE LOWER($${paramIndex}))`;
    params.push(`%${search.trim()}%`);
    paramIndex++;
  }

  const limitParam = paramIndex++;
  params.push(limit);
  const offsetParam = paramIndex++;
  params.push(offset);

  const sql = `
    SELECT 
      u.id,
      u.name,
      u.email,
      u.phone,
      u.role,
      u.email_verified,
      u.is_blocked,
      u.created_at,
      COUNT(o.id)::int as total_orders,
      COALESCE(SUM(CASE WHEN o.status != 'Cancelled' AND o.payment_status != 'Refunded' THEN o.total ELSE 0 END), 0)::numeric as total_spent,
      MAX(o.created_at) as last_order_date
    FROM users u
    LEFT JOIN orders o ON o.user_id = u.id OR (u.email_verified = true AND o.user_id IS NULL AND LOWER(o.customer_email) = LOWER(u.email))
    ${whereSql}
    GROUP BY u.id
    ORDER BY total_spent DESC, u.created_at DESC
    LIMIT $${limitParam} OFFSET $${offsetParam}
  `;

  const result = await query(sql, params);
  return result.rows;
};

export const getCustomerById = async (id: string) => {
  const userSql = `
    SELECT id, name, email, phone, role, email_verified, is_blocked, created_at
    FROM users
    WHERE id = $1
  `;
  const userRes = await query(userSql, [id]);
  const user = userRes.rows[0];
  if (!user) return null;

  const [ordersRes, addrRes] = await Promise.all([
    query(
      `
      SELECT 
        o.*,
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
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.user_id = $1 OR LOWER(o.customer_email) = LOWER($2)
      GROUP BY o.id
      ORDER BY o.created_at DESC
      `,
      [id, user.email]
    ),
    query(`SELECT * FROM user_addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`, [id]),
  ]);

  return {
    ...user,
    orders: ordersRes.rows,
    addresses: addrRes.rows,
  };
};

export const updateCustomerRole = async (id: string, role: string) => {
  const sql = `
    UPDATE users
    SET role = $2, token_version = COALESCE(token_version, 1) + 1
    WHERE id = $1
    RETURNING id, name, email, phone, role, email_verified, is_blocked, created_at
  `;
  const result = await query(sql, [id, role]);
  return result.rows[0];
};

export const updateCustomerBlockedStatus = async (id: string, isBlocked: boolean) => {
  const sql = `
    UPDATE users
    SET is_blocked = $2, token_version = COALESCE(token_version, 1) + 1
    WHERE id = $1
    RETURNING id, name, email, phone, role, email_verified, is_blocked, created_at
  `;
  const result = await query(sql, [id, isBlocked]);
  return result.rows[0];
};

export const listUserAddresses = async (userId: string) => {
  const res = await query(
    `SELECT * FROM user_addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`,
    [userId]
  );
  return res.rows;
};

export const createUserAddress = async (
  userId: string,
  data: {
    full_name: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    pincode: string;
    is_default?: boolean;
  }
) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (data.is_default) {
      await client.query(`UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1`, [userId]);
    }
    const res = await client.query(
      `
      INSERT INTO user_addresses (user_id, full_name, phone, street, city, state, pincode, is_default)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
      `,
      [
        userId,
        data.full_name.trim(),
        data.phone.trim(),
        data.street.trim(),
        data.city.trim(),
        data.state.trim(),
        data.pincode.trim(),
        Boolean(data.is_default),
      ]
    );
    await client.query('COMMIT');
    return res.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const updateUserAddress = async (
  userId: string,
  addressId: string,
  data: Partial<{
    full_name: string;
    phone: string;
    street: string;
    city: string;
    state: string;
    pincode: string;
    is_default: boolean;
  }>
) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existingRes = await client.query(
      `SELECT * FROM user_addresses WHERE id = $1 AND user_id = $2 FOR UPDATE`,
      [addressId, userId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      await client.query('ROLLBACK');
      return null;
    }

    if (data.is_default) {
      await client.query(`UPDATE user_addresses SET is_default = FALSE WHERE user_id = $1`, [userId]);
    }

    const res = await client.query(
      `
      UPDATE user_addresses
      SET
        full_name = $3,
        phone = $4,
        street = $5,
        city = $6,
        state = $7,
        pincode = $8,
        is_default = $9
      WHERE id = $1 AND user_id = $2
      RETURNING *
      `,
      [
        addressId,
        userId,
        data.full_name?.trim() || existing.full_name,
        data.phone?.trim() || existing.phone,
        data.street?.trim() || existing.street,
        data.city?.trim() || existing.city,
        data.state?.trim() || existing.state,
        data.pincode?.trim() || existing.pincode,
        data.is_default !== undefined ? Boolean(data.is_default) : existing.is_default,
      ]
    );
    await client.query('COMMIT');
    return res.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

export const deleteUserAddress = async (userId: string, addressId: string) => {
  const res = await query(
    `DELETE FROM user_addresses WHERE id = $1 AND user_id = $2 RETURNING id`,
    [addressId, userId]
  );
  return res.rows[0];
};

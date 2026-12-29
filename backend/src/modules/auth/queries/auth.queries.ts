import { query } from '../../../config/db.js';

export const findUserByEmail = async (email: string) => {
  const sql = `SELECT * FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`;
  const result = await query(sql, [email.trim()]);
  return result.rows[0];
};

export const findUserById = async (id: string) => {
  const sql = `
    SELECT id, name, email, phone, role, email_verified, token_version, is_blocked, created_at
    FROM users
    WHERE id = $1
    LIMIT 1
  `;
  const result = await query(sql, [id]);
  return result.rows[0];
};

export const createUser = async (name: string, email: string, passwordHash: string, phone = '', role = 'customer') => {
  const sql = `
    INSERT INTO users (name, email, password_hash, phone, role, email_verified, token_version)
    VALUES ($1, $2, $3, $4, $5, FALSE, 1)
    RETURNING id, name, email, phone, role, email_verified, token_version, created_at
  `;
  const result = await query(sql, [name, email.trim().toLowerCase(), passwordHash, phone, role]);
  return result.rows[0];
};

export const updateUserProfile = async (userId: string, name: string, phone: string) => {
  const sql = `
    UPDATE users
    SET name = $2, phone = $3
    WHERE id = $1
    RETURNING id, name, email, phone, role, email_verified, created_at
  `;
  const result = await query(sql, [userId, name.trim(), phone.trim()]);
  return result.rows[0];
};

export const updateUserPasswordHash = async (userId: string, passwordHash: string) => {
  const sql = `
    UPDATE users
    SET password_hash = $2, token_version = COALESCE(token_version, 1) + 1
    WHERE id = $1
    RETURNING id, email, name, token_version
  `;
  const result = await query(sql, [userId, passwordHash]);
  return result.rows[0];
};

export const bumpTokenVersion = async (userId: string) => {
  await query(`UPDATE users SET token_version = COALESCE(token_version, 1) + 1 WHERE id = $1`, [userId]);
};

export const markUserEmailVerified = async (userId: string) => {
  const result = await query(
    `UPDATE users SET email_verified = TRUE WHERE id = $1 RETURNING id, name, email, phone, role, email_verified`,
    [userId]
  );
  return result.rows[0];
};

export const createEmailOtp = async (
  email: string,
  purpose: string,
  codeHash: string,
  ttlMinutes: number
) => {
  const normalized = email.trim().toLowerCase();
  await query(
    `UPDATE email_otps SET consumed_at = NOW() WHERE LOWER(email) = LOWER($1) AND purpose = $2 AND consumed_at IS NULL`,
    [normalized, purpose]
  );
  const result = await query(
    `INSERT INTO email_otps (email, purpose, code_hash, expires_at)
     VALUES ($1, $2, $3, NOW() + ($4 || ' minutes')::interval)
     RETURNING id, expires_at`,
    [normalized, purpose, codeHash, String(ttlMinutes)]
  );
  return result.rows[0];
};

export const getLatestActiveOtp = async (email: string, purpose: string) => {
  const result = await query(
    `SELECT * FROM email_otps
     WHERE LOWER(email) = LOWER($1)
       AND purpose = $2
       AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1`,
    [email.trim().toLowerCase(), purpose]
  );
  return result.rows[0];
};

export const incrementOtpAttempts = async (id: string) => {
  await query(`UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1`, [id]);
};

export const markOtpConsumed = async (id: string) => {
  await query(`UPDATE email_otps SET consumed_at = NOW() WHERE id = $1`, [id]);
};

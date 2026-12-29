import { query } from '../../../config/db.js';

export const getAllCategories = async () => {
  const sql = `
    SELECT c.*, COUNT(p.id)::int as product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id AND p.is_active = true
    GROUP BY c.id
    ORDER BY c.display_order ASC, c.name ASC
  `;
  const result = await query(sql);
  return result.rows;
};

export const getCategoryBySlug = async (slug: string) => {
  const sql = `SELECT * FROM categories WHERE LOWER(slug) = LOWER($1) LIMIT 1`;
  const result = await query(sql, [slug.trim()]);
  return result.rows[0];
};

export const createCategory = async (data: {
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  subcategories?: Array<{ title: string; items: string[] }>;
  display_order?: number;
}) => {
  const sql = `
    INSERT INTO categories (name, slug, description, image_url, subcategories, display_order)
    VALUES ($1, $2, $3, $4, $5::jsonb, $6)
    RETURNING *
  `;
  const subcategoriesJson = JSON.stringify(Array.isArray(data.subcategories) ? data.subcategories : []);
  const result = await query(sql, [
    data.name.trim(),
    data.slug.trim().toLowerCase(),
    data.description?.trim() || null,
    data.image_url?.trim() || null,
    subcategoriesJson,
    Number.isFinite(Number(data.display_order)) ? Number(data.display_order) : 0,
  ]);
  return result.rows[0];
};

export const updateCategory = async (
  id: string,
  data: {
    name?: string;
    slug?: string;
    description?: string | null;
    image_url?: string | null;
    subcategories?: Array<{ title: string; items: string[] }>;
    display_order?: number;
  }
) => {
  const existingRes = await query(`SELECT * FROM categories WHERE id = $1 LIMIT 1`, [id]);
  const existing = existingRes.rows[0];
  if (!existing) return null;

  const strOrExisting = (key: 'description' | 'image_url') =>
    key in data
      ? (typeof data[key] === 'string' && data[key]!.trim() !== '' ? data[key]!.trim() : null)
      : existing[key];

  const subcategoriesJson =
    'subcategories' in data
      ? JSON.stringify(Array.isArray(data.subcategories) ? data.subcategories : [])
      : JSON.stringify(Array.isArray(existing.subcategories) ? existing.subcategories : []);

  const sql = `
    UPDATE categories
    SET 
      name = $2,
      slug = $3,
      description = $4,
      image_url = $5,
      subcategories = $6::jsonb,
      display_order = $7
    WHERE id = $1
    RETURNING *
  `;
  const result = await query(sql, [
    id,
    typeof data.name === 'string' && data.name.trim() ? data.name.trim() : existing.name,
    typeof data.slug === 'string' && data.slug.trim() ? data.slug.trim().toLowerCase() : existing.slug,
    strOrExisting('description'),
    strOrExisting('image_url'),
    subcategoriesJson,
    data.display_order !== undefined && Number.isFinite(Number(data.display_order))
      ? Number(data.display_order)
      : existing.display_order,
  ]);
  return result.rows[0];
};

export const deleteCategory = async (id: string) => {
  const sql = `DELETE FROM categories WHERE id = $1 RETURNING id`;
  const result = await query(sql, [id]);
  return result.rows[0];
};

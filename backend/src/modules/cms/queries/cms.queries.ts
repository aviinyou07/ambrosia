import { query } from '../../../config/db.js';

export interface SiteSectionRow {
  key: string;
  title: string | null;
  data: Record<string, any>;
  is_active: boolean;
  updated_at: string;
}

export interface FaqRow {
  id: string;
  question: string;
  answer: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

export interface BlogPostRow {
  id: string;
  title: string;
  slug: string;
  category: string | null;
  excerpt: string | null;
  content: string | null;
  image_url: string | null;
  read_time: string | null;
  published_at: string;
  is_active: boolean;
  created_at: string;
}

export const getSections = async (includeInactive = false): Promise<SiteSectionRow[]> => {
  const where = includeInactive ? '' : 'WHERE is_active = true';
  const result = await query(`SELECT key, title, data, is_active, updated_at FROM site_sections ${where} ORDER BY key ASC`);
  return result.rows;
};

export const getSectionByKey = async (key: string): Promise<SiteSectionRow | null> => {
  const result = await query(`SELECT key, title, data, is_active, updated_at FROM site_sections WHERE key = $1 LIMIT 1`, [key]);
  return result.rows[0] || null;
};

export const upsertSection = async (
  key: string,
  payload: { title?: string | null; data?: Record<string, any>; is_active?: boolean }
): Promise<SiteSectionRow> => {
  const existing = await getSectionByKey(key);
  const title = payload.title !== undefined ? payload.title : existing?.title ?? key;
  const data = payload.data !== undefined ? payload.data : existing?.data ?? {};
  const isActive = typeof payload.is_active === 'boolean' ? payload.is_active : existing?.is_active ?? true;

  const result = await query(
    `
    INSERT INTO site_sections (key, title, data, is_active, updated_at)
    VALUES ($1, $2, $3::jsonb, $4, NOW())
    ON CONFLICT (key) DO UPDATE SET
      title = EXCLUDED.title,
      data = EXCLUDED.data,
      is_active = EXCLUDED.is_active,
      updated_at = NOW()
    RETURNING key, title, data, is_active, updated_at
    `,
    [key, title, JSON.stringify(data || {}), isActive]
  );
  return result.rows[0];
};

export const listFaqs = async (includeInactive = false): Promise<FaqRow[]> => {
  const where = includeInactive ? '' : 'WHERE is_active = true';
  const result = await query(`SELECT * FROM faqs ${where} ORDER BY display_order ASC, created_at ASC`);
  return result.rows;
};

export const createFaq = async (data: {
  question: string;
  answer: string;
  display_order?: number;
  is_active?: boolean;
}): Promise<FaqRow> => {
  const result = await query(
    `INSERT INTO faqs (question, answer, display_order, is_active) VALUES ($1, $2, $3, $4) RETURNING *`,
    [
      data.question.trim(),
      data.answer.trim(),
      Number.isFinite(Number(data.display_order)) ? Number(data.display_order) : 0,
      typeof data.is_active === 'boolean' ? data.is_active : true,
    ]
  );
  return result.rows[0];
};

export const updateFaq = async (
  id: string,
  data: { question?: string; answer?: string; display_order?: number; is_active?: boolean }
): Promise<FaqRow | null> => {
  const existingRes = await query(`SELECT * FROM faqs WHERE id = $1 LIMIT 1`, [id]);
  const existing = existingRes.rows[0];
  if (!existing) return null;

  const result = await query(
    `
    UPDATE faqs
    SET question = $2, answer = $3, display_order = $4, is_active = $5
    WHERE id = $1
    RETURNING *
    `,
    [
      id,
      typeof data.question === 'string' && data.question.trim() ? data.question.trim() : existing.question,
      typeof data.answer === 'string' && data.answer.trim() ? data.answer.trim() : existing.answer,
      data.display_order !== undefined && Number.isFinite(Number(data.display_order))
        ? Number(data.display_order)
        : existing.display_order,
      typeof data.is_active === 'boolean' ? data.is_active : existing.is_active,
    ]
  );
  return result.rows[0];
};

export const deleteFaq = async (id: string) => {
  const result = await query(`DELETE FROM faqs WHERE id = $1 RETURNING id`, [id]);
  return result.rows[0] || null;
};

export const listBlogPosts = async (includeInactive = false): Promise<BlogPostRow[]> => {
  const where = includeInactive ? '' : 'WHERE is_active = true';
  const result = await query(`SELECT * FROM blog_posts ${where} ORDER BY published_at DESC, created_at DESC`);
  return result.rows;
};

export const getBlogPostBySlug = async (slug: string): Promise<BlogPostRow | null> => {
  const result = await query(
    `SELECT * FROM blog_posts WHERE LOWER(slug) = LOWER($1) AND is_active = true LIMIT 1`,
    [slug.trim()]
  );
  return result.rows[0] || null;
};

export const createBlogPost = async (data: {
  title: string;
  slug: string;
  category?: string;
  excerpt?: string;
  content?: string;
  image_url?: string;
  read_time?: string;
  published_at?: string;
  is_active?: boolean;
}): Promise<BlogPostRow> => {
  const result = await query(
    `
    INSERT INTO blog_posts (title, slug, category, excerpt, content, image_url, read_time, published_at, is_active)
    VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::timestamptz, NOW()), $9)
    RETURNING *
    `,
    [
      data.title.trim(),
      data.slug.trim().toLowerCase(),
      data.category?.trim() || null,
      data.excerpt?.trim() || null,
      data.content?.trim() || null,
      data.image_url?.trim() || null,
      data.read_time?.trim() || null,
      data.published_at || null,
      typeof data.is_active === 'boolean' ? data.is_active : true,
    ]
  );
  return result.rows[0];
};

export const updateBlogPost = async (
  id: string,
  data: Partial<{
    title: string;
    slug: string;
    category: string | null;
    excerpt: string | null;
    content: string | null;
    image_url: string | null;
    read_time: string | null;
    published_at: string | null;
    is_active: boolean;
  }>
): Promise<BlogPostRow | null> => {
  const existingRes = await query(`SELECT * FROM blog_posts WHERE id = $1 LIMIT 1`, [id]);
  const existing = existingRes.rows[0];
  if (!existing) return null;

  const optStr = (k: 'category' | 'excerpt' | 'content' | 'image_url' | 'read_time') =>
    k in data ? (typeof data[k] === 'string' && data[k]!.trim() !== '' ? data[k]!.trim() : null) : existing[k];

  const result = await query(
    `
    UPDATE blog_posts
    SET
      title = $2,
      slug = $3,
      category = $4,
      excerpt = $5,
      content = $6,
      image_url = $7,
      read_time = $8,
      published_at = COALESCE($9::timestamptz, published_at),
      is_active = $10
    WHERE id = $1
    RETURNING *
    `,
    [
      id,
      typeof data.title === 'string' && data.title.trim() ? data.title.trim() : existing.title,
      typeof data.slug === 'string' && data.slug.trim() ? data.slug.trim().toLowerCase() : existing.slug,
      optStr('category'),
      optStr('excerpt'),
      optStr('content'),
      optStr('image_url'),
      optStr('read_time'),
      data.published_at || null,
      typeof data.is_active === 'boolean' ? data.is_active : existing.is_active,
    ]
  );
  return result.rows[0];
};

export const deleteBlogPost = async (id: string) => {
  const result = await query(`DELETE FROM blog_posts WHERE id = $1 RETURNING id`, [id]);
  return result.rows[0] || null;
};

export const getPublicStorefrontBundle = async () => {
  const [sectionsRows, faqs, blogs] = await Promise.all([
    getSections(false),
    listFaqs(false),
    listBlogPosts(false),
  ]);

  const sections: Record<string, { title: string | null; data: Record<string, any>; is_active: boolean }> = {};
  for (const row of sectionsRows) {
    sections[row.key] = {
      title: row.title,
      data: row.data || {},
      is_active: row.is_active,
    };
  }

  return { sections, faqs, blogs };
};

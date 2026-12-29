import { Router, Response } from 'express';
import { query } from '../../../config/db.js';
import { authenticateToken, AuthenticatedRequest } from '../../../middleware/auth.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { isValidUuid } from '../../../utils/validation.js';

const router = Router();
router.use(authenticateToken);

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const sql = `
      SELECT 
        p.*,
        c.name as category_name,
        c.slug as category_slug,
        COALESCE(img.images, '[]'::json) as images,
        COALESCE(var.sizes, '[]'::json) as sizes,
        COALESCE(var.variants, '[]'::json) as variants,
        COALESCE(var.total_stock, 0)::int as total_stock
      FROM wishlists w
      JOIN products p ON p.id = w.product_id AND p.is_active = true
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN LATERAL (
        SELECT json_agg(pi.image_url ORDER BY pi.display_order ASC, pi.id ASC) as images
        FROM product_images pi WHERE pi.product_id = p.id
      ) img ON true
      LEFT JOIN LATERAL (
        SELECT 
          json_agg(pv.size ORDER BY pv.id ASC) as sizes,
          json_agg(jsonb_build_object('id', pv.id, 'size', pv.size, 'stock', pv.stock_quantity, 'sku', pv.sku) ORDER BY pv.id ASC) as variants,
          SUM(pv.stock_quantity) as total_stock
        FROM product_variants pv WHERE pv.product_id = p.id
      ) var ON true
      WHERE w.user_id = $1
      ORDER BY w.created_at DESC
    `;
    const result = await query(sql, [req.user.id]);
    return sendSuccess(res, result.rows);
  } catch (error) {
    return sendError(res, 'Failed to fetch wishlist', 500, error);
  }
});

router.post('/toggle', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const productId = String(req.body?.product_id || '').trim();
    if (!isValidUuid(productId)) {
      return sendError(res, 'Valid product_id is required', 400);
    }

    const existing = await query(
      `SELECT id FROM wishlists WHERE user_id = $1 AND product_id = $2 LIMIT 1`,
      [req.user.id, productId]
    );
    if (existing.rows[0]) {
      await query(`DELETE FROM wishlists WHERE id = $1`, [existing.rows[0].id]);
      return sendSuccess(res, { product_id: productId, wishlisted: false }, 'Removed from wishlist');
    }

    await query(`INSERT INTO wishlists (user_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [
      req.user.id,
      productId,
    ]);
    return sendSuccess(res, { product_id: productId, wishlisted: true }, 'Added to wishlist');
  } catch (error) {
    return sendError(res, 'Failed to update wishlist', 500, error);
  }
});

export default router;

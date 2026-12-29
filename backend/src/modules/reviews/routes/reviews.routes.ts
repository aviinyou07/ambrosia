import { Router, Request, Response } from 'express';
import { query } from '../../../config/db.js';
import { authenticateToken, AuthenticatedRequest } from '../../../middleware/auth.js';
import { createRateLimiter } from '../../../middleware/security.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { isNonEmptyString, isValidUuid } from '../../../utils/validation.js';

const router = Router();

const reviewLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyPrefix: 'reviews',
  message: 'Too many review submissions. Please wait a few minutes.',
});

router.get('/product/:productId', async (req: Request, res: Response) => {
  try {
    const productId = String(req.params.productId || '').trim();
    if (!isValidUuid(productId)) {
      return sendError(res, 'Invalid product ID format', 400);
    }

    const [reviewsRes, statsRes] = await Promise.all([
      query(
        `
        SELECT id, reviewer_name, rating, title, comment, is_verified_purchase, created_at, user_id
        FROM product_reviews
        WHERE product_id = $1 AND is_approved = true
        ORDER BY created_at DESC
        LIMIT 100
        `,
        [productId]
      ),
      query(
        `
        SELECT
          COUNT(*)::int as total_reviews,
          COALESCE(ROUND(AVG(rating)::numeric, 1), 0)::float as average_rating
        FROM product_reviews
        WHERE product_id = $1 AND is_approved = true
        `,
        [productId]
      ),
    ]);

    return sendSuccess(res, {
      reviews: reviewsRes.rows,
      totalReviews: Number(statsRes.rows[0]?.total_reviews || 0),
      averageRating: Number(statsRes.rows[0]?.average_rating || 0),
    });
  } catch (error) {
    return sendError(res, 'Failed to fetch product reviews', 500, error);
  }
});

router.post('/', authenticateToken, reviewLimiter, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const { product_id, rating, title, comment } = req.body || {};
    if (!isValidUuid(product_id)) {
      return sendError(res, 'Valid product_id is required', 400);
    }
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return sendError(res, 'Rating must be an integer between 1 and 5', 400);
    }
    if (!isNonEmptyString(comment, 2000)) {
      return sendError(res, 'Review comment is required', 400);
    }

    const boughtRes = await query(
      `
      SELECT 1
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      WHERE oi.product_id = $1
        AND o.status != 'Cancelled'
        AND (o.user_id = $2 OR LOWER(o.customer_email) = LOWER($3))
      LIMIT 1
      `,
      [product_id, req.user.id, req.user.email]
    );
    const isVerifiedPurchase = Boolean(boughtRes.rows[0]);

    const result = await query(
      `
      INSERT INTO product_reviews (product_id, user_id, reviewer_name, rating, title, comment, is_verified_purchase)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
      `,
      [
        product_id,
        req.user.id,
        req.user.name,
        numericRating,
        typeof title === 'string' && title.trim() ? title.trim().slice(0, 150) : null,
        comment.trim(),
        isVerifiedPurchase,
      ]
    );

    return sendSuccess(res, result.rows[0], 'Thank you for your review!', 201);
  } catch (error) {
    return sendError(res, 'Failed to submit review', 500, error);
  }
});

router.delete('/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const id = String(req.params.id || '');
    if (!isValidUuid(id)) return sendError(res, 'Invalid review ID format', 400);

    const check = await query(`SELECT user_id FROM product_reviews WHERE id = $1 LIMIT 1`, [id]);
    if (!check.rows[0]) return sendError(res, 'Review not found', 404);
    if (req.user.role !== 'admin' && check.rows[0].user_id !== req.user.id) {
      return sendError(res, 'You can only delete your own reviews', 403);
    }

    await query(`DELETE FROM product_reviews WHERE id = $1`, [id]);
    return sendSuccess(res, { id }, 'Review deleted');
  } catch (error) {
    return sendError(res, 'Failed to delete review', 500, error);
  }
});

export default router;

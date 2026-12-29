import { Router, Request, Response } from 'express';
import { query } from '../../../config/db.js';
import { authenticateToken, requireAdmin } from '../../../middleware/auth.js';
import { createRateLimiter } from '../../../middleware/security.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { isValidEmail } from '../../../utils/validation.js';

const router = Router();

const subLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyPrefix: 'newsletter',
  message: 'Too many subscription attempts. Please wait a few minutes.',
});

router.post('/subscribe', subLimiter, async (req: Request, res: Response) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return sendError(res, 'Please provide a valid email address', 400);
    }

    const result = await query(
      `
      INSERT INTO newsletter_subscribers (email, is_active)
      VALUES ($1, TRUE)
      ON CONFLICT (email) DO UPDATE SET is_active = TRUE
      RETURNING id, email, subscribed_at
      `,
      [email]
    );
    return sendSuccess(res, result.rows[0], 'Subscribed to Ambrosia updates!', 201);
  } catch (error) {
    return sendError(res, 'Failed to subscribe to newsletter', 500, error);
  }
});

router.get('/', authenticateToken, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT id, email, is_active, subscribed_at FROM newsletter_subscribers ORDER BY subscribed_at DESC LIMIT 500`
    );
    return sendSuccess(res, result.rows);
  } catch (error) {
    return sendError(res, 'Failed to fetch subscribers', 500, error);
  }
});

export default router;

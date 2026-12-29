import { Router, Request, Response } from 'express';
import { query } from '../../../config/db.js';
import { authenticateToken, requireAdmin } from '../../../middleware/auth.js';
import { createRateLimiter } from '../../../middleware/security.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { isNonEmptyString, isValidEmail, isValidUuid } from '../../../utils/validation.js';
import { sendContactInquiryEmail } from '../../../services/mail.service.js';

const router = Router();

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'contact',
  message: 'Too many inquiries submitted. Please wait a few minutes.',
});

router.post('/', contactLimiter, async (req: Request, res: Response) => {
  try {
    const { name, email, phone, message } = req.body || {};
    if (!isNonEmptyString(name, 150) || !isValidEmail(email) || !isNonEmptyString(message, 4000)) {
      return sendError(res, 'Name, valid email address, and message are required', 400);
    }
    const cleanPhone = typeof phone === 'string' ? phone.trim().slice(0, 50) : '';

    const result = await query(
      `
      INSERT INTO contact_inquiries (name, email, phone, message)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, email, created_at
      `,
      [name.trim(), email.trim().toLowerCase(), cleanPhone || null, message.trim()]
    );

    void sendContactInquiryEmail({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: cleanPhone || undefined,
      message: message.trim(),
    });

    return sendSuccess(res, result.rows[0], 'Your message has been sent to our concierge.', 201);
  } catch (error) {
    return sendError(res, 'Failed to submit inquiry', 500, error);
  }
});

router.get('/', authenticateToken, requireAdmin, async (_req: Request, res: Response) => {
  try {
    const result = await query(`SELECT * FROM contact_inquiries ORDER BY created_at DESC LIMIT 200`);
    return sendSuccess(res, result.rows);
  } catch (error) {
    return sendError(res, 'Failed to fetch contact inquiries', 500, error);
  }
});

router.patch('/:id', authenticateToken, requireAdmin, async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '');
    if (!isValidUuid(id)) return sendError(res, 'Invalid inquiry ID format', 400);
    const status = String(req.body?.status || '').trim();
    if (!['new', 'in_progress', 'resolved'].includes(status)) {
      return sendError(res, 'status must be new, in_progress, or resolved', 400);
    }
    const result = await query(
      `UPDATE contact_inquiries SET status = $2 WHERE id = $1 RETURNING *`,
      [id, status]
    );
    if (!result.rows[0]) return sendError(res, 'Inquiry not found', 404);
    return sendSuccess(res, result.rows[0], 'Inquiry status updated');
  } catch (error) {
    return sendError(res, 'Failed to update inquiry', 500, error);
  }
});

export default router;

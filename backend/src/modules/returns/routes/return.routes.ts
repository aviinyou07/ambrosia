import { Router } from 'express';
import * as returnController from '../controllers/return.controller.js';
import { authenticateToken, requireAdmin } from '../../../middleware/auth.js';
import { createRateLimiter } from '../../../middleware/security.js';

const router = Router();

const returnLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  keyPrefix: 'return-submit',
  message: 'Too many return requests. Please wait a few minutes.',
});

router.post('/', returnLimiter, returnController.submitReturnRequest);
router.get('/my', authenticateToken, returnController.listMyReturns);

router.get('/', authenticateToken, requireAdmin, returnController.listReturns);
router.get('/:id', authenticateToken, requireAdmin, returnController.getReturnDetails);
router.patch('/:id/status', authenticateToken, requireAdmin, returnController.updateReturnStatus);

export default router;

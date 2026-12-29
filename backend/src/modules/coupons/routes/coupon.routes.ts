import { Router } from 'express';
import * as couponController from '../controllers/coupon.controller.js';
import { authenticateToken, requireAdmin } from '../../../middleware/auth.js';
import { createRateLimiter } from '../../../middleware/security.js';

const router = Router();

const couponValidateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 40,
  keyPrefix: 'coupon-validate',
  message: 'Too many coupon checks. Please wait a moment.',
});

// Public route to validate coupon at checkout
router.post('/validate', couponValidateLimiter, couponController.validateCoupon);

// Admin routes
router.get('/', authenticateToken, requireAdmin, couponController.listCoupons);
router.post('/', authenticateToken, requireAdmin, couponController.createCoupon);
router.put('/:id', authenticateToken, requireAdmin, couponController.updateCoupon);
router.patch('/:id/status', authenticateToken, requireAdmin, couponController.toggleCouponStatus);
router.delete('/:id', authenticateToken, requireAdmin, couponController.deleteCoupon);

export default router;

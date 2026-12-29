import { Router } from 'express';
import * as orderController from '../controllers/order.controller.js';
import { authenticateToken, optionalAuthenticateToken, requireAdmin } from '../../../middleware/auth.js';
import { createRateLimiter } from '../../../middleware/security.js';

const router = Router();

const checkoutLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  keyPrefix: 'checkout',
  message: 'Too many order requests. Please wait a moment and try again.',
});

const orderLookupLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 60,
  keyPrefix: 'order-lookup',
  message: 'Too many order lookup attempts. Please wait a moment.',
});

router.get('/', authenticateToken, requireAdmin, orderController.listOrders);
router.get('/my', authenticateToken, orderController.listMyOrders);
router.post('/razorpay/webhook', orderController.handleRazorpayWebhook);
router.post('/razorpay/create', checkoutLimiter, optionalAuthenticateToken, orderController.createRazorpayOrder);
router.post('/razorpay/verify', checkoutLimiter, optionalAuthenticateToken, orderController.verifyRazorpayPayment);
router.get('/:id/invoice', orderLookupLimiter, optionalAuthenticateToken, orderController.getOrderInvoice);
router.post('/:id/cancel', orderLookupLimiter, optionalAuthenticateToken, orderController.cancelOrder);
router.post('/:id/resend-email', authenticateToken, requireAdmin, orderController.resendOrderEmail);
router.get('/:id', orderLookupLimiter, optionalAuthenticateToken, orderController.getOrder);
router.post('/', checkoutLimiter, optionalAuthenticateToken, orderController.createOrder);
router.patch('/:id/status', authenticateToken, requireAdmin, orderController.updateStatus);
router.patch('/:id/payment-status', authenticateToken, requireAdmin, orderController.updatePaymentStatus);

export default router;

import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { authenticateToken } from '../../../middleware/auth.js';
import { createRateLimiter } from '../../../middleware/security.js';

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});

const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  keyPrefix: 'otp',
  message: 'Too many verification code requests. Please wait a few minutes and try again.',
});

router.post('/login', authLimiter, authController.login);
router.post('/register', authLimiter, authController.register);
router.post('/logout', authenticateToken, authController.logout);
router.post('/otp/request', otpLimiter, authController.requestLoginOtp);
router.post('/otp/login', authLimiter, authController.verifyLoginOtp);
router.post('/verify-email/request', authenticateToken, otpLimiter, authController.requestEmailVerificationOtp);
router.post('/verify-email/confirm', authenticateToken, authLimiter, authController.confirmEmailVerificationOtp);
router.post('/forgot-password', otpLimiter, authController.forgotPassword);
router.post('/reset-password', authLimiter, authController.resetPassword);
router.post('/change-password', authenticateToken, authController.changePassword);
router.get('/me', authenticateToken, authController.getMe);
router.patch('/me', authenticateToken, authController.updateProfile);

export default router;

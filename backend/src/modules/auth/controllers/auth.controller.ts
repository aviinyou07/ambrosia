import crypto from 'node:crypto';
import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import * as authQueries from '../queries/auth.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { AuthenticatedRequest } from '../../../middleware/auth.js';
import { getJwtSecret, isNonEmptyString, isValidEmail } from '../../../utils/validation.js';
import {
  isMailConfigured,
  sendOtpEmail,
  sendPasswordChangedAlertEmail,
  sendPasswordResetOtpEmail,
} from '../../../services/mail.service.js';

const OTP_TTL_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

const generateToken = (user: {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'customer';
  token_version?: number;
}) => {
  const secret = getJwtSecret();
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      tv: Number(user.token_version ?? 1),
    },
    secret,
    { expiresIn: '7d', algorithm: 'HS256' }
  );
};

const serializeUser = (user: any) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  email_verified: Boolean(user.email_verified),
});

const hashOtp = (email: string, purpose: string, code: string): string =>
  crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${email.trim().toLowerCase()}:${purpose}:${code.trim()}`)
    .digest('hex');

const verifyAndConsumeOtp = async (
  email: string,
  purpose: string,
  rawOtp: unknown
): Promise<{ ok: true } | { ok: false; status: number; message: string }> => {
  const code = typeof rawOtp === 'string' ? rawOtp.trim() : '';
  if (!/^\d{6}$/.test(code)) {
    return { ok: false, status: 400, message: 'Please enter the 6-digit verification code' };
  }

  const record = await authQueries.getLatestActiveOtp(email, purpose);
  if (!record) {
    return { ok: false, status: 400, message: 'Verification code is invalid or expired. Please request a new one.' };
  }
  if (new Date(record.expires_at).getTime() <= Date.now()) {
    await authQueries.markOtpConsumed(record.id);
    return { ok: false, status: 400, message: 'Verification code has expired. Please request a new one.' };
  }
  if (Number(record.attempts) >= MAX_OTP_ATTEMPTS) {
    await authQueries.markOtpConsumed(record.id);
    return { ok: false, status: 429, message: 'Too many incorrect attempts. Please request a new code.' };
  }

  const expectedHash = hashOtp(email, purpose, code);
  const expectedBuf = Buffer.from(expectedHash, 'utf8');
  const storedBuf = Buffer.from(String(record.code_hash), 'utf8');
  const matched =
    expectedBuf.length === storedBuf.length && crypto.timingSafeEqual(expectedBuf, storedBuf);

  if (!matched) {
    await authQueries.incrementOtpAttempts(record.id);
    return { ok: false, status: 400, message: 'Incorrect verification code' };
  }

  await authQueries.markOtpConsumed(record.id);
  return { ok: true };
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body || {};
    if (!isValidEmail(email) || typeof password !== 'string' || password.length === 0 || password.length > 128) {
      return sendError(res, 'Valid email and password are required', 400);
    }

    const user = await authQueries.findUserByEmail(email);
    if (!user) {
      return sendError(res, 'Invalid email or password', 401);
    }
    if (user.is_blocked) {
      return sendError(res, 'Your account has been suspended. Please contact customer care.', 403);
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return sendError(res, 'Invalid email or password', 401);
    }

    const token = generateToken(user);
    return sendSuccess(res, { token, user: serializeUser(user) }, 'Signed in successfully');
  } catch (error) {
    return sendError(res, 'Login failed', 500, error);
  }
};

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password, phone } = req.body || {};
    if (!isNonEmptyString(name, 150) || name.trim().length < 2) {
      return sendError(res, 'Name must be between 2 and 150 characters', 400);
    }
    if (!isValidEmail(email)) {
      return sendError(res, 'Please provide a valid email address', 400);
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      return sendError(res, 'Password must be between 6 and 128 characters', 400);
    }
    if (phone !== undefined && phone !== null && (typeof phone !== 'string' || phone.trim().length > 50)) {
      return sendError(res, 'Phone number must be 50 characters or fewer', 400);
    }

    const existing = await authQueries.findUserByEmail(email);
    if (existing) {
      return sendError(res, 'An account with this email already exists', 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const newUser = await authQueries.createUser(
      name.trim(),
      email.trim().toLowerCase(),
      passwordHash,
      typeof phone === 'string' ? phone.trim() : '',
      'customer'
    );

    const token = generateToken(newUser);
    return sendSuccess(res, { token, user: serializeUser(newUser) }, 'Account created successfully', 201);
  } catch (error) {
    return sendError(res, 'Registration failed', 500, error);
  }
};

export const logout = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user?.id) {
      await authQueries.bumpTokenVersion(req.user.id);
    }
    return sendSuccess(res, { loggedOut: true }, 'Signed out successfully');
  } catch (error) {
    return sendError(res, 'Logout failed', 500, error);
  }
};

export const requestLoginOtp = async (req: Request, res: Response) => {
  try {
    if (!isMailConfigured()) {
      return sendError(res, 'Email OTP delivery is not configured yet.', 503);
    }

    const { email } = req.body || {};
    if (!isValidEmail(email)) {
      return sendError(res, 'Please provide a valid email address', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await authQueries.findUserByEmail(normalizedEmail);
    const genericMsg = 'If an eligible account exists for this email, a verification code has been sent.';

    if (!user || user.role === 'admin' || user.is_blocked) {
      return sendSuccess(res, { sent: true, expiresInMinutes: OTP_TTL_MINUTES }, genericMsg);
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const otpRecord = await authQueries.createEmailOtp(
      normalizedEmail,
      'login_otp',
      hashOtp(normalizedEmail, 'login_otp', code),
      OTP_TTL_MINUTES
    );

    const mailRes = await sendOtpEmail({
      to: normalizedEmail,
      code,
      expiresMinutes: OTP_TTL_MINUTES,
      purposeLabel: 'Sign-In',
    });

    if (!mailRes.ok) {
      await authQueries.markOtpConsumed(otpRecord.id);
      return sendError(
        res,
        `Could not send verification email: ${mailRes.error || 'mail service error'}`,
        502
      );
    }

    return sendSuccess(res, { sent: true, expiresInMinutes: OTP_TTL_MINUTES }, genericMsg);
  } catch (error) {
    return sendError(res, 'Failed to send verification code', 500, error);
  }
};

export const verifyLoginOtp = async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body || {};
    if (!isValidEmail(email)) {
      return sendError(res, 'Please provide a valid email address', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const check = await verifyAndConsumeOtp(normalizedEmail, 'login_otp', otp);
    if (!check.ok) {
      return sendError(res, check.message, check.status);
    }

    const user = await authQueries.findUserByEmail(normalizedEmail);
    if (!user || user.role === 'admin' || user.is_blocked) {
      return sendError(res, 'Account unavailable for OTP login', 403);
    }

    const verifiedUser = user.email_verified ? user : await authQueries.markUserEmailVerified(user.id);
    const mergedUser = { ...user, ...verifiedUser };
    const token = generateToken(mergedUser);
    return sendSuccess(res, { token, user: serializeUser(mergedUser) }, 'Signed in successfully');
  } catch (error) {
    return sendError(res, 'OTP sign-in failed', 500, error);
  }
};

export const requestEmailVerificationOtp = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }
    if (!isMailConfigured()) {
      return sendError(res, 'Email delivery is not configured yet.', 503);
    }
    const user = await authQueries.findUserById(req.user.id);
    if (!user) {
      return sendError(res, 'Account not found', 404);
    }
    if (user.email_verified) {
      return sendSuccess(res, { alreadyVerified: true }, 'Email is already verified');
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const otpRecord = await authQueries.createEmailOtp(
      user.email,
      'email_verify',
      hashOtp(user.email, 'email_verify', code),
      OTP_TTL_MINUTES
    );

    const mailRes = await sendOtpEmail({
      to: user.email,
      code,
      expiresMinutes: OTP_TTL_MINUTES,
      purposeLabel: 'Email Verification',
    });

    if (!mailRes.ok) {
      await authQueries.markOtpConsumed(otpRecord.id);
      return sendError(res, `Could not send verification email: ${mailRes.error || 'mail service error'}`, 502);
    }

    return sendSuccess(
      res,
      { sent: true, expiresInMinutes: OTP_TTL_MINUTES },
      'Verification code sent to your email.'
    );
  } catch (error) {
    return sendError(res, 'Failed to send verification email', 500, error);
  }
};

export const confirmEmailVerificationOtp = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }
    const check = await verifyAndConsumeOtp(req.user.email, 'email_verify', req.body?.otp);
    if (!check.ok) {
      return sendError(res, check.message, check.status);
    }
    const updated = await authQueries.markUserEmailVerified(req.user.id);
    return sendSuccess(res, { user: serializeUser(updated) }, 'Email verified successfully');
  } catch (error) {
    return sendError(res, 'Failed to verify email', 500, error);
  }
};

export const forgotPassword = async (req: Request, res: Response) => {
  try {
    if (!isMailConfigured()) {
      return sendError(res, 'Password reset email delivery is not configured yet.', 503);
    }

    const { email } = req.body || {};
    if (!isValidEmail(email)) {
      return sendError(res, 'Please provide a valid email address', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await authQueries.findUserByEmail(normalizedEmail);
    const genericMsg = 'If an account exists for this email, a password reset code has been sent.';

    if (!user || user.is_blocked) {
      return sendSuccess(res, { sent: true, expiresInMinutes: OTP_TTL_MINUTES }, genericMsg);
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const otpRecord = await authQueries.createEmailOtp(
      normalizedEmail,
      'password_reset',
      hashOtp(normalizedEmail, 'password_reset', code),
      OTP_TTL_MINUTES
    );

    const mailRes = await sendPasswordResetOtpEmail({
      to: normalizedEmail,
      code,
      expiresMinutes: OTP_TTL_MINUTES,
    });

    if (!mailRes.ok) {
      await authQueries.markOtpConsumed(otpRecord.id);
      return sendError(
        res,
        `Could not send password reset email: ${mailRes.error || 'mail service error'}`,
        502
      );
    }

    return sendSuccess(res, { sent: true, expiresInMinutes: OTP_TTL_MINUTES }, genericMsg);
  } catch (error) {
    return sendError(res, 'Failed to process password reset request', 500, error);
  }
};

export const resetPassword = async (req: Request, res: Response) => {
  try {
    const { email, otp, new_password } = req.body || {};
    if (!isValidEmail(email)) {
      return sendError(res, 'Please provide a valid email address', 400);
    }
    if (typeof new_password !== 'string' || new_password.length < 6 || new_password.length > 128) {
      return sendError(res, 'New password must be between 6 and 128 characters', 400);
    }

    const normalizedEmail = email.trim().toLowerCase();
    const check = await verifyAndConsumeOtp(normalizedEmail, 'password_reset', otp);
    if (!check.ok) {
      return sendError(res, check.message, check.status);
    }

    const user = await authQueries.findUserByEmail(normalizedEmail);
    if (!user) {
      return sendError(res, 'Account not found', 404);
    }
    if (user.role === 'admin' && new_password.length < 8) {
      return sendError(res, 'Admin password must be at least 8 characters', 400);
    }

    const passwordHash = await bcrypt.hash(new_password, 12);
    await authQueries.updateUserPasswordHash(user.id, passwordHash);
    await authQueries.markUserEmailVerified(user.id);
    void sendPasswordChangedAlertEmail({ to: normalizedEmail, name: user.name });

    return sendSuccess(res, { reset: true }, 'Password updated successfully. You can now sign in.');
  } catch (error) {
    return sendError(res, 'Failed to reset password', 500, error);
  }
};

export const changePassword = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }

    const { current_password, new_password } = req.body || {};
    if (typeof current_password !== 'string' || !current_password) {
      return sendError(res, 'Current password is required', 400);
    }
    if (typeof new_password !== 'string' || new_password.length < 6 || new_password.length > 128) {
      return sendError(res, 'New password must be between 6 and 128 characters', 400);
    }

    const user = await authQueries.findUserByEmail(req.user.email);
    if (!user) {
      return sendError(res, 'Account not found', 404);
    }

    const isMatch = await bcrypt.compare(current_password, user.password_hash);
    if (!isMatch) {
      return sendError(res, 'Current password is incorrect', 401);
    }

    const passwordHash = await bcrypt.hash(new_password, 12);
    const updated = await authQueries.updateUserPasswordHash(user.id, passwordHash);
    const freshToken = generateToken({ ...user, token_version: updated?.token_version });
    void sendPasswordChangedAlertEmail({ to: user.email, name: user.name });

    return sendSuccess(
      res,
      { updated: true, token: freshToken },
      'Password changed successfully'
    );
  } catch (error) {
    return sendError(res, 'Failed to change password', 500, error);
  }
};

export const updateProfile = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }
    const { name, phone } = req.body || {};
    if (!isNonEmptyString(name, 150) || name.trim().length < 2) {
      return sendError(res, 'Name must be between 2 and 150 characters', 400);
    }
    if (phone !== undefined && phone !== null && (typeof phone !== 'string' || phone.trim().length > 50)) {
      return sendError(res, 'Phone number must be 50 characters or fewer', 400);
    }

    const updated = await authQueries.updateUserProfile(
      req.user.id,
      name,
      typeof phone === 'string' ? phone : ''
    );
    return sendSuccess(res, serializeUser(updated), 'Profile updated successfully');
  } catch (error) {
    return sendError(res, 'Failed to update profile', 500, error);
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }
    const profile = await authQueries.findUserById(req.user.id);
    if (!profile) {
      return sendError(res, 'User not found', 404);
    }
    return sendSuccess(res, serializeUser(profile));
  } catch (error) {
    return sendError(res, 'Failed to fetch user profile', 500, error);
  }
};

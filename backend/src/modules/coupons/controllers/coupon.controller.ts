import { Request, Response } from 'express';
import * as couponQueries from '../queries/coupon.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { isNonEmptyString, isValidUuid } from '../../../utils/validation.js';

export const listCoupons = async (_req: Request, res: Response) => {
  try {
    const coupons = await couponQueries.getAllCoupons();
    return sendSuccess(res, coupons);
  } catch (error) {
    return sendError(res, 'Failed to fetch coupons', 500, error);
  }
};

export const validateCoupon = async (req: Request, res: Response) => {
  try {
    const { code, cartTotal = 0 } = req.body || {};
    if (!isNonEmptyString(code, 50)) {
      return sendError(res, 'Coupon code is required', 400);
    }
    const numericCartTotal = Number(cartTotal);
    if (!Number.isFinite(numericCartTotal) || numericCartTotal < 0) {
      return sendError(res, 'Cart total must be a non-negative number', 400);
    }

    const coupon = await couponQueries.findCouponByCode(code);
    if (!coupon) {
      return sendError(res, 'Invalid coupon code', 404);
    }

    if (!coupon.is_active) {
      return sendError(res, 'This coupon is no longer active', 400);
    }

    if (coupon.starts_at && new Date(coupon.starts_at) > new Date()) {
      return sendError(res, 'This coupon is not active yet', 400);
    }

    if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
      return sendError(res, 'This coupon has expired', 400);
    }

    if (coupon.usage_limit && coupon.times_used >= coupon.usage_limit) {
      return sendError(res, 'This coupon usage limit has been reached', 400);
    }

    const minOrder = parseFloat(coupon.min_order_value || '0');
    if (numericCartTotal < minOrder) {
      return sendError(res, `Minimum order value for this coupon is ₹${minOrder.toLocaleString('en-IN')}`, 400);
    }

    let discountAmount = 0;
    const discountVal = parseFloat(coupon.discount_value);
    if (coupon.discount_type === 'percentage') {
      discountAmount = Math.round((numericCartTotal * discountVal) / 100);
      if (coupon.max_discount_amount !== null && coupon.max_discount_amount !== undefined) {
        const cap = parseFloat(coupon.max_discount_amount);
        if (Number.isFinite(cap) && cap > 0) {
          discountAmount = Math.min(discountAmount, cap);
        }
      }
    } else {
      discountAmount = Math.min(discountVal, numericCartTotal);
    }
    discountAmount = Math.min(discountAmount, numericCartTotal);

    return sendSuccess(res, {
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: discountVal,
      discountAmount,
      couponId: coupon.id,
    }, 'Coupon applied successfully');
  } catch (error) {
    return sendError(res, 'Failed to validate coupon', 500, error);
  }
};

const parseCouponInput = (body: any, requireAll: boolean, fallbackType?: string, fallbackValue?: number) => {
  const {
    code,
    discount_type,
    discount_value,
    min_order_value,
    max_discount_amount,
    usage_limit,
    starts_at,
    expires_at,
    is_active,
  } = body || {};

  if (requireAll && (!isNonEmptyString(code, 50) || !discount_type || discount_value === undefined)) {
    return { error: 'Code, discount type, and discount value are required' };
  }
  if ('code' in body && !isNonEmptyString(code, 50)) {
    return { error: 'Coupon code must be 1-50 characters' };
  }
  if ('discount_type' in body && !['percentage', 'fixed'].includes(discount_type)) {
    return { error: 'discount_type must be percentage or fixed' };
  }

  const effectiveType = discount_type || fallbackType || 'fixed';
  let parsedDiscountVal: number | undefined;
  if ('discount_value' in body) {
    parsedDiscountVal = Number(discount_value);
    if (!Number.isFinite(parsedDiscountVal) || parsedDiscountVal <= 0) {
      return { error: 'discount_value must be a positive number' };
    }
  }
  const effectiveValue = parsedDiscountVal !== undefined ? parsedDiscountVal : Number(fallbackValue);
  if (effectiveType === 'percentage' && Number.isFinite(effectiveValue) && effectiveValue > 100) {
    return { error: 'Percentage discount cannot exceed 100%' };
  }

  let parsedMinOrder: number | undefined;
  if ('min_order_value' in body && min_order_value !== '' && min_order_value !== null) {
    parsedMinOrder = Number(min_order_value);
    if (!Number.isFinite(parsedMinOrder) || parsedMinOrder < 0) {
      return { error: 'min_order_value must be a non-negative number' };
    }
  }

  let parsedMaxDiscount: number | null | undefined;
  if ('max_discount_amount' in body) {
    if (max_discount_amount === '' || max_discount_amount === null || max_discount_amount === undefined) {
      parsedMaxDiscount = null;
    } else {
      const m = Number(max_discount_amount);
      if (!Number.isFinite(m) || m <= 0) {
        return { error: 'max_discount_amount must be a positive number' };
      }
      parsedMaxDiscount = m;
    }
  }

  let parsedUsageLimit: number | null | undefined;
  if ('usage_limit' in body) {
    if (usage_limit === '' || usage_limit === null || usage_limit === undefined) {
      parsedUsageLimit = null;
    } else {
      const n = Number(usage_limit);
      if (!Number.isInteger(n) || n < 1) {
        return { error: 'usage_limit must be a positive integer' };
      }
      parsedUsageLimit = n;
    }
  }

  const parseDateField = (val: unknown, label: string): { val?: string | null; err?: string } => {
    if (!val) return { val: null };
    const d = new Date(String(val));
    if (Number.isNaN(d.getTime())) return { err: `${label} must be a valid date` };
    return { val: d.toISOString() };
  };

  let parsedStartsAt: string | null | undefined;
  if ('starts_at' in body) {
    const r = parseDateField(starts_at, 'starts_at');
    if (r.err) return { error: r.err };
    parsedStartsAt = r.val;
  }

  let parsedExpiresAt: string | null | undefined;
  if ('expires_at' in body) {
    const r = parseDateField(expires_at, 'expires_at');
    if (r.err) return { error: r.err };
    parsedExpiresAt = r.val;
  }

  if (parsedStartsAt && parsedExpiresAt && new Date(parsedExpiresAt) <= new Date(parsedStartsAt)) {
    return { error: 'expires_at must be later than starts_at' };
  }
  if ('is_active' in body && typeof is_active !== 'boolean') {
    return { error: 'is_active must be a boolean' };
  }

  return {
    data: {
      ...(code ? { code } : {}),
      ...(discount_type ? { discount_type } : {}),
      ...(parsedDiscountVal !== undefined ? { discount_value: parsedDiscountVal } : {}),
      ...(parsedMinOrder !== undefined ? { min_order_value: parsedMinOrder } : {}),
      ...(parsedMaxDiscount !== undefined ? { max_discount_amount: parsedMaxDiscount } : {}),
      ...(parsedUsageLimit !== undefined ? { usage_limit: parsedUsageLimit } : {}),
      ...(parsedStartsAt !== undefined ? { starts_at: parsedStartsAt } : {}),
      ...(parsedExpiresAt !== undefined ? { expires_at: parsedExpiresAt } : {}),
      ...(typeof is_active === 'boolean' ? { is_active } : {}),
    },
  };
};

export const createCoupon = async (req: Request, res: Response) => {
  try {
    const parsed = parseCouponInput(req.body, true);
    if (parsed.error || !parsed.data) {
      return sendError(res, parsed.error || 'Invalid coupon payload', 400);
    }

    const existing = await couponQueries.findCouponByCode(parsed.data.code!);
    if (existing) {
      return sendError(res, `Coupon code '${parsed.data.code!.toUpperCase()}' already exists`, 409);
    }

    const created = await couponQueries.createCoupon({
      code: parsed.data.code!,
      discount_type: parsed.data.discount_type!,
      discount_value: parsed.data.discount_value!,
      min_order_value: parsed.data.min_order_value ?? 0,
      max_discount_amount: parsed.data.max_discount_amount ?? null,
      usage_limit: parsed.data.usage_limit ?? null,
      starts_at: parsed.data.starts_at ?? null,
      expires_at: parsed.data.expires_at ?? null,
    });

    return sendSuccess(res, created, 'Coupon created successfully', 201);
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'Coupon code already exists', 409);
    }
    return sendError(res, 'Failed to create coupon', 500, error);
  }
};

export const updateCoupon = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid coupon ID format', 400);
    }

    const existing = await couponQueries.findCouponById(id);
    if (!existing) {
      return sendError(res, 'Coupon not found', 404);
    }

    const parsed = parseCouponInput(
      req.body,
      false,
      existing.discount_type,
      Number(existing.discount_value)
    );
    if (parsed.error || !parsed.data) {
      return sendError(res, parsed.error || 'Invalid coupon payload', 400);
    }

    const updated = await couponQueries.updateCoupon(id, parsed.data);
    return sendSuccess(res, updated, 'Coupon updated successfully');
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'Coupon code already exists', 409);
    }
    return sendError(res, 'Failed to update coupon', 500, error);
  }
};

export const toggleCouponStatus = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid coupon ID format', 400);
    }
    const { is_active } = req.body || {};
    if (typeof is_active !== 'boolean') {
      return sendError(res, 'is_active must be a boolean', 400);
    }
    const updated = await couponQueries.toggleCouponStatus(id, is_active);
    if (!updated) {
      return sendError(res, 'Coupon not found', 404);
    }
    return sendSuccess(res, updated, `Coupon ${updated.is_active ? 'activated' : 'deactivated'} successfully`);
  } catch (error) {
    return sendError(res, 'Failed to update coupon status', 500, error);
  }
};

export const deleteCoupon = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid coupon ID format', 400);
    }
    const deleted = await couponQueries.deleteCoupon(id);
    if (!deleted) {
      return sendError(res, 'Coupon not found', 404);
    }
    return sendSuccess(res, { id }, 'Coupon deleted successfully');
  } catch (error) {
    return sendError(res, 'Failed to delete coupon', 500, error);
  }
};

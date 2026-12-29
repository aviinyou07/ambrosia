import crypto from 'node:crypto';
import { Request, Response } from 'express';
import * as orderQueries from '../queries/order.queries.js';
import { query } from '../../../config/db.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { AuthenticatedRequest } from '../../../middleware/auth.js';
import { isNonEmptyString, isValidEmail, parsePagination } from '../../../utils/validation.js';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../../../services/mail.service.js';

const VALID_ORDER_STATUSES = ['Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const VALID_PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

const getRazorpayCreds = () => {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return keyId && keySecret ? { keyId, keySecret } : null;
};

const validateCustomerAndAddress = (body: any) => {
  const { customer_name, customer_email, customer_phone, shipping_address } = body || {};
  if (!isNonEmptyString(customer_name, 150)) {
    return 'Customer name is required';
  }
  if (!isValidEmail(customer_email)) {
    return 'Valid customer email is required';
  }
  if (!isNonEmptyString(customer_phone, 50) || customer_phone.replace(/\D/g, '').length < 10) {
    return 'A valid 10+ digit phone number is required';
  }
  if (!shipping_address || typeof shipping_address !== 'object') {
    return 'Shipping address is required';
  }
  const addrText = shipping_address.address || shipping_address.street;
  const pin = String(shipping_address.pincode || '').trim();
  if (!isNonEmptyString(addrText, 500) || !isNonEmptyString(shipping_address.city, 100) || !/^\d{6}$/.test(pin)) {
    return 'Complete shipping address, city, and valid 6-digit PIN code are required';
  }
  return null;
};

const sanitizeAddressPayload = (raw: Record<string, any>) => ({
  fullName: typeof raw.fullName === 'string' ? raw.fullName.trim().slice(0, 150) : undefined,
  address: String(raw.address || raw.street || '').trim().slice(0, 500),
  city: String(raw.city || '').trim().slice(0, 100),
  state: String(raw.state || '').trim().slice(0, 100),
  pincode: String(raw.pincode || '').trim().slice(0, 20),
  phone: typeof raw.phone === 'string' ? raw.phone.trim().slice(0, 50) : undefined,
});

const fireOrderConfirmationMail = (order: any, methodLabel: string) => {
  void sendOrderConfirmationEmail({
    to: order.customer_email,
    customerName: order.customer_name,
    orderId: order.id,
    total: Number(order.total),
    paymentMethod: methodLabel,
    items: order.items,
    shippingAddress: order.shipping_address,
  });
};

const verifyOrderViewerAccess = (req: AuthenticatedRequest, order: any): boolean => {
  if (!order) return false;
  if (req.user?.role === 'admin') return true;
  if (
    req.user &&
    ((order.user_id && order.user_id === req.user.id) ||
      (req.user.email_verified && order.customer_email.toLowerCase() === req.user.email.toLowerCase()))
  ) {
    return true;
  }
  const emailQuery = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';
  return Boolean(emailQuery && order.customer_email.toLowerCase() === emailQuery);
};

export const listOrders = async (req: Request, res: Response) => {
  try {
    const { status, search, limit, offset } = req.query;
    const pagination = parsePagination(limit, offset, 50, 200);
    if (!pagination) {
      return sendError(res, 'Invalid limit or offset pagination parameters', 400);
    }
    const orders = await orderQueries.getAllOrders(
      status ? String(status) : undefined,
      search ? String(search) : undefined,
      pagination.limit,
      pagination.offset
    );
    return sendSuccess(res, orders);
  } catch (error) {
    return sendError(res, 'Failed to fetch orders', 500, error);
  }
};

export const listMyOrders = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }
    const pagination = parsePagination(req.query.limit, req.query.offset, 50, 100);
    if (!pagination) {
      return sendError(res, 'Invalid pagination parameters', 400);
    }
    const orders = await orderQueries.getOrdersForUser(
      req.user.id,
      req.user.email,
      Boolean(req.user.email_verified),
      pagination.limit,
      pagination.offset
    );
    return sendSuccess(res, orders);
  } catch (error) {
    return sendError(res, 'Failed to fetch your orders', 500, error);
  }
};

export const getOrder = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      return sendError(res, 'Order ID is required', 400);
    }

    const order = await orderQueries.getOrderById(id);
    if (!verifyOrderViewerAccess(req, order)) {
      return sendError(res, 'Order not found or matching email/login required', 404);
    }

    return sendSuccess(res, order);
  } catch (error) {
    return sendError(res, 'Failed to fetch order', 500, error);
  }
};

export const getOrderInvoice = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) {
      return sendError(res, 'Order ID is required', 400);
    }

    const order = await orderQueries.getOrderById(id);
    if (!verifyOrderViewerAccess(req, order)) {
      return sendError(res, 'Order not found or matching email/login required', 404);
    }

    const cmsRes = await query(`SELECT key, data FROM site_sections WHERE key IN ('brand', 'contact_info')`);
    const map: Record<string, any> = {};
    for (const row of cmsRes.rows) map[row.key] = row.data;

    return sendSuccess(res, {
      invoice_number: `INV-${order.id}`,
      issued_at: order.created_at,
      merchant: {
        name: map.brand?.name || 'Ambrosia Vastra',
        website: map.contact_info?.website || map.brand?.website || 'ambrosiavastra.com',
        support_email: map.contact_info?.support_email || map.brand?.support_email || 'care@ambrosiavastra.com',
        atelier_lines: map.contact_info?.atelier_lines || [],
      },
      order,
    });
  } catch (error) {
    return sendError(res, 'Failed to generate invoice', 500, error);
  }
};

export const createOrder = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body || {};
    const validationErr = validateCustomerAndAddress(body);
    if (validationErr) {
      return sendError(res, validationErr, 400);
    }

    const paymentMethod = body.payment_method || 'COD';
    if (paymentMethod !== 'COD') {
      return sendError(res, 'Online payments must be verified via Razorpay checkout', 400);
    }

    const created = await orderQueries.createAuthoritativeOrder({
      user_id: req.user?.id || null,
      customer_name: body.customer_name,
      customer_email: body.customer_email,
      customer_phone: body.customer_phone,
      shipping_address: sanitizeAddressPayload(body.shipping_address),
      items: body.items,
      coupon_code: body.coupon_code,
      payment_method: 'COD',
      payment_status: 'Pending',
    });

    fireOrderConfirmationMail(created, 'Cash on Delivery');
    return sendSuccess(res, created, 'Order placed successfully', 201);
  } catch (error: any) {
    if (error instanceof orderQueries.OrderValidationError) {
      return sendError(res, error.message, error.statusCode);
    }
    return sendError(res, 'Failed to place order', 500, error);
  }
};

export const createRazorpayOrder = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const creds = getRazorpayCreds();
    if (!creds) {
      return sendError(
        res,
        'Online payments are temporarily unavailable. Please choose Cash on Delivery.',
        503
      );
    }

    const body = req.body || {};
    const validationErr = validateCustomerAndAddress(body);
    if (validationErr) {
      return sendError(res, validationErr, 400);
    }

    const quote = await orderQueries.previewOrderQuote(body.items, body.coupon_code);
    const amountPaise = Math.round(quote.total * 100);
    if (amountPaise < 100) {
      return sendError(res, 'Order total must be at least ₹1 for online payment', 400);
    }

    const receipt = `amb_${crypto.randomBytes(6).toString('hex')}`;
    const authHeader = `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`;

    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt,
        notes: {
          customer_email: String(body.customer_email).trim().toLowerCase(),
          coupon_code: quote.couponCode || '',
        },
      }),
    });

    const rzpData: any = await rzpRes.json().catch(() => null);
    if (!rzpRes.ok || !rzpData?.id) {
      console.error('[razorpay] order create failed:', rzpRes.status, rzpData);
      return sendError(res, 'Failed to initiate Razorpay payment. Please try again.', 502);
    }

    const safeMethod = ['UPI', 'Card', 'Razorpay'].includes(body.payment_method)
      ? body.payment_method
      : 'Razorpay';

    await orderQueries.savePendingCheckout({
      razorpay_order_id: rzpData.id,
      user_id: req.user?.id || null,
      customer_name: body.customer_name,
      customer_email: body.customer_email,
      customer_phone: body.customer_phone,
      shipping_address: sanitizeAddressPayload(body.shipping_address),
      items: body.items,
      quote,
      payment_method: safeMethod,
    });

    return sendSuccess(res, {
      razorpayOrderId: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency || 'INR',
      keyId: creds.keyId,
      pricing: {
        subtotal: quote.subtotal,
        discount: quote.discount,
        shippingFee: quote.shippingFee,
        total: quote.total,
        couponCode: quote.couponCode,
      },
    }, 'Razorpay order created');
  } catch (error: any) {
    if (error instanceof orderQueries.OrderValidationError) {
      return sendError(res, error.message, error.statusCode);
    }
    return sendError(res, 'Failed to initiate payment', 500, error);
  }
};

export const verifyRazorpayPayment = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const creds = getRazorpayCreds();
    if (!creds) {
      return sendError(res, 'Razorpay is not configured on the server', 503);
    }

    const body = req.body || {};
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, payment_method } = body;

    if (
      !isNonEmptyString(razorpay_order_id, 100) ||
      !isNonEmptyString(razorpay_payment_id, 100) ||
      !isNonEmptyString(razorpay_signature, 200)
    ) {
      return sendError(res, 'Missing Razorpay payment verification parameters', 400);
    }

    // 1. Verify HMAC SHA256 signature
    const expectedSig = crypto
      .createHmac('sha256', creds.keySecret)
      .update(`${razorpay_order_id.trim()}|${razorpay_payment_id.trim()}`)
      .digest('hex');

    const providedBuf = Buffer.from(razorpay_signature.trim(), 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      return sendError(res, 'Payment signature verification failed', 400);
    }

    // Idempotent check
    const existingOrder = await orderQueries.getOrderByRazorpayOrderId(razorpay_order_id.trim());
    if (existingOrder) {
      return sendSuccess(res, existingOrder, 'Order already confirmed');
    }

    const pending = await orderQueries.getPendingCheckout(razorpay_order_id.trim());
    const authHeader = `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`;

    const orderItems = pending?.items || body.items;
    const couponCode = pending ? pending.coupon_code : body.coupon_code;
    const expectedTotal = pending
      ? Number(pending.total)
      : (await orderQueries.previewOrderQuote(body.items, body.coupon_code)).total;

    if (!pending) {
      const validationErr = validateCustomerAndAddress(body);
      if (validationErr) return sendError(res, validationErr, 400);
    }

    const expectedPaise = Math.round(expectedTotal * 100);
    const rzpOrderRes = await fetch(
      `https://api.razorpay.com/v1/orders/${encodeURIComponent(razorpay_order_id.trim())}`,
      { headers: { Authorization: authHeader } }
    );
    const rzpOrder: any = await rzpOrderRes.json().catch(() => null);
    if (!rzpOrderRes.ok || !rzpOrder) {
      return sendError(res, 'Unable to verify payment order with Razorpay', 502);
    }
    if (Number(rzpOrder.amount) !== expectedPaise || rzpOrder.currency !== 'INR') {
      return sendError(res, 'Payment amount mismatch detected. Please contact support.', 400);
    }

    const rzpPaymentRes = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id.trim())}`,
      { headers: { Authorization: authHeader } }
    );
    const rzpPayment: any = await rzpPaymentRes.json().catch(() => null);
    if (
      !rzpPaymentRes.ok ||
      !rzpPayment ||
      rzpPayment.order_id !== razorpay_order_id.trim() ||
      !['captured', 'authorized'].includes(rzpPayment.status)
    ) {
      return sendError(res, 'Payment has not been completed in Razorpay', 400);
    }

    const safeMethod = ['UPI', 'Card', 'Razorpay'].includes(pending?.payment_method || payment_method)
      ? (pending?.payment_method || payment_method)
      : 'Razorpay';

    const created = await orderQueries.createAuthoritativeOrder({
      user_id: pending?.user_id || req.user?.id || null,
      customer_name: pending?.customer_name || body.customer_name,
      customer_email: pending?.customer_email || body.customer_email,
      customer_phone: pending?.customer_phone || body.customer_phone,
      shipping_address: pending?.shipping_address || sanitizeAddressPayload(body.shipping_address),
      items: orderItems,
      coupon_code: couponCode || undefined,
      payment_method: safeMethod,
      payment_status: 'Paid',
      razorpay_order_id: razorpay_order_id.trim(),
      razorpay_payment_id: razorpay_payment_id.trim(),
    });

    fireOrderConfirmationMail(created, safeMethod);
    return sendSuccess(res, created, 'Payment verified and order placed successfully', 201);
  } catch (error: any) {
    if (error instanceof orderQueries.OrderValidationError) {
      return sendError(res, error.message, error.statusCode);
    }
    return sendError(res, 'Failed to verify payment', 500, error);
  }
};

export const handleRazorpayWebhook = async (req: Request, res: Response) => {
  try {
    const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!webhookSecret) {
      return sendError(res, 'Webhook secret not configured', 503);
    }

    const signature = String(req.headers['x-razorpay-signature'] || '').trim();
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!signature || !rawBody) {
      return sendError(res, 'Invalid webhook payload or signature header', 400);
    }

    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const providedBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      return sendError(res, 'Invalid webhook signature', 400);
    }

    const event = req.body || {};
    const eventType = String(event.event || '');
    if (!['payment.captured', 'order.paid'].includes(eventType)) {
      return sendSuccess(res, { ignored: true }, 'Event ignored');
    }

    const paymentEntity = event.payload?.payment?.entity;
    const orderEntity = event.payload?.order?.entity;
    const razorpayOrderId = String(paymentEntity?.order_id || orderEntity?.id || '').trim();
    const razorpayPaymentId = String(paymentEntity?.id || '').trim();

    if (!razorpayOrderId) {
      return sendSuccess(res, { ignored: true }, 'No razorpay_order_id present');
    }

    const existingOrder = await orderQueries.getOrderByRazorpayOrderId(razorpayOrderId);
    if (existingOrder) {
      return sendSuccess(res, { orderId: existingOrder.id }, 'Already processed');
    }

    const pending = await orderQueries.getPendingCheckout(razorpayOrderId);
    if (!pending) {
      return sendSuccess(res, { missingPending: true }, 'No pending checkout record found');
    }

    const created = await orderQueries.createAuthoritativeOrder({
      user_id: pending.user_id,
      customer_name: pending.customer_name,
      customer_email: pending.customer_email,
      customer_phone: pending.customer_phone,
      shipping_address: pending.shipping_address,
      items: pending.items,
      coupon_code: pending.coupon_code || undefined,
      payment_method: pending.payment_method || 'Razorpay',
      payment_status: 'Paid',
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId || null,
    });

    fireOrderConfirmationMail(created, pending.payment_method || 'Razorpay');
    return sendSuccess(res, { orderId: created.id }, 'Order fulfilled via webhook');
  } catch (error) {
    console.error('[razorpay] webhook error:', error);
    return sendError(res, 'Webhook processing failed', 500, error);
  }
};

export const cancelOrder = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) return sendError(res, 'Order ID is required', 400);

    const existing = await orderQueries.getOrderById(id);
    const bodyEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const isAdmin = req.user?.role === 'admin';
    const isOwner = Boolean(
      existing &&
      req.user &&
      ((existing.user_id && existing.user_id === req.user.id) ||
        (req.user.email_verified && existing.customer_email.toLowerCase() === req.user.email.toLowerCase()))
    );
    const matchesEmail = Boolean(existing && bodyEmail && existing.customer_email.toLowerCase() === bodyEmail);

    if (!existing || (!isAdmin && !isOwner && !matchesEmail)) {
      return sendError(res, 'Order not found or unauthorized', 404);
    }

    if (!['Confirmed', 'Processing'].includes(existing.status)) {
      return sendError(
        res,
        `Orders in "${existing.status}" stage cannot be cancelled directly. Please use Return / Exchange after delivery.`,
        400
      );
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 250) : 'Cancelled by customer';
    const updated = await orderQueries.updateOrderStatus(existing.id, 'Cancelled', undefined, undefined, reason);

    if (updated) {
      void sendOrderStatusEmail({
        to: updated.customer_email,
        customerName: updated.customer_name,
        orderId: updated.id,
        status: 'Cancelled',
      });
    }

    return sendSuccess(res, updated, 'Order cancelled cleanly. Stock has been restored.');
  } catch (error: any) {
    if (error instanceof orderQueries.OrderValidationError) {
      return sendError(res, error.message, error.statusCode);
    }
    return sendError(res, 'Failed to cancel order', 500, error);
  }
};

export const updateStatus = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) return sendError(res, 'Order ID is required', 400);
    const { status, tracking_carrier, tracking_number, notify_customer = true } = req.body || {};

    if (!status || !VALID_ORDER_STATUSES.includes(status)) {
      return sendError(res, `Status must be one of: ${VALID_ORDER_STATUSES.join(', ')}`, 400);
    }

    const updated = await orderQueries.updateOrderStatus(
      id,
      status,
      typeof tracking_carrier === 'string' ? tracking_carrier : undefined,
      typeof tracking_number === 'string' ? tracking_number : undefined
    );
    if (!updated) {
      return sendError(res, 'Order not found', 404);
    }

    if (notify_customer !== false) {
      void sendOrderStatusEmail({
        to: updated.customer_email,
        customerName: updated.customer_name,
        orderId: updated.id,
        status: updated.status,
        trackingCarrier: updated.tracking_carrier,
        trackingNumber: updated.tracking_number,
      });
    }

    return sendSuccess(res, updated, 'Order status updated successfully');
  } catch (error: any) {
    if (error instanceof orderQueries.OrderValidationError) {
      return sendError(res, error.message, error.statusCode);
    }
    return sendError(res, 'Failed to update order status', 500, error);
  }
};

export const resendOrderEmail = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) return sendError(res, 'Order ID is required', 400);
    const order = await orderQueries.getOrderById(id);
    if (!order) return sendError(res, 'Order not found', 404);

    const type = String(req.body?.type || 'status');
    const result = type === 'confirmation'
      ? await sendOrderConfirmationEmail({
          to: order.customer_email,
          customerName: order.customer_name,
          orderId: order.id,
          total: Number(order.total),
          paymentMethod: order.payment_method,
          items: order.items,
          shippingAddress: order.shipping_address,
        })
      : await sendOrderStatusEmail({
          to: order.customer_email,
          customerName: order.customer_name,
          orderId: order.id,
          status: order.status,
          trackingCarrier: order.tracking_carrier,
          trackingNumber: order.tracking_number,
        });

    if (!result.ok) {
      return sendError(res, result.error || 'Email delivery failed', 502);
    }
    return sendSuccess(res, { sent: true, id: result.id }, 'Customer email sent');
  } catch (error) {
    return sendError(res, 'Failed to send order email', 500, error);
  }
};

export const updatePaymentStatus = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    if (!id) return sendError(res, 'Order ID is required', 400);
    const { payment_status } = req.body || {};
    if (!payment_status || !VALID_PAYMENT_STATUSES.includes(payment_status)) {
      return sendError(res, `payment_status must be one of: ${VALID_PAYMENT_STATUSES.join(', ')}`, 400);
    }
    const updated = await orderQueries.updatePaymentStatus(id, payment_status);
    if (!updated) {
      return sendError(res, 'Order not found', 404);
    }
    return sendSuccess(res, updated, 'Payment status updated successfully');
  } catch (error) {
    return sendError(res, 'Failed to update payment status', 500, error);
  }
};

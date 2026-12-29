import { Request, Response } from 'express';
import * as returnQueries from '../queries/return.queries.js';
import * as orderQueries from '../../orders/queries/order.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { AuthenticatedRequest } from '../../../middleware/auth.js';
import { isNonEmptyString, isValidEmail, parsePagination } from '../../../utils/validation.js';
import { sendReturnStatusEmail } from '../../../services/mail.service.js';

const VALID_REQUEST_TYPES = ['Return', 'Exchange'];
const VALID_RETURN_STATUSES = ['Pending', 'Approved', 'Rejected', 'Pickup Scheduled', 'Completed', 'Refunded'];
const RETURN_WINDOW_DAYS = 7;

export const listReturns = async (req: Request, res: Response) => {
  try {
    const { status, search, limit, offset } = req.query;
    const pagination = parsePagination(limit, offset, 50, 200);
    if (!pagination) {
      return sendError(res, 'Invalid pagination parameters', 400);
    }
    const returns = await returnQueries.getAllReturns(
      status ? String(status) : undefined,
      search ? String(search) : undefined,
      pagination.limit,
      pagination.offset
    );
    return sendSuccess(res, returns);
  } catch (error) {
    return sendError(res, 'Failed to fetch return requests', 500, error);
  }
};

export const listMyReturns = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      return sendError(res, 'Unauthorized', 401);
    }
    const returns = await returnQueries.getReturnsForUser(req.user.email);
    return sendSuccess(res, returns);
  } catch (error) {
    return sendError(res, 'Failed to fetch your return requests', 500, error);
  }
};

export const getReturnDetails = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    const returnRequest = await returnQueries.getReturnById(id);
    if (!returnRequest) {
      return sendError(res, 'Return request not found', 404);
    }
    return sendSuccess(res, returnRequest);
  } catch (error) {
    return sendError(res, 'Failed to fetch return request details', 500, error);
  }
};

export const submitReturnRequest = async (req: Request, res: Response) => {
  try {
    const { order_id, customer_email, request_type, reason, comments } = req.body || {};
    if (!isNonEmptyString(order_id, 50) || !isValidEmail(customer_email) || !isNonEmptyString(reason, 255)) {
      return sendError(res, 'Valid Order ID, matching email address, and reason are required', 400);
    }
    if (!VALID_REQUEST_TYPES.includes(request_type)) {
      return sendError(res, `request_type must be one of: ${VALID_REQUEST_TYPES.join(', ')}`, 400);
    }
    if (comments !== undefined && comments !== null && typeof comments !== 'string') {
      return sendError(res, 'Comments must be text', 400);
    }

    const order = await orderQueries.getOrderById(order_id);
    if (!order || order.customer_email.toLowerCase() !== customer_email.trim().toLowerCase()) {
      return sendError(res, `Order #${order_id.trim()} not found for that email address`, 404);
    }

    if (order.status !== 'Delivered') {
      return sendError(
        res,
        order.status === 'Cancelled'
          ? 'Cannot raise a return or exchange request for a cancelled order'
          : `Returns & exchanges can only be raised after delivery (current order status: ${order.status})`,
        400
      );
    }

    const ageDays = (Date.now() - new Date(order.created_at).getTime()) / (1000 * 60 * 60 * 24);
    if (ageDays > RETURN_WINDOW_DAYS + 14) {
      return sendError(res, 'The return window for this order has expired.', 400);
    }

    const existingActive = await returnQueries.findActiveReturnForOrder(order.id);
    if (existingActive) {
      return sendError(
        res,
        `An active ${existingActive.status.toLowerCase()} return request (${existingActive.id}) already exists for order #${order.id}`,
        409
      );
    }

    const created = await returnQueries.createReturnRequest({
      order_id: order.id,
      customer_email,
      request_type,
      reason,
      comments: comments || undefined,
    });

    void sendReturnStatusEmail({
      to: created.customer_email,
      returnId: created.id,
      orderId: created.order_id,
      requestType: created.request_type,
      status: 'Pending',
    });

    return sendSuccess(res, created, 'Return request submitted successfully', 201);
  } catch (error) {
    return sendError(res, 'Failed to submit return request', 500, error);
  }
};

export const updateReturnStatus = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '').trim();
    const { status, admin_notes, refund_amount, pickup_tracking } = req.body || {};
    if (!status || !VALID_RETURN_STATUSES.includes(status)) {
      return sendError(res, `Status must be one of: ${VALID_RETURN_STATUSES.join(', ')}`, 400);
    }

    let parsedRefund: number | null | undefined;
    if (refund_amount !== undefined && refund_amount !== null && refund_amount !== '') {
      const n = Number(refund_amount);
      if (!Number.isFinite(n) || n < 0) {
        return sendError(res, 'refund_amount must be a non-negative number', 400);
      }
      parsedRefund = n;
    }

    const updated = await returnQueries.updateReturnStatus(
      id,
      status,
      typeof admin_notes === 'string' ? admin_notes : undefined,
      parsedRefund,
      typeof pickup_tracking === 'string' ? pickup_tracking : undefined
    );
    if (!updated) {
      return sendError(res, 'Return request not found', 404);
    }

    void sendReturnStatusEmail({
      to: updated.customer_email,
      returnId: updated.id,
      orderId: updated.order_id,
      requestType: updated.request_type,
      status: updated.status,
      notes: updated.admin_notes,
    });

    return sendSuccess(res, updated, `Return status updated to ${status}`);
  } catch (error) {
    return sendError(res, 'Failed to update return status', 500, error);
  }
};

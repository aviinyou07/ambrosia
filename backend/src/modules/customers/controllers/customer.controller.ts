import { Request, Response } from 'express';
import * as customerQueries from '../queries/customer.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { AuthenticatedRequest } from '../../../middleware/auth.js';
import { isNonEmptyString, isValidUuid, parsePagination } from '../../../utils/validation.js';

export const listCustomers = async (req: Request, res: Response) => {
  try {
    const { search, limit, offset } = req.query;
    const pagination = parsePagination(limit, offset, 100, 200);
    if (!pagination) {
      return sendError(res, 'Invalid limit or offset pagination parameters', 400);
    }
    const customers = await customerQueries.getAllCustomers(
      search ? String(search) : undefined,
      pagination.limit,
      pagination.offset
    );
    return sendSuccess(res, customers);
  } catch (error) {
    return sendError(res, 'Failed to fetch customers', 500, error);
  }
};

export const getCustomerDetails = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid customer ID format', 400);
    }
    const customer = await customerQueries.getCustomerById(id);
    if (!customer) {
      return sendError(res, 'Customer not found', 404);
    }
    return sendSuccess(res, customer);
  } catch (error) {
    return sendError(res, 'Failed to fetch customer profile', 500, error);
  }
};

export const updateRole = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid customer ID format', 400);
    }

    const { role } = req.body || {};
    if (!role || !['customer', 'admin'].includes(role)) {
      return sendError(res, 'Role must be either customer or admin', 400);
    }

    if (req.user?.id === id && role !== 'admin') {
      return sendError(res, 'You cannot remove your own administrator privileges', 400);
    }

    const updated = await customerQueries.updateCustomerRole(id, role);
    if (!updated) {
      return sendError(res, 'Customer not found', 404);
    }
    return sendSuccess(res, updated, 'Role updated successfully');
  } catch (error) {
    return sendError(res, 'Failed to update customer role', 500, error);
  }
};

export const updateBlockStatus = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid customer ID format', 400);
    }

    const { is_blocked } = req.body || {};
    if (typeof is_blocked !== 'boolean') {
      return sendError(res, 'is_blocked must be a boolean', 400);
    }

    if (req.user?.id === id && is_blocked) {
      return sendError(res, 'You cannot suspend your own account', 400);
    }

    const updated = await customerQueries.updateCustomerBlockedStatus(id, is_blocked);
    if (!updated) {
      return sendError(res, 'Customer not found', 404);
    }
    return sendSuccess(res, updated, is_blocked ? 'Account suspended' : 'Account reactivated');
  } catch (error) {
    return sendError(res, 'Failed to update customer status', 500, error);
  }
};

export const listMyAddresses = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const addresses = await customerQueries.listUserAddresses(req.user.id);
    return sendSuccess(res, addresses);
  } catch (error) {
    return sendError(res, 'Failed to fetch saved addresses', 500, error);
  }
};

export const addMyAddress = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const { full_name, phone, street, city, state, pincode, is_default } = req.body || {};
    if (
      !isNonEmptyString(full_name, 150) ||
      !isNonEmptyString(phone, 50) ||
      !isNonEmptyString(street, 500) ||
      !isNonEmptyString(city, 100) ||
      !isNonEmptyString(state, 100) ||
      !/^\d{6}$/.test(String(pincode || '').trim())
    ) {
      return sendError(res, 'Complete name, phone, street, city, state, and 6-digit PIN code are required', 400);
    }
    const created = await customerQueries.createUserAddress(req.user.id, {
      full_name,
      phone,
      street,
      city,
      state,
      pincode,
      is_default,
    });
    return sendSuccess(res, created, 'Address saved', 201);
  } catch (error) {
    return sendError(res, 'Failed to save address', 500, error);
  }
};

export const editMyAddress = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const addressId = String(req.params.addressId || '');
    if (!isValidUuid(addressId)) return sendError(res, 'Invalid address ID format', 400);

    if (req.body?.pincode !== undefined && !/^\d{6}$/.test(String(req.body.pincode || '').trim())) {
      return sendError(res, 'PIN code must be 6 digits', 400);
    }

    const updated = await customerQueries.updateUserAddress(req.user.id, addressId, req.body || {});
    if (!updated) return sendError(res, 'Address not found', 404);
    return sendSuccess(res, updated, 'Address updated');
  } catch (error) {
    return sendError(res, 'Failed to update address', 500, error);
  }
};

export const removeMyAddress = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) return sendError(res, 'Unauthorized', 401);
    const addressId = String(req.params.addressId || '');
    if (!isValidUuid(addressId)) return sendError(res, 'Invalid address ID format', 400);

    const deleted = await customerQueries.deleteUserAddress(req.user.id, addressId);
    if (!deleted) return sendError(res, 'Address not found', 404);
    return sendSuccess(res, { id: addressId }, 'Address deleted');
  } catch (error) {
    return sendError(res, 'Failed to delete address', 500, error);
  }
};

import { Request, Response } from 'express';
import * as inventoryQueries from '../queries/inventory.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { AuthenticatedRequest } from '../../../middleware/auth.js';
import { isValidUuid, parsePagination } from '../../../utils/validation.js';

export const listInventory = async (req: Request, res: Response) => {
  try {
    const lowStock = req.query.lowStock === 'true';
    const includeInactive = req.query.includeInactive === 'true';
    const inventory = await inventoryQueries.getInventoryList(lowStock, includeInactive);
    return sendSuccess(res, inventory);
  } catch (error) {
    return sendError(res, 'Failed to fetch inventory', 500, error);
  }
};

export const listLogs = async (req: Request, res: Response) => {
  try {
    const pagination = parsePagination(req.query.limit, 0, 100, 250);
    const logs = await inventoryQueries.getInventoryLogs(pagination?.limit || 100);
    return sendSuccess(res, logs);
  } catch (error) {
    return sendError(res, 'Failed to fetch inventory logs', 500, error);
  }
};

export const updateStock = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid variant ID format', 400);
    }

    const { quantity, sku, reason } = req.body || {};
    if (quantity === undefined || quantity === null || quantity === '' || typeof quantity === 'boolean') {
      return sendError(res, 'Valid non-negative integer stock quantity is required', 400);
    }
    const parsed = Number(quantity);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1_000_000) {
      return sendError(res, 'Stock quantity must be a whole number >= 0', 400);
    }

    const updated = await inventoryQueries.updateVariantStock(id, parsed, {
      sku: typeof sku === 'string' ? sku : undefined,
      reason: typeof reason === 'string' ? reason : 'admin_adjustment',
      changedBy: req.user?.email || 'admin',
    });
    if (!updated) {
      return sendError(res, 'Variant not found', 404);
    }
    return sendSuccess(res, updated, 'Inventory stock updated successfully');
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'SKU already in use by another variant', 409);
    }
    return sendError(res, 'Failed to update stock', 500, error);
  }
};

export const bulkUpdateStock = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { updates } = req.body || {};
    if (!Array.isArray(updates) || updates.length === 0 || updates.length > 200) {
      return sendError(res, 'Provide between 1 and 200 stock updates', 400);
    }

    let updatedCount = 0;
    for (const item of updates) {
      if (!isValidUuid(item?.id)) continue;
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 0 || qty > 1_000_000) continue;
      const r = await inventoryQueries.updateVariantStock(item.id, qty, {
        reason: 'bulk_restock',
        changedBy: req.user?.email || 'admin',
      });
      if (r) updatedCount++;
    }
    return sendSuccess(res, { updatedCount }, `Updated ${updatedCount} inventory rows`);
  } catch (error) {
    return sendError(res, 'Failed to apply bulk stock update', 500, error);
  }
};

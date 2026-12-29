import { Request, Response } from 'express';
import * as analyticsQueries from '../queries/analytics.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';

const parseDays = (raw: unknown, fallback = 30): number | null => {
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) return null;
  return parsed;
};

export const getDashboardSummary = async (req: Request, res: Response) => {
  try {
    const days = parseDays(req.query.days, 30);
    if (days === null) {
      return sendError(res, 'days must be an integer between 1 and 365', 400);
    }

    const [kpis, revenueTrend, statusBreakdown, topProducts, recentOrders] = await Promise.all([
      analyticsQueries.getDashboardKPIs(days),
      analyticsQueries.getRevenueTrend(days),
      analyticsQueries.getOrderStatusBreakdown(),
      analyticsQueries.getTopSellingProducts(5),
      analyticsQueries.getRecentOrders(7),
    ]);

    return sendSuccess(res, {
      kpis,
      revenueTrend,
      statusBreakdown,
      topProducts,
      recentOrders,
    });
  } catch (error) {
    return sendError(res, 'Failed to generate dashboard analytics', 500, error);
  }
};

export const getRevenueTrend = async (req: Request, res: Response) => {
  try {
    const days = parseDays(req.query.days, 30);
    if (days === null) {
      return sendError(res, 'days must be an integer between 1 and 365', 400);
    }
    const trend = await analyticsQueries.getRevenueTrend(days);
    return sendSuccess(res, trend);
  } catch (error) {
    return sendError(res, 'Failed to fetch revenue trend', 500, error);
  }
};

import { Response } from 'express';

export const sendSuccess = <T>(res: Response, data: T, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

export const sendError = (res: Response, message = 'Internal Server Error', statusCode = 500, error?: any) => {
  if (statusCode >= 500 && error) {
    console.error(`[API ${statusCode}] ${message}:`, error instanceof Error ? error.stack || error.message : error);
  }
  return res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && error ? { error: error.message || String(error) } : {}),
  });
};

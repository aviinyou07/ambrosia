import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/response.js';

export const errorHandler = (err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
    return sendError(res, 'Invalid JSON payload', 400);
  }

  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, 'File exceeds maximum allowed size of 10MB', 413);
    }
    return sendError(res, err.message || 'File upload error', 400);
  }

  if (err?.message === 'Only PNG, JPEG, WebP, and AVIF images are allowed') {
    return sendError(res, err.message, 400);
  }

  if (err?.statusCode === 403 && err?.message?.includes('CORS')) {
    return sendError(res, 'Origin not allowed by CORS', 403);
  }

  const status = err?.statusCode || err?.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const message = status >= 500 && isProd
    ? 'An unexpected internal error occurred'
    : (err?.message || 'An unexpected internal error occurred');

  return sendError(res, message, status, status >= 500 ? err : undefined);
};

import { Request, Response } from 'express';
import * as storage from '../services/storage.service.js';
import { sendSuccess, sendError } from '../../../utils/response.js';

export const uploadMedia = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return sendError(res, 'No file uploaded', 400);
    }

    const { originalname, buffer, mimetype } = req.file;
    if (!storage.isAllowedImageUpload(originalname, mimetype) || !storage.verifyImageMagicBytes(buffer, mimetype)) {
      return sendError(res, 'Only valid PNG, JPEG, WebP, and AVIF images are allowed', 400);
    }

    const url = await storage.uploadFile(buffer, originalname, mimetype);

    return sendSuccess(res, {
      url,
      filename: originalname,
      size: buffer.length,
      mimetype,
    }, 'File uploaded successfully', 201);
  } catch (error) {
    return sendError(res, 'Failed to upload media file', 500, error);
  }
};

export const getPresignedUrl = async (req: Request, res: Response) => {
  try {
    const { fileName, contentType } = req.query;
    if (!fileName || !contentType) {
      return sendError(res, 'fileName and contentType query parameters are required', 400);
    }

    if (!storage.isAllowedImageUpload(String(fileName), String(contentType))) {
      return sendError(res, 'Only PNG, JPEG, WebP, and AVIF images are allowed', 400);
    }

    const presigned = await storage.getPresignedUploadUrl(
      String(fileName),
      String(contentType)
    );
    return sendSuccess(res, presigned);
  } catch (error: any) {
    return sendError(res, error.message || 'Failed to generate presigned upload URL', 500, error);
  }
};

export const listMedia = async (req: Request, res: Response) => {
  try {
    const token = typeof req.query.continuationToken === 'string' ? req.query.continuationToken : undefined;
    const files = await storage.listFiles(token);
    return sendSuccess(res, files);
  } catch (error) {
    return sendError(res, 'Failed to list media files', 500, error);
  }
};

const VALID_KEY = /^[a-zA-Z0-9._-]+$/;

export const deleteMedia = async (req: Request, res: Response) => {
  try {
    const key = String(req.params.key || '');
    if (!key || !VALID_KEY.test(key)) {
      return sendError(res, 'Invalid media key', 400);
    }

    await storage.deleteFile(key);
    return sendSuccess(res, { key }, 'File deleted successfully');
  } catch (error) {
    return sendError(res, 'Failed to delete media file', 500, error);
  }
};

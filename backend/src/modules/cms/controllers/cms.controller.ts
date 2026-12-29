import { Request, Response } from 'express';
import * as cmsQueries from '../queries/cms.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { isNonEmptyString, isValidUuid } from '../../../utils/validation.js';

const SECTION_KEY_RE = /^[a-z0-9_-]{1,100}$/i;

export const getPublicStorefront = async (_req: Request, res: Response) => {
  try {
    const bundle = await cmsQueries.getPublicStorefrontBundle();
    return sendSuccess(res, bundle);
  } catch (error) {
    return sendError(res, 'Failed to fetch storefront configuration', 500, error);
  }
};

export const getPublicFaqs = async (_req: Request, res: Response) => {
  try {
    const faqs = await cmsQueries.listFaqs(false);
    return sendSuccess(res, faqs);
  } catch (error) {
    return sendError(res, 'Failed to fetch FAQs', 500, error);
  }
};

export const getPublicBlogs = async (_req: Request, res: Response) => {
  try {
    const blogs = await cmsQueries.listBlogPosts(false);
    return sendSuccess(res, blogs);
  } catch (error) {
    return sendError(res, 'Failed to fetch blog posts', 500, error);
  }
};

export const getPublicBlogBySlug = async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug || '').trim();
    if (!slug) return sendError(res, 'Blog slug is required', 400);
    const post = await cmsQueries.getBlogPostBySlug(slug);
    if (!post) return sendError(res, 'Article not found', 404);
    return sendSuccess(res, post);
  } catch (error) {
    return sendError(res, 'Failed to fetch article', 500, error);
  }
};

export const listAdminSections = async (_req: Request, res: Response) => {
  try {
    const rows = await cmsQueries.getSections(true);
    return sendSuccess(res, rows);
  } catch (error) {
    return sendError(res, 'Failed to fetch CMS sections', 500, error);
  }
};

export const upsertAdminSection = async (req: Request, res: Response) => {
  try {
    const key = String(req.params.key || '').trim();
    if (!SECTION_KEY_RE.test(key)) {
      return sendError(res, 'Invalid section key', 400);
    }

    const { title, data, is_active } = req.body || {};
    if (data !== undefined && (typeof data !== 'object' || data === null || Array.isArray(data))) {
      return sendError(res, 'Section data must be a JSON object', 400);
    }

    const saved = await cmsQueries.upsertSection(key, { title, data, is_active });
    return sendSuccess(res, saved, 'Section saved successfully');
  } catch (error) {
    return sendError(res, 'Failed to save CMS section', 500, error);
  }
};

export const listAdminFaqs = async (_req: Request, res: Response) => {
  try {
    const rows = await cmsQueries.listFaqs(true);
    return sendSuccess(res, rows);
  } catch (error) {
    return sendError(res, 'Failed to fetch FAQs', 500, error);
  }
};

export const createAdminFaq = async (req: Request, res: Response) => {
  try {
    const { question, answer, display_order, is_active } = req.body || {};
    if (!isNonEmptyString(question, 1000) || !isNonEmptyString(answer, 5000)) {
      return sendError(res, 'Question and answer are required', 400);
    }
    const created = await cmsQueries.createFaq({ question, answer, display_order, is_active });
    return sendSuccess(res, created, 'FAQ created successfully', 201);
  } catch (error) {
    return sendError(res, 'Failed to create FAQ', 500, error);
  }
};

export const updateAdminFaq = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid FAQ ID format', 400);
    }
    const updated = await cmsQueries.updateFaq(id, req.body || {});
    if (!updated) {
      return sendError(res, 'FAQ not found', 404);
    }
    return sendSuccess(res, updated, 'FAQ updated successfully');
  } catch (error) {
    return sendError(res, 'Failed to update FAQ', 500, error);
  }
};

export const deleteAdminFaq = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid FAQ ID format', 400);
    }
    const deleted = await cmsQueries.deleteFaq(id);
    if (!deleted) {
      return sendError(res, 'FAQ not found', 404);
    }
    return sendSuccess(res, { id }, 'FAQ deleted successfully');
  } catch (error) {
    return sendError(res, 'Failed to delete FAQ', 500, error);
  }
};

export const listAdminBlogs = async (_req: Request, res: Response) => {
  try {
    const rows = await cmsQueries.listBlogPosts(true);
    return sendSuccess(res, rows);
  } catch (error) {
    return sendError(res, 'Failed to fetch blog posts', 500, error);
  }
};

export const createAdminBlog = async (req: Request, res: Response) => {
  try {
    const { title, slug } = req.body || {};
    if (!isNonEmptyString(title, 255) || !isNonEmptyString(slug, 255)) {
      return sendError(res, 'Title and slug are required', 400);
    }
    const created = await cmsQueries.createBlogPost(req.body || {});
    return sendSuccess(res, created, 'Blog post created successfully', 201);
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'A blog post with this slug already exists', 409);
    }
    return sendError(res, 'Failed to create blog post', 500, error);
  }
};

export const updateAdminBlog = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid blog post ID format', 400);
    }
    const updated = await cmsQueries.updateBlogPost(id, req.body || {});
    if (!updated) {
      return sendError(res, 'Blog post not found', 404);
    }
    return sendSuccess(res, updated, 'Blog post updated successfully');
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'A blog post with this slug already exists', 409);
    }
    return sendError(res, 'Failed to update blog post', 500, error);
  }
};

export const deleteAdminBlog = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid blog post ID format', 400);
    }
    const deleted = await cmsQueries.deleteBlogPost(id);
    if (!deleted) {
      return sendError(res, 'Blog post not found', 404);
    }
    return sendSuccess(res, { id }, 'Blog post deleted successfully');
  } catch (error) {
    return sendError(res, 'Failed to delete blog post', 500, error);
  }
};

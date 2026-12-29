import { Request, Response } from 'express';
import * as categoryQueries from '../queries/category.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { isNonEmptyString, isValidUuid } from '../../../utils/validation.js';

export const listCategories = async (_req: Request, res: Response) => {
  try {
    const categories = await categoryQueries.getAllCategories();
    return sendSuccess(res, categories);
  } catch (error) {
    return sendError(res, 'Failed to fetch categories', 500, error);
  }
};

export const getCategory = async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.slug || '').trim();
    const category = await categoryQueries.getCategoryBySlug(slug);
    if (!category) {
      return sendError(res, 'Category not found', 404);
    }
    return sendSuccess(res, category);
  } catch (error) {
    return sendError(res, 'Failed to fetch category', 500, error);
  }
};

export const createCategory = async (req: Request, res: Response) => {
  try {
    const { name, slug, description, image_url, subcategories, display_order } = req.body || {};
    if (!isNonEmptyString(name, 100) || !isNonEmptyString(slug, 100)) {
      return sendError(res, 'Name and slug are required', 400);
    }

    const created = await categoryQueries.createCategory({
      name,
      slug,
      description,
      image_url,
      subcategories,
      display_order,
    });
    return sendSuccess(res, created, 'Category created successfully', 201);
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'A category with this slug already exists', 409);
    }
    return sendError(res, 'Failed to create category', 500, error);
  }
};

export const updateCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid category ID format', 400);
    }
    const updated = await categoryQueries.updateCategory(id, req.body || {});
    if (!updated) {
      return sendError(res, 'Category not found', 404);
    }
    return sendSuccess(res, updated, 'Category updated successfully');
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'A category with this slug already exists', 409);
    }
    return sendError(res, 'Failed to update category', 500, error);
  }
};

export const deleteCategory = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid category ID format', 400);
    }
    const deleted = await categoryQueries.deleteCategory(id);
    if (!deleted) {
      return sendError(res, 'Category not found', 404);
    }
    return sendSuccess(res, { id }, 'Category deleted successfully');
  } catch (error) {
    return sendError(res, 'Failed to delete category', 500, error);
  }
};

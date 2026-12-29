import { Request, Response } from 'express';
import * as productQueries from '../queries/product.queries.js';
import { sendSuccess, sendError } from '../../../utils/response.js';
import { AuthenticatedRequest } from '../../../middleware/auth.js';
import { isNonEmptyString, isValidUuid, parsePagination } from '../../../utils/validation.js';

export const listProducts = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const {
      category,
      search,
      minPrice,
      maxPrice,
      isFeatured,
      placement,
      style,
      fabric,
      color,
      size,
      tag,
      inStock,
      sortBy,
      limit,
      offset,
      includeInactive,
      paginated,
    } = req.query;

    let parsedMinPrice: number | undefined;
    if (minPrice !== undefined && minPrice !== '') {
      parsedMinPrice = Number(minPrice);
      if (!Number.isFinite(parsedMinPrice) || parsedMinPrice < 0) {
        return sendError(res, 'minPrice must be a valid non-negative number', 400);
      }
    }

    let parsedMaxPrice: number | undefined;
    if (maxPrice !== undefined && maxPrice !== '') {
      parsedMaxPrice = Number(maxPrice);
      if (!Number.isFinite(parsedMaxPrice) || parsedMaxPrice < 0) {
        return sendError(res, 'maxPrice must be a valid non-negative number', 400);
      }
    }

    let pagination: { limit: number; offset: number } | null = null;
    if (limit !== undefined || offset !== undefined) {
      pagination = parsePagination(limit, offset, 100, 250);
      if (!pagination) {
        return sendError(res, 'Invalid limit or offset pagination parameters', 400);
      }
    }

    const validSorts = ['featured', 'price-asc', 'price-desc', 'newest'];
    const sortVal = sortBy && validSorts.includes(String(sortBy))
      ? (String(sortBy) as productQueries.ProductFilters['sortBy'])
      : undefined;

    const filters: productQueries.ProductFilters = {
      categorySlug: category ? String(category) : undefined,
      search: search ? String(search) : undefined,
      minPrice: parsedMinPrice,
      maxPrice: parsedMaxPrice,
      isFeatured: isFeatured !== undefined ? isFeatured === 'true' : undefined,
      placement: placement ? String(placement) : undefined,
      style: style ? String(style) : undefined,
      fabric: fabric ? String(fabric) : undefined,
      color: color ? String(color) : undefined,
      size: size ? String(size) : undefined,
      tag: tag ? String(tag) : undefined,
      inStock: inStock === 'true',
      includeInactive: includeInactive === 'true' && req.user?.role === 'admin',
      sortBy: sortVal,
      limit: pagination?.limit,
      offset: pagination?.offset,
    };

    if (paginated === 'true') {
      const [items, total] = await Promise.all([
        productQueries.getAllProducts(filters),
        productQueries.countProducts(filters),
      ]);
      const effLimit = pagination?.limit ?? items.length;
      const effOffset = pagination?.offset ?? 0;
      return sendSuccess(res, {
        items,
        total,
        limit: effLimit,
        offset: effOffset,
        hasMore: effOffset + items.length < total,
      });
    }

    const products = await productQueries.getAllProducts(filters);
    return sendSuccess(res, products);
  } catch (error) {
    return sendError(res, 'Failed to fetch products', 500, error);
  }
};

export const getProduct = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const slug = String(req.params.slug || '').trim();
    if (!slug) {
      return sendError(res, 'Product slug is required', 400);
    }
    const product = await productQueries.getProductBySlug(slug, req.user?.role === 'admin');
    if (!product) {
      return sendError(res, 'Product not found', 404);
    }
    return sendSuccess(res, product);
  } catch (error) {
    return sendError(res, 'Failed to fetch product', 500, error);
  }
};

export const getProductById = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id || '');
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid product ID format', 400);
    }
    const product = await productQueries.getProductById(id);
    if (!product) {
      return sendError(res, 'Product not found', 404);
    }
    return sendSuccess(res, product);
  } catch (error) {
    return sendError(res, 'Failed to fetch product', 500, error);
  }
};

export const createProduct = async (req: Request, res: Response) => {
  try {
    const { title, slug, price, original_price, discount_percentage, category_id, images, sizes, ...rest } = req.body || {};
    if (!isNonEmptyString(title, 255) || !isNonEmptyString(slug, 255)) {
      return sendError(res, 'Valid title and slug are required', 400);
    }

    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return sendError(res, 'Price must be a positive number', 400);
    }

    let numericOriginalPrice: number | null = null;
    if (original_price !== undefined && original_price !== null && original_price !== '') {
      numericOriginalPrice = Number(original_price);
      if (!Number.isFinite(numericOriginalPrice) || numericOriginalPrice < 0) {
        return sendError(res, 'Original price must be a valid non-negative number', 400);
      }
    }

    let parsedDiscount = 0;
    if (discount_percentage !== undefined && discount_percentage !== null && discount_percentage !== '') {
      parsedDiscount = Number(discount_percentage);
      if (!Number.isInteger(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 99) {
        return sendError(res, 'discount_percentage must be an integer between 0 and 99', 400);
      }
    }

    if (category_id !== undefined && category_id !== null && category_id !== '' && !isValidUuid(category_id)) {
      return sendError(res, 'Invalid category ID format', 400);
    }

    const sanitizedSizes = Array.isArray(sizes)
      ? sizes
          .map((v: any) => ({
            size: String(v?.size || '').trim(),
            stock: Number.isInteger(Number(v?.stock)) && Number(v?.stock) >= 0 ? Number(v.stock) : 0,
            ...(typeof v?.sku === 'string' && v.sku.trim() ? { sku: v.sku.trim() } : {}),
          }))
          .filter((v) => v.size.length > 0)
      : [
          { size: 'S', stock: 10 },
          { size: 'M', stock: 15 },
          { size: 'L', stock: 10 },
          { size: 'XL', stock: 5 },
        ];

    if (sanitizedSizes.length === 0) {
      return sendError(res, 'At least one size variant is required', 400);
    }

    const created = await productQueries.createProduct(
      {
        title,
        slug,
        price: numericPrice,
        original_price: numericOriginalPrice,
        discount_percentage: parsedDiscount,
        category_id: category_id || null,
        ...rest,
      },
      Array.isArray(images) ? images : [],
      sanitizedSizes
    );

    return sendSuccess(res, created, 'Product created successfully', 201);
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'A product with this slug or SKU already exists', 409);
    }
    return sendError(res, 'Failed to create product', 500, error);
  }
};

export const updateProduct = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid product ID format', 400);
    }

    const body = req.body || {};
    if ('price' in body) {
      const numericPrice = Number(body.price);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        return sendError(res, 'Price must be a positive number', 400);
      }
      body.price = numericPrice;
    }

    if ('original_price' in body && body.original_price !== null && body.original_price !== '') {
      const numericOrig = Number(body.original_price);
      if (!Number.isFinite(numericOrig) || numericOrig < 0) {
        return sendError(res, 'Original price must be a valid non-negative number', 400);
      }
      body.original_price = numericOrig;
    } else if ('original_price' in body && body.original_price === '') {
      body.original_price = null;
    }

    if ('discount_percentage' in body && body.discount_percentage !== null && body.discount_percentage !== '') {
      const d = Number(body.discount_percentage);
      if (!Number.isInteger(d) || d < 0 || d > 99) {
        return sendError(res, 'discount_percentage must be an integer between 0 and 99', 400);
      }
      body.discount_percentage = d;
    }

    if ('category_id' in body && body.category_id && !isValidUuid(body.category_id)) {
      return sendError(res, 'Invalid category ID format', 400);
    }

    const updated = await productQueries.updateProduct(id, body);
    if (!updated) {
      return sendError(res, 'Product not found', 404);
    }
    return sendSuccess(res, updated, 'Product updated successfully');
  } catch (error: any) {
    if (error?.code === '23505') {
      return sendError(res, 'A product with this slug or SKU already exists', 409);
    }
    return sendError(res, 'Failed to update product', 500, error);
  }
};

export const deleteProduct = async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      return sendError(res, 'Invalid product ID format', 400);
    }
    const forceHard = req.query.hard === 'true';
    const deleted = await productQueries.deleteProduct(id, forceHard);
    if (!deleted) {
      return sendError(res, 'Product not found', 404);
    }
    return sendSuccess(
      res,
      deleted,
      deleted.softDeleted ? 'Product archived (referenced by past orders)' : 'Product deleted successfully'
    );
  } catch (error) {
    return sendError(res, 'Failed to delete product', 500, error);
  }
};

export const bulkAction = async (req: Request, res: Response) => {
  try {
    const { ids, action } = req.body || {};
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100 || !ids.every(isValidUuid)) {
      return sendError(res, 'Valid product IDs array (1-100) is required', 400);
    }
    if (!['activate', 'deactivate', 'delete'].includes(action)) {
      return sendError(res, 'action must be activate, deactivate, or delete', 400);
    }
    const result = await productQueries.bulkUpdateProducts(ids, action);
    return sendSuccess(res, result, `Bulk ${action} completed`);
  } catch (error) {
    return sendError(res, 'Bulk product action failed', 500, error);
  }
};

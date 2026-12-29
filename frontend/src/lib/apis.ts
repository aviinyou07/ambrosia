/**
 * Ambrosia Storefront Central API Client
 * Target Host: ambrosiavastra.com
 * Powered by NEXT_PUBLIC_API_URL environment variable
 */

import { cache } from 'react';

export interface ProductVariant {
  id: string;
  size: string;
  stock: number;
  sku?: string;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  categoryName: string;
  price: number;
  originalPrice: number;
  discountPercentage: number;
  images: string[];
  sizes: string[];
  variants?: ProductVariant[];
  placements?: string[];
  totalStock?: number;
  inStock: boolean;
  tag?: string;
  description: string;
  materialAndCare: string;
  shippingAndReturns: string;
  featured?: boolean;
  style?: string;
  fabric?: string;
  color?: string;
  createdAt?: string;
}

export interface SubcategoryGroup {
  title: string;
  items: string[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  subcategories?: SubcategoryGroup[];
}

export interface SiteSection<T = Record<string, unknown>> {
  title: string | null;
  data: T;
  is_active: boolean;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  display_order: number;
  is_active: boolean;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  category?: string | null;
  excerpt?: string | null;
  content?: string | null;
  image_url?: string | null;
  read_time?: string | null;
  published_at: string;
  is_active: boolean;
}

export interface StorefrontPayload {
  sections: Record<string, SiteSection>;
  faqs: FaqItem[];
  blogs: BlogPost[];
}

export function normalizeExternalUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return `https://${trimmed}`;
  return '';
}

export function getBrandSocialLinks(brand?: SiteSection) {
  const data = brand?.data;
  return {
    instagram: normalizeExternalUrl(data?.instagram_url),
    facebook: normalizeExternalUrl(data?.facebook_url),
    youtube: normalizeExternalUrl(data?.youtube_url),
  };
}

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const STORAGE_PUBLIC_URL = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '').replace(/\/$/, '');

const TOKEN_KEY = 'ambrosia_token';

export const getStoredToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
};

export const setStoredToken = (token: string | null) => {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
};

export const getHeaders = (customToken?: string) => {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const token = customToken || getStoredToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
};

export const ENDPOINTS = {
  auth: {
    login: `${API_BASE_URL}/auth/login`,
    register: `${API_BASE_URL}/auth/register`,
    logout: `${API_BASE_URL}/auth/logout`,
    otpRequest: `${API_BASE_URL}/auth/otp/request`,
    otpLogin: `${API_BASE_URL}/auth/otp/login`,
    verifyEmailRequest: `${API_BASE_URL}/auth/verify-email/request`,
    verifyEmailConfirm: `${API_BASE_URL}/auth/verify-email/confirm`,
    forgotPassword: `${API_BASE_URL}/auth/forgot-password`,
    resetPassword: `${API_BASE_URL}/auth/reset-password`,
    changePassword: `${API_BASE_URL}/auth/change-password`,
    me: `${API_BASE_URL}/auth/me`,
  },
  customers: {
    addresses: `${API_BASE_URL}/customers/me/addresses`,
    addressItem: (id: string) => `${API_BASE_URL}/customers/me/addresses/${encodeURIComponent(id)}`,
  },
  wishlist: {
    list: `${API_BASE_URL}/wishlist`,
    toggle: `${API_BASE_URL}/wishlist/toggle`,
  },
  reviews: {
    byProduct: (productId: string) => `${API_BASE_URL}/reviews/product/${encodeURIComponent(productId)}`,
    create: `${API_BASE_URL}/reviews`,
    remove: (id: string) => `${API_BASE_URL}/reviews/${encodeURIComponent(id)}`,
  },
  newsletter: {
    subscribe: `${API_BASE_URL}/newsletter/subscribe`,
  },
  contact: {
    submit: `${API_BASE_URL}/contact`,
  },
  products: {
    list: `${API_BASE_URL}/products`,
    get: (slug: string) => `${API_BASE_URL}/products/${encodeURIComponent(slug)}`,
  },
  categories: {
    list: `${API_BASE_URL}/categories`,
    get: (slug: string) => `${API_BASE_URL}/categories/${encodeURIComponent(slug)}`,
  },
  orders: {
    create: `${API_BASE_URL}/orders`,
    my: `${API_BASE_URL}/orders/my`,
    razorpayCreate: `${API_BASE_URL}/orders/razorpay/create`,
    razorpayVerify: `${API_BASE_URL}/orders/razorpay/verify`,
    cancel: (id: string) => `${API_BASE_URL}/orders/${encodeURIComponent(id)}/cancel`,
    invoice: (id: string, email?: string) =>
      `${API_BASE_URL}/orders/${encodeURIComponent(id)}/invoice${
        email ? `?email=${encodeURIComponent(email)}` : ''
      }`,
    get: (id: string, email?: string) =>
      `${API_BASE_URL}/orders/${encodeURIComponent(id)}${
        email ? `?email=${encodeURIComponent(email)}` : ''
      }`,
  },
  coupons: {
    validate: `${API_BASE_URL}/coupons/validate`,
  },
  returns: {
    create: `${API_BASE_URL}/returns`,
    my: `${API_BASE_URL}/returns/my`,
  },
  cms: {
    storefront: `${API_BASE_URL}/cms/storefront`,
    faqs: `${API_BASE_URL}/cms/faqs`,
    blogs: `${API_BASE_URL}/cms/blogs`,
    blogBySlug: (slug: string) => `${API_BASE_URL}/cms/blogs/${encodeURIComponent(slug)}`,
  },
};

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  statusCode?: number;
}

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'customer';
  email_verified?: boolean;
}

export interface ApiAddress {
  id: string;
  full_name: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

export interface ProductReviewItem {
  id: string;
  reviewer_name: string;
  rating: number;
  title?: string | null;
  comment: string;
  is_verified_purchase: boolean;
  created_at: string;
  user_id?: string | null;
}

export interface ApiReturnRequest {
  id: string;
  order_id: string;
  customer_email: string;
  request_type: string;
  reason: string;
  comments?: string | null;
  status: string;
  admin_notes?: string | null;
  pickup_tracking?: string | null;
  refund_amount?: number | string | null;
  created_at: string;
}

export interface ApiProduct {
  id: string;
  title: string;
  slug: string;
  category_id?: string | null;
  category_name?: string | null;
  category_slug?: string | null;
  price: number | string;
  original_price?: number | string | null;
  discount_percentage?: number | null;
  tag?: string | null;
  description?: string | null;
  material_and_care?: string | null;
  shipping_and_returns?: string | null;
  fabric?: string | null;
  style?: string | null;
  color?: string | null;
  is_featured?: boolean;
  is_active?: boolean;
  placements?: string[] | null;
  images?: string[] | null;
  sizes?: string[] | null;
  variants?: Array<{ id: string; size: string; stock: number; sku?: string }> | null;
  total_stock?: number;
  created_at?: string;
}

export interface ApiCategory {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image_url?: string | null;
  subcategories?: SubcategoryGroup[] | null;
  display_order?: number;
  product_count?: number;
}

export interface ApiOrderItem {
  id: string;
  product_id?: string | null;
  title: string;
  image?: string | null;
  size: string;
  quantity: number;
  unit_price: number | string;
}

export interface ApiOrder {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: {
    fullName?: string;
    address?: string;
    street?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  subtotal: number | string;
  discount: number | string;
  shipping_fee: number | string;
  total: number | string;
  coupon_code?: string | null;
  status: string;
  payment_method: string;
  payment_status: string;
  tracking_carrier?: string | null;
  tracking_number?: string | null;
  created_at: string;
  items: ApiOrderItem[];
}

export interface CouponValidationResponse {
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  discountAmount: number;
  couponId: string;
}

export interface RazorpayCreateResponse {
  razorpayOrderId: string;
  amount: number;
  currency: string;
  keyId: string;
  pricing: {
    subtotal: number;
    discount: number;
    shippingFee: number;
    total: number;
    couponCode: string | null;
  };
}

export interface CheckoutOrderPayload {
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: {
    fullName: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    phone: string;
  };
  coupon_code?: string;
  payment_method: 'COD' | 'UPI' | 'Card' | 'Razorpay';
  items: Array<{
    product_id: string;
    size: string;
    quantity: number;
  }>;
}

export const normalizeProduct = (raw: ApiProduct): Product => {
  const price = Number(raw.price) || 0;
  const originalPrice = raw.original_price ? Number(raw.original_price) : price;
  const discountPercentage = raw.discount_percentage ? Number(raw.discount_percentage) : 0;

  const variants: ProductVariant[] = Array.isArray(raw.variants)
    ? raw.variants.map((v) => ({
        id: v.id,
        size: v.size,
        stock: Number(v.stock) || 0,
        sku: v.sku,
      }))
    : [];

  const sizes =
    Array.isArray(raw.sizes) && raw.sizes.length > 0
      ? raw.sizes
      : variants.map((v) => v.size);

  const totalStock =
    raw.total_stock !== undefined
      ? Number(raw.total_stock)
      : variants.reduce((sum, v) => sum + v.stock, 0);

  const images = Array.isArray(raw.images) ? raw.images.filter((u) => typeof u === 'string' && u.trim() !== '') : [];
  const placements = Array.isArray(raw.placements) ? raw.placements.map(String) : [];

  return {
    id: raw.id,
    title: raw.title,
    slug: raw.slug,
    categorySlug: raw.category_slug || '',
    categoryName: raw.category_name || '',
    price,
    originalPrice,
    discountPercentage,
    images,
    sizes,
    variants,
    placements,
    totalStock,
    inStock: variants.length > 0 ? variants.some((v) => v.stock > 0) : totalStock > 0,
    tag: raw.tag || undefined,
    description: raw.description || '',
    materialAndCare: raw.material_and_care || '',
    shippingAndReturns: raw.shipping_and_returns || '',
    featured: Boolean(raw.is_featured) || placements.includes('featured_grid'),
    style: raw.style || undefined,
    fabric: raw.fabric || undefined,
    color: raw.color || undefined,
    createdAt: raw.created_at || undefined,
  };
};

export const normalizeCategory = (raw: ApiCategory): Category => ({
  id: raw.id,
  name: raw.name,
  slug: raw.slug,
  description: raw.description || '',
  image: raw.image_url || '',
  subcategories: Array.isArray(raw.subcategories) ? raw.subcategories : [],
});

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  if (!url || !url.startsWith('http')) {
    return {
      success: false,
      message: 'API URL is not configured.',
    };
  }
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        ...getHeaders(),
        ...(options.headers || {}),
      },
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: false,
        statusCode: res.status,
        message: res.ok
          ? 'Unexpected response format from server'
          : `Server error (${res.status}). Please try again.`,
      };
    }

    const json = (await res.json()) as ApiResponse<T>;
    if (res.status === 401 && typeof window !== 'undefined') {
      setStoredToken(null);
      window.dispatchEvent(new Event('ambrosia-auth-unauthorized'));
    }
    return { ...json, statusCode: res.status };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Network error occurred. Please try again.';
    return {
      success: false,
      message,
    };
  }
}

export const getProducts = async (params: {
  category?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  isFeatured?: boolean;
  placement?: string;
  style?: string;
  fabric?: string;
  color?: string;
  size?: string;
  inStock?: boolean;
  sortBy?: string;
  limit?: number;
  offset?: number;
} = {}) => {
  const query = new URLSearchParams();
  if (params.category) query.append('category', params.category);
  if (params.search) query.append('search', params.search);
  if (params.minPrice !== undefined) query.append('minPrice', String(params.minPrice));
  if (params.maxPrice !== undefined) query.append('maxPrice', String(params.maxPrice));
  if (params.isFeatured !== undefined) query.append('isFeatured', String(params.isFeatured));
  if (params.placement) query.append('placement', params.placement);
  if (params.style) query.append('style', params.style);
  if (params.fabric) query.append('fabric', params.fabric);
  if (params.color) query.append('color', params.color);
  if (params.size) query.append('size', params.size);
  if (params.inStock) query.append('inStock', 'true');
  if (params.sortBy) query.append('sortBy', params.sortBy);
  if (params.limit !== undefined) query.append('limit', String(params.limit));
  if (params.offset !== undefined) query.append('offset', String(params.offset));

  const queryString = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ApiProduct[]>(`${ENDPOINTS.products.list}${queryString}`, {
    cache: 'no-store',
  });
};

export const getProductBySlug = async (slug: string) => {
  return apiFetch<ApiProduct>(ENDPOINTS.products.get(slug), {
    cache: 'no-store',
  });
};

export const getCategories = async () => {
  return apiFetch<ApiCategory[]>(ENDPOINTS.categories.list, {
    cache: 'no-store',
  });
};

export const fetchNormalizedProducts = async (params: {
  category?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  isFeatured?: boolean;
  placement?: string;
  style?: string;
  fabric?: string;
  color?: string;
  size?: string;
  inStock?: boolean;
  sortBy?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<Product[]> => {
  const res = await getProducts(params);
  if (res.success && Array.isArray(res.data)) {
    return res.data.map(normalizeProduct);
  }
  return [];
};

export const fetchNormalizedProductBySlug = async (slug: string): Promise<Product | null> => {
  const res = await getProductBySlug(slug);
  if (res.success && res.data) {
    return normalizeProduct(res.data);
  }
  return null;
};

export const fetchNormalizedCategories = cache(async (): Promise<Category[]> => {
  const res = await getCategories();
  if (res.success && Array.isArray(res.data)) {
    return res.data.map(normalizeCategory);
  }
  return [];
});

export const fetchNormalizedCategoryBySlug = async (slug: string): Promise<Category | null> => {
  const res = await apiFetch<ApiCategory>(ENDPOINTS.categories.get(slug), { cache: 'no-store' });
  if (res.success && res.data) {
    return normalizeCategory(res.data);
  }
  return null;
};

export const fetchStorefrontData = cache(async (): Promise<StorefrontPayload | null> => {
  const res = await apiFetch<StorefrontPayload>(ENDPOINTS.cms.storefront, { cache: 'no-store' });
  if (res.success && res.data) {
    return res.data;
  }
  return null;
});

export const fetchFaqs = async (): Promise<FaqItem[]> => {
  const res = await apiFetch<FaqItem[]>(ENDPOINTS.cms.faqs, { cache: 'no-store' });
  return res.success && Array.isArray(res.data) ? res.data : [];
};

export const fetchBlogPosts = async (): Promise<BlogPost[]> => {
  const res = await apiFetch<BlogPost[]>(ENDPOINTS.cms.blogs, { cache: 'no-store' });
  return res.success && Array.isArray(res.data) ? res.data : [];
};

export const fetchBlogPostBySlug = async (slug: string): Promise<BlogPost | null> => {
  const res = await apiFetch<BlogPost>(ENDPOINTS.cms.blogBySlug(slug), { cache: 'no-store' });
  return res.success && res.data ? res.data : null;
};

export const createCodOrder = async (orderData: CheckoutOrderPayload) => {
  return apiFetch<ApiOrder>(ENDPOINTS.orders.create, {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
};

export const createRazorpayOrder = async (orderData: CheckoutOrderPayload) => {
  return apiFetch<RazorpayCreateResponse>(ENDPOINTS.orders.razorpayCreate, {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
};

export const verifyRazorpayPayment = async (
  payload: CheckoutOrderPayload & {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }
) => {
  return apiFetch<ApiOrder>(ENDPOINTS.orders.razorpayVerify, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const getMyOrders = async () => {
  return apiFetch<ApiOrder[]>(ENDPOINTS.orders.my, { cache: 'no-store' });
};

export const getOrderById = async (id: string, email?: string) => {
  return apiFetch<ApiOrder>(ENDPOINTS.orders.get(id, email), { cache: 'no-store' });
};

export const validateCouponCode = async (code: string, cartTotal: number) => {
  return apiFetch<CouponValidationResponse>(ENDPOINTS.coupons.validate, {
    method: 'POST',
    body: JSON.stringify({ code, cartTotal }),
  });
};

export const submitReturn = async (data: {
  order_id: string;
  customer_email: string;
  request_type: string;
  reason: string;
  comments?: string;
}) => {
  return apiFetch<{ id: string; status: string }>(ENDPOINTS.returns.create, {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const loginUser = async (credentials: { email: string; password: string }) => {
  return apiFetch<{ token: string; user: ApiUser }>(ENDPOINTS.auth.login, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
};

export const requestLoginOtp = async (email: string) => {
  return apiFetch<{ sent: boolean; expiresInMinutes: number }>(ENDPOINTS.auth.otpRequest, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
};

export const verifyLoginOtp = async (email: string, otp: string) => {
  return apiFetch<{ token: string; user: ApiUser }>(ENDPOINTS.auth.otpLogin, {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  });
};

export const requestPasswordReset = async (email: string) => {
  return apiFetch<{ sent: boolean; expiresInMinutes: number }>(ENDPOINTS.auth.forgotPassword, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
};

export const resetPasswordWithOtp = async (payload: {
  email: string;
  otp: string;
  new_password: string;
}) => {
  return apiFetch<{ reset: boolean }>(ENDPOINTS.auth.resetPassword, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const registerUser = async (userData: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}) => {
  return apiFetch<{ token: string; user: ApiUser }>(ENDPOINTS.auth.register, {
    method: 'POST',
    body: JSON.stringify(userData),
  });
};

export const getCurrentUser = async (token?: string) => {
  return apiFetch<ApiUser>(ENDPOINTS.auth.me, {
    headers: getHeaders(token),
    cache: 'no-store',
  });
};

export const logoutRemoteSession = async () => {
  return apiFetch<{ loggedOut: boolean }>(ENDPOINTS.auth.logout, {
    method: 'POST',
  });
};

export const updateUserProfile = async (payload: { name: string; phone?: string }) => {
  return apiFetch<ApiUser>(ENDPOINTS.auth.me, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
};

export const changeUserPassword = async (payload: {
  current_password: string;
  new_password: string;
}) => {
  return apiFetch<{ updated: boolean; token?: string }>(ENDPOINTS.auth.changePassword, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const requestVerifyEmailOtp = async () => {
  return apiFetch<{ sent?: boolean; alreadyVerified?: boolean }>(ENDPOINTS.auth.verifyEmailRequest, {
    method: 'POST',
  });
};

export const confirmVerifyEmailOtp = async (otp: string) => {
  return apiFetch<{ user: ApiUser }>(ENDPOINTS.auth.verifyEmailConfirm, {
    method: 'POST',
    body: JSON.stringify({ otp }),
  });
};

export const getMyAddresses = async () => {
  return apiFetch<ApiAddress[]>(ENDPOINTS.customers.addresses, { cache: 'no-store' });
};

export const createMyAddress = async (payload: Omit<ApiAddress, 'id'>) => {
  return apiFetch<ApiAddress>(ENDPOINTS.customers.addresses, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const updateMyAddress = async (id: string, payload: Partial<Omit<ApiAddress, 'id'>>) => {
  return apiFetch<ApiAddress>(ENDPOINTS.customers.addressItem(id), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};

export const deleteMyAddress = async (id: string) => {
  return apiFetch<{ id: string }>(ENDPOINTS.customers.addressItem(id), {
    method: 'DELETE',
  });
};

export const getWishlistProducts = async () => {
  return apiFetch<ApiProduct[]>(ENDPOINTS.wishlist.list, { cache: 'no-store' });
};

export const toggleWishlistProduct = async (productId: string) => {
  return apiFetch<{ product_id: string; wishlisted: boolean }>(ENDPOINTS.wishlist.toggle, {
    method: 'POST',
    body: JSON.stringify({ product_id: productId }),
  });
};

export const getProductReviews = async (productId: string) => {
  return apiFetch<{
    reviews: ProductReviewItem[];
    totalReviews: number;
    averageRating: number;
  }>(ENDPOINTS.reviews.byProduct(productId), { cache: 'no-store' });
};

export const submitProductReview = async (payload: {
  product_id: string;
  rating: number;
  title?: string;
  comment: string;
}) => {
  return apiFetch<ProductReviewItem>(ENDPOINTS.reviews.create, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const deleteProductReview = async (reviewId: string) => {
  return apiFetch<{ id: string }>(ENDPOINTS.reviews.remove(reviewId), {
    method: 'DELETE',
  });
};

export const cancelCustomerOrder = async (orderId: string, reason?: string, email?: string) => {
  return apiFetch<ApiOrder>(ENDPOINTS.orders.cancel(orderId), {
    method: 'POST',
    body: JSON.stringify({ reason, email }),
  });
};

export const getMyReturns = async () => {
  return apiFetch<ApiReturnRequest[]>(ENDPOINTS.returns.my, { cache: 'no-store' });
};

export const subscribeNewsletter = async (email: string) => {
  return apiFetch<{ id: string; email: string }>(ENDPOINTS.newsletter.subscribe, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
};

export const submitContactInquiry = async (payload: {
  name: string;
  email: string;
  phone?: string;
  message: string;
}) => {
  return apiFetch<{ id: string }>(ENDPOINTS.contact.submit, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

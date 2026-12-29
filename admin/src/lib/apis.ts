/**
 * Ambrosia Admin Central API Client
 * Target Host: admin.ambrosiavastra.com
 * Powered by NEXT_PUBLIC_API_URL environment variable
 */

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

export const API_ORIGIN = API_BASE_URL.replace(/\/api\/v1$/, '');

export const STORAGE_PUBLIC_URL = (process.env.NEXT_PUBLIC_R2_PUBLIC_URL || '').replace(/\/$/, '');

/** @deprecated Use STORAGE_PUBLIC_URL; kept so existing imports keep working. */
export const R2_PUBLIC_URL = STORAGE_PUBLIC_URL;

export const STOREFRONT_URL = (process.env.NEXT_PUBLIC_STOREFRONT_URL || '').replace(/\/$/, '');

/**
 * Resolves stored asset URLs (R2 / external HTTP(S) or storefront-relative paths).
 */
export const resolveAssetUrl = (url?: string | null): string | null => {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  if (url.startsWith('/') && STOREFRONT_URL) {
    return `${STOREFRONT_URL}${url}`;
  }
  return url;
};

export const getHeaders = (customToken?: string, isMultipart: boolean = false) => {
  const headers: Record<string, string> = {};

  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }

  const token =
    customToken ||
    (typeof window !== 'undefined' ? localStorage.getItem('ambrosia_admin_token') : null);

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
};

export const ENDPOINTS = {
  health: `${API_ORIGIN}/api/health`,
  auth: {
    login: `${API_BASE_URL}/auth/login`,
    logout: `${API_BASE_URL}/auth/logout`,
    forgotPassword: `${API_BASE_URL}/auth/forgot-password`,
    resetPassword: `${API_BASE_URL}/auth/reset-password`,
    changePassword: `${API_BASE_URL}/auth/change-password`,
    me: `${API_BASE_URL}/auth/me`,
  },
  analytics: {
    dashboard: `${API_BASE_URL}/analytics/dashboard`,
    revenueTrend: `${API_BASE_URL}/analytics/revenue-trend`,
  },
  products: {
    list: `${API_BASE_URL}/products`,
    get: (slug: string) => `${API_BASE_URL}/products/${encodeURIComponent(slug)}`,
    create: `${API_BASE_URL}/products`,
    update: (id: string) => `${API_BASE_URL}/products/${encodeURIComponent(id)}`,
    delete: (id: string) => `${API_BASE_URL}/products/${encodeURIComponent(id)}`,
    bulk: `${API_BASE_URL}/products/bulk`,
  },
  categories: {
    list: `${API_BASE_URL}/categories`,
    get: (slug: string) => `${API_BASE_URL}/categories/${encodeURIComponent(slug)}`,
    create: `${API_BASE_URL}/categories`,
    update: (id: string) => `${API_BASE_URL}/categories/${encodeURIComponent(id)}`,
    delete: (id: string) => `${API_BASE_URL}/categories/${encodeURIComponent(id)}`,
  },
  orders: {
    list: `${API_BASE_URL}/orders`,
    get: (id: string) => `${API_BASE_URL}/orders/${encodeURIComponent(id)}`,
    invoice: (id: string) => `${API_BASE_URL}/orders/${encodeURIComponent(id)}/invoice`,
    resendEmail: (id: string) => `${API_BASE_URL}/orders/${encodeURIComponent(id)}/resend-email`,
    updateStatus: (id: string) => `${API_BASE_URL}/orders/${encodeURIComponent(id)}/status`,
    updatePaymentStatus: (id: string) => `${API_BASE_URL}/orders/${encodeURIComponent(id)}/payment-status`,
  },
  inventory: {
    list: `${API_BASE_URL}/inventory`,
    logs: `${API_BASE_URL}/inventory/logs`,
    bulk: `${API_BASE_URL}/inventory/bulk`,
    updateStock: (variantId: string) => `${API_BASE_URL}/inventory/${encodeURIComponent(variantId)}`,
  },
  customers: {
    list: `${API_BASE_URL}/customers`,
    get: (id: string) => `${API_BASE_URL}/customers/${encodeURIComponent(id)}`,
    updateRole: (id: string) => `${API_BASE_URL}/customers/${encodeURIComponent(id)}/role`,
    updateStatus: (id: string) => `${API_BASE_URL}/customers/${encodeURIComponent(id)}/status`,
  },
  newsletter: {
    list: `${API_BASE_URL}/newsletter`,
  },
  contact: {
    list: `${API_BASE_URL}/contact`,
    updateStatus: (id: string) => `${API_BASE_URL}/contact/${encodeURIComponent(id)}`,
  },
  coupons: {
    list: `${API_BASE_URL}/coupons`,
    create: `${API_BASE_URL}/coupons`,
    update: (id: string) => `${API_BASE_URL}/coupons/${encodeURIComponent(id)}`,
    toggleStatus: (id: string) => `${API_BASE_URL}/coupons/${encodeURIComponent(id)}/status`,
    delete: (id: string) => `${API_BASE_URL}/coupons/${encodeURIComponent(id)}`,
  },
  returns: {
    list: `${API_BASE_URL}/returns`,
    get: (id: string) => `${API_BASE_URL}/returns/${encodeURIComponent(id)}`,
    updateStatus: (id: string) => `${API_BASE_URL}/returns/${encodeURIComponent(id)}/status`,
  },
  media: {
    upload: `${API_BASE_URL}/media/upload`,
    list: `${API_BASE_URL}/media/list`,
    presign: `${API_BASE_URL}/media/presign`,
    delete: (key: string) => `${API_BASE_URL}/media/${encodeURIComponent(key)}`,
  },
  cms: {
    sections: `${API_BASE_URL}/cms/admin/sections`,
    upsertSection: (key: string) => `${API_BASE_URL}/cms/admin/sections/${encodeURIComponent(key)}`,
    faqs: `${API_BASE_URL}/cms/admin/faqs`,
    faqItem: (id: string) => `${API_BASE_URL}/cms/admin/faqs/${encodeURIComponent(id)}`,
    blogs: `${API_BASE_URL}/cms/admin/blogs`,
    blogItem: (id: string) => `${API_BASE_URL}/cms/admin/blogs/${encodeURIComponent(id)}`,
  },
};

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<{ success: boolean; data?: T; message?: string; statusCode?: number }> {
  try {
    if (!url || !url.startsWith('http')) {
      return { success: false, message: 'API URL is not configured.' };
    }
    const isFormData = options.body instanceof FormData;
    const res = await fetch(url, {
      ...options,
      headers: {
        ...getHeaders(undefined, isFormData),
        ...(options.headers || {}),
      },
    });

    if (res.status === 401 && typeof window !== 'undefined' && !url.endsWith('/auth/login')) {
      localStorage.removeItem('ambrosia_admin_token');
      window.dispatchEvent(new Event('ambrosia-admin-unauthorized'));
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        success: false,
        statusCode: res.status,
        message: `Server returned status ${res.status}`,
      };
    }

    const json = await res.json();
    return { ...json, statusCode: res.status };
  } catch (error: any) {
    console.error(`Admin API Error on [${url}]:`, error);
    return {
      success: false,
      message: error.message || 'Server connection error',
    };
  }
}

export const getBackendHealth = async () => {
  try {
    const res = await fetch(ENDPOINTS.health, { cache: 'no-store' });
    return (await res.json()) as {
      status?: string;
      database?: string;
      storage?: string;
    };
  } catch {
    return null;
  }
};

// 1. Auth
export const adminLogin = async (credentials: { email: string; password: string }) => {
  return apiRequest<{ token: string; user: any }>(ENDPOINTS.auth.login, {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
};

export const getAdminProfile = async () => {
  return apiRequest<any>(ENDPOINTS.auth.me);
};

export const requestAdminPasswordReset = async (email: string) => {
  return apiRequest<{ sent: boolean }>(ENDPOINTS.auth.forgotPassword, {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
};

export const resetAdminPassword = async (payload: {
  email: string;
  otp: string;
  new_password: string;
}) => {
  return apiRequest<{ reset: boolean }>(ENDPOINTS.auth.resetPassword, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const changeAdminPassword = async (payload: {
  current_password: string;
  new_password: string;
}) => {
  return apiRequest<{ updated: boolean; token?: string }>(ENDPOINTS.auth.changePassword, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const logoutAdminRemote = async () => {
  return apiRequest<{ loggedOut: boolean }>(ENDPOINTS.auth.logout, {
    method: 'POST',
  });
};

// 2. Analytics
export const getDashboardAnalytics = async (days = 30) => {
  return apiRequest<any>(`${ENDPOINTS.analytics.dashboard}?days=${days}`);
};

export const getRevenueTrend = async (days = 30) => {
  return apiRequest<any[]>(`${ENDPOINTS.analytics.revenueTrend}?days=${days}`);
};

// 3. Products
export const getAdminProducts = async (filters: {
  category?: string;
  search?: string;
  includeInactive?: boolean;
  limit?: number;
  offset?: number;
} = {}) => {
  const params = new URLSearchParams();
  if (filters.category) params.append('category', filters.category);
  if (filters.search) params.append('search', filters.search);
  if (filters.includeInactive) params.append('includeInactive', 'true');
  if (filters.limit) params.append('limit', String(filters.limit));
  if (filters.offset) params.append('offset', String(filters.offset));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<any[]>(`${ENDPOINTS.products.list}${qs}`);
};

export const getAdminProductBySlug = async (slug: string) => {
  return apiRequest<any>(ENDPOINTS.products.get(slug));
};

export const createProduct = async (productData: any) => {
  return apiRequest<any>(ENDPOINTS.products.create, {
    method: 'POST',
    body: JSON.stringify(productData),
  });
};

export const updateProduct = async (id: string, updates: any) => {
  return apiRequest<any>(ENDPOINTS.products.update(id), {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
};

export const deleteProduct = async (id: string) => {
  return apiRequest<{ id: string }>(ENDPOINTS.products.delete(id), {
    method: 'DELETE',
  });
};

export const bulkUpdateProducts = async (ids: string[], action: 'activate' | 'deactivate' | 'delete') => {
  return apiRequest<{ updatedCount: number }>(ENDPOINTS.products.bulk, {
    method: 'POST',
    body: JSON.stringify({ ids, action }),
  });
};

// 4. Categories
export const getAdminCategories = async () => {
  return apiRequest<any[]>(ENDPOINTS.categories.list);
};

export const createCategory = async (data: {
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  display_order?: number;
}) => {
  return apiRequest<any>(ENDPOINTS.categories.create, {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateCategory = async (id: string, data: any) => {
  return apiRequest<any>(ENDPOINTS.categories.update(id), {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const deleteCategory = async (id: string) => {
  return apiRequest<{ id: string }>(ENDPOINTS.categories.delete(id), {
    method: 'DELETE',
  });
};

// 5. Orders
export const getAdminOrders = async (filters: {
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
} = {}) => {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'All') params.append('status', filters.status);
  if (filters.search) params.append('search', filters.search);
  if (filters.limit !== undefined) params.append('limit', String(filters.limit));
  if (filters.offset !== undefined) params.append('offset', String(filters.offset));
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<any[]>(`${ENDPOINTS.orders.list}${qs}`);
};

export const getAdminOrderDetails = async (id: string) => {
  return apiRequest<any>(ENDPOINTS.orders.get(id));
};

export const getAdminOrderInvoice = async (id: string) => {
  return apiRequest<any>(ENDPOINTS.orders.invoice(id));
};

export const resendAdminOrderEmail = async (id: string, type: 'confirmation' | 'status' = 'status') => {
  return apiRequest<{ sent: boolean }>(ENDPOINTS.orders.resendEmail(id), {
    method: 'POST',
    body: JSON.stringify({ type }),
  });
};

export const updateOrderStatus = async (
  id: string,
  status: string,
  tracking_carrier?: string,
  tracking_number?: string
) => {
  return apiRequest<any>(ENDPOINTS.orders.updateStatus(id), {
    method: 'PATCH',
    body: JSON.stringify({ status, tracking_carrier, tracking_number }),
  });
};

export const updateOrderPaymentStatus = async (id: string, payment_status: string) => {
  return apiRequest<any>(ENDPOINTS.orders.updatePaymentStatus(id), {
    method: 'PATCH',
    body: JSON.stringify({ payment_status }),
  });
};

// 6. Inventory
export const getAdminInventory = async (lowStockOnly = false) => {
  const qs = lowStockOnly ? '?lowStock=true' : '';
  return apiRequest<any[]>(`${ENDPOINTS.inventory.list}${qs}`);
};

export const getAdminInventoryLogs = async (limit = 100) => {
  return apiRequest<any[]>(`${ENDPOINTS.inventory.logs}?limit=${limit}`);
};

export const updateInventoryStock = async (variantId: string, quantity: number, sku?: string) => {
  return apiRequest<any>(ENDPOINTS.inventory.updateStock(variantId), {
    method: 'PATCH',
    body: JSON.stringify({ quantity, ...(sku ? { sku } : {}) }),
  });
};

// 7. Customers, Newsletter & Contact Inquiries
export const getAdminCustomers = async (search?: string) => {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  return apiRequest<any[]>(`${ENDPOINTS.customers.list}${qs}`);
};

export const getAdminCustomerDetails = async (id: string) => {
  return apiRequest<any>(ENDPOINTS.customers.get(id));
};

export const updateCustomerRole = async (id: string, role: 'customer' | 'admin') => {
  return apiRequest<any>(ENDPOINTS.customers.updateRole(id), {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
};

export const updateCustomerBlockedStatus = async (id: string, is_blocked: boolean) => {
  return apiRequest<any>(ENDPOINTS.customers.updateStatus(id), {
    method: 'PATCH',
    body: JSON.stringify({ is_blocked }),
  });
};

export const getAdminNewsletterSubscribers = async () => {
  return apiRequest<any[]>(ENDPOINTS.newsletter.list);
};

export const getAdminContactInquiries = async () => {
  return apiRequest<any[]>(ENDPOINTS.contact.list);
};

export const updateContactInquiryStatus = async (id: string, status: 'new' | 'in_progress' | 'resolved') => {
  return apiRequest<any>(ENDPOINTS.contact.updateStatus(id), {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
};

// 8. Coupons
export const getAdminCoupons = async () => {
  return apiRequest<any[]>(ENDPOINTS.coupons.list);
};

export const createCoupon = async (data: {
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_value?: number;
  max_discount_amount?: number | null;
  usage_limit?: number;
  expires_at?: string;
}) => {
  return apiRequest<any>(ENDPOINTS.coupons.create, {
    method: 'POST',
    body: JSON.stringify(data),
  });
};

export const updateCoupon = async (
  id: string,
  data: {
    code?: string;
    discount_type?: 'percentage' | 'fixed';
    discount_value?: number;
    min_order_value?: number;
    max_discount_amount?: number | null;
    usage_limit?: number | null;
    expires_at?: string | null;
    is_active?: boolean;
  }
) => {
  return apiRequest<any>(ENDPOINTS.coupons.update(id), {
    method: 'PUT',
    body: JSON.stringify(data),
  });
};

export const toggleCouponActive = async (id: string, is_active: boolean) => {
  return apiRequest<any>(ENDPOINTS.coupons.toggleStatus(id), {
    method: 'PATCH',
    body: JSON.stringify({ is_active }),
  });
};

export const deleteCoupon = async (id: string) => {
  return apiRequest<{ id: string }>(ENDPOINTS.coupons.delete(id), {
    method: 'DELETE',
  });
};

// 9. Returns
export const getAdminReturns = async (status?: string) => {
  const qs = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
  return apiRequest<any[]>(`${ENDPOINTS.returns.list}${qs}`);
};

export const getAdminReturnDetails = async (id: string) => {
  return apiRequest<any>(ENDPOINTS.returns.get(id));
};

export const updateReturnRequestStatus = async (
  id: string,
  status: string,
  details?: { admin_notes?: string; refund_amount?: number | null; pickup_tracking?: string }
) => {
  return apiRequest<any>(ENDPOINTS.returns.updateStatus(id), {
    method: 'PATCH',
    body: JSON.stringify({ status, ...(details || {}) }),
  });
};

// 10. Media (Cloudflare R2 / S3)
export const uploadMediaFile = async (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<{ url: string; filename: string; size: number }>(ENDPOINTS.media.upload, {
    method: 'POST',
    body: formData,
  });
};

export const listMediaAssets = async () => {
  return apiRequest<Array<{ key: string; url: string; size: number; lastModified: string }>>(
    ENDPOINTS.media.list
  );
};

export const deleteMediaAsset = async (key: string) => {
  return apiRequest<{ key: string }>(ENDPOINTS.media.delete(key), {
    method: 'DELETE',
  });
};

// 11. Storefront CMS (Sections, FAQs, Blogs)
export const getAdminSections = async () => {
  return apiRequest<Array<{ key: string; title: string | null; data: Record<string, any>; is_active: boolean; updated_at: string }>>(
    ENDPOINTS.cms.sections
  );
};

export const upsertAdminSection = async (
  key: string,
  payload: { title?: string | null; data: Record<string, any>; is_active: boolean }
) => {
  return apiRequest<any>(ENDPOINTS.cms.upsertSection(key), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};

export const getAdminFaqs = async () => {
  return apiRequest<Array<{ id: string; question: string; answer: string; display_order: number; is_active: boolean }>>(
    ENDPOINTS.cms.faqs
  );
};

export const createAdminFaq = async (payload: { question: string; answer: string; display_order?: number; is_active?: boolean }) => {
  return apiRequest<any>(ENDPOINTS.cms.faqs, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const updateAdminFaq = async (
  id: string,
  payload: { question?: string; answer?: string; display_order?: number; is_active?: boolean }
) => {
  return apiRequest<any>(ENDPOINTS.cms.faqItem(id), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};

export const deleteAdminFaq = async (id: string) => {
  return apiRequest<{ id: string }>(ENDPOINTS.cms.faqItem(id), {
    method: 'DELETE',
  });
};

export const getAdminBlogs = async () => {
  return apiRequest<any[]>(ENDPOINTS.cms.blogs);
};

export const createAdminBlog = async (payload: {
  title: string;
  slug: string;
  category?: string;
  excerpt?: string;
  content?: string;
  image_url?: string;
  read_time?: string;
  is_active?: boolean;
}) => {
  return apiRequest<any>(ENDPOINTS.cms.blogs, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const updateAdminBlog = async (id: string, payload: Record<string, any>) => {
  return apiRequest<any>(ENDPOINTS.cms.blogItem(id), {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
};

export const deleteAdminBlog = async (id: string) => {
  return apiRequest<{ id: string }>(ENDPOINTS.cms.blogItem(id), {
    method: 'DELETE',
  });
};

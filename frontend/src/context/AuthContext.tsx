"use client";
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  ApiAddress,
  ApiOrder,
  createMyAddress,
  deleteMyAddress,
  getCurrentUser,
  getMyAddresses,
  getMyOrders,
  getStoredToken,
  getWishlistProducts,
  loginUser,
  logoutRemoteSession,
  normalizeProduct,
  Product,
  registerUser,
  setStoredToken,
  toggleWishlistProduct,
  updateMyAddress,
  verifyLoginOtp,
} from '@/lib/apis';
import { CartItem } from './CartContext';

export interface Address {
  id: string;
  fullName: string;
  street: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  isDefault?: boolean;
}

export interface Order {
  id: string;
  date: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  status: string;
  paymentMethod: string;
  paymentStatus?: string;
  trackingCarrier?: string | null;
  trackingNumber?: string | null;
  shippingAddress: Address;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role?: 'admin' | 'customer';
  email_verified?: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  loginWithOtp: (email: string, otp: string) => Promise<{ success: boolean; message?: string }>;
  register: (data: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  addresses: Address[];
  addAddress: (addr: Omit<Address, 'id'>) => Promise<{ success: boolean; message?: string }>;
  editAddress: (id: string, addr: Partial<Omit<Address, 'id'>>) => Promise<{ success: boolean; message?: string }>;
  removeAddress: (id: string) => Promise<void>;
  wishlist: Product[];
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => Promise<{ success: boolean; wishlisted?: boolean; requiresAuth?: boolean }>;
  orders: Order[];
  refreshOrders: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  recordCompletedOrder: (apiOrder: ApiOrder) => Order;
  getOrderById: (orderId: string) => Order | undefined;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const mapApiAddress = (a: ApiAddress): Address => ({
  id: a.id,
  fullName: a.full_name,
  phone: a.phone,
  street: a.street,
  city: a.city,
  state: a.state,
  pincode: a.pincode,
  isDefault: Boolean(a.is_default),
});

export const mapApiOrderToOrder = (ord: ApiOrder): Order => ({
  id: ord.id,
  date: new Date(ord.created_at).toLocaleDateString('en-IN', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }),
  items: Array.isArray(ord.items)
    ? ord.items.map((it) => ({
        id: it.product_id || it.id,
        title: it.title,
        slug: '',
        price: Number(it.unit_price) || 0,
        originalPrice: Number(it.unit_price) || 0,
        image: it.image || '',
        size: it.size,
        quantity: Number(it.quantity) || 1,
      }))
    : [],
  subtotal: Number(ord.subtotal) || 0,
  discount: Number(ord.discount) || 0,
  shippingFee: Number(ord.shipping_fee) || 0,
  total: Number(ord.total) || 0,
  status: ord.status || 'Confirmed',
  paymentMethod: ord.payment_method || 'COD',
  paymentStatus: ord.payment_status,
  trackingCarrier: ord.tracking_carrier,
  trackingNumber: ord.tracking_number,
  shippingAddress: {
    id: `addr-${ord.id}`,
    fullName: ord.shipping_address?.fullName || ord.customer_name,
    street: ord.shipping_address?.address || ord.shipping_address?.street || '',
    city: ord.shipping_address?.city || '',
    state: ord.shipping_address?.state || '',
    pincode: ord.shipping_address?.pincode || '',
    phone: ord.customer_phone || '',
  },
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshOrders = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setOrders([]);
      return;
    }
    const res = await getMyOrders();
    if (res.success && Array.isArray(res.data)) {
      setOrders(res.data.map(mapApiOrderToOrder));
    }
  }, []);

  const refreshAddresses = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setAddresses([]);
      return;
    }
    const res = await getMyAddresses();
    if (res.success && Array.isArray(res.data)) {
      setAddresses(res.data.map(mapApiAddress));
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setWishlist([]);
      return;
    }
    const res = await getWishlistProducts();
    if (res.success && Array.isArray(res.data)) {
      setWishlist(res.data.map(normalizeProduct));
    }
  }, []);

  const hydrateAuthenticatedUserData = useCallback(async () => {
    await Promise.all([refreshOrders(), refreshAddresses(), refreshWishlist()]);
  }, [refreshOrders, refreshAddresses, refreshWishlist]);

  useEffect(() => {
    const clearLocalSessionState = () => {
      setStoredToken(null);
      setUser(null);
      setOrders([]);
      setAddresses([]);
      setWishlist([]);
    };

    const handleUnauthorized = () => clearLocalSessionState();
    window.addEventListener('ambrosia-auth-unauthorized', handleUnauthorized);

    let active = true;
    const init = async () => {
      try {
        localStorage.removeItem('ambrosia_addresses');
        const token = getStoredToken();
        if (token) {
          const meRes = await getCurrentUser(token);
          if (meRes.success && meRes.data && active) {
            setUser(meRes.data);
            await Promise.all([refreshOrders(), refreshAddresses(), refreshWishlist()]);
          } else {
            clearLocalSessionState();
          }
        }
      } catch {
        // ignore hydration errors
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void init();

    return () => {
      active = false;
      window.removeEventListener('ambrosia-auth-unauthorized', handleUnauthorized);
    };
  }, [refreshOrders, refreshAddresses, refreshWishlist]);

  const login = useCallback(
    async (email: string, password: string): Promise<{ success: boolean; message?: string }> => {
      const res = await loginUser({ email: email.trim(), password });
      if (!res.success || !res.data?.token) {
        return { success: false, message: res.message || 'Invalid email or password' };
      }
      setStoredToken(res.data.token);
      setUser(res.data.user);
      await hydrateAuthenticatedUserData();
      return { success: true };
    },
    [hydrateAuthenticatedUserData]
  );

  const loginWithOtp = useCallback(
    async (email: string, otp: string): Promise<{ success: boolean; message?: string }> => {
      const res = await verifyLoginOtp(email.trim(), otp.trim());
      if (!res.success || !res.data?.token) {
        return { success: false, message: res.message || 'Invalid verification code' };
      }
      setStoredToken(res.data.token);
      setUser(res.data.user);
      await hydrateAuthenticatedUserData();
      return { success: true };
    },
    [hydrateAuthenticatedUserData]
  );

  const register = useCallback(
    async (data: {
      name: string;
      email: string;
      password: string;
      phone?: string;
    }): Promise<{ success: boolean; message?: string }> => {
      const res = await registerUser(data);
      if (!res.success || !res.data?.token) {
        return { success: false, message: res.message || 'Could not create account' };
      }
      setStoredToken(res.data.token);
      setUser(res.data.user);
      await hydrateAuthenticatedUserData();
      return { success: true };
    },
    [hydrateAuthenticatedUserData]
  );

  const logout = useCallback(() => {
    void logoutRemoteSession().finally(() => {
      setStoredToken(null);
    });
    setUser(null);
    setOrders([]);
    setAddresses([]);
    setWishlist([]);
    try {
      localStorage.removeItem('ambrosia_addresses');
    } catch {
      // ignore
    }
  }, []);

  const addAddress = useCallback(
    async (addr: Omit<Address, 'id'>): Promise<{ success: boolean; message?: string }> => {
      if (!getStoredToken()) {
        return { success: false, message: 'Sign in to save addresses to your account.' };
      }
      const res = await createMyAddress({
        full_name: addr.fullName,
        phone: addr.phone,
        street: addr.street,
        city: addr.city,
        state: addr.state,
        pincode: addr.pincode,
        is_default: Boolean(addr.isDefault),
      });
      if (!res.success || !res.data) {
        return { success: false, message: res.message || 'Failed to save address' };
      }
      await refreshAddresses();
      return { success: true };
    },
    [refreshAddresses]
  );

  const editAddress = useCallback(
    async (id: string, addr: Partial<Omit<Address, 'id'>>): Promise<{ success: boolean; message?: string }> => {
      const res = await updateMyAddress(id, {
        ...(addr.fullName !== undefined ? { full_name: addr.fullName } : {}),
        ...(addr.phone !== undefined ? { phone: addr.phone } : {}),
        ...(addr.street !== undefined ? { street: addr.street } : {}),
        ...(addr.city !== undefined ? { city: addr.city } : {}),
        ...(addr.state !== undefined ? { state: addr.state } : {}),
        ...(addr.pincode !== undefined ? { pincode: addr.pincode } : {}),
        ...(addr.isDefault !== undefined ? { is_default: addr.isDefault } : {}),
      });
      if (!res.success) {
        return { success: false, message: res.message || 'Failed to update address' };
      }
      await refreshAddresses();
      return { success: true };
    },
    [refreshAddresses]
  );

  const removeAddress = useCallback(
    async (id: string) => {
      const res = await deleteMyAddress(id);
      if (res.success) {
        setAddresses((prev) => prev.filter((a) => a.id !== id));
      }
    },
    []
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlist.some((p) => p.id === productId),
    [wishlist]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!getStoredToken()) {
        return { success: false, requiresAuth: true };
      }
      const res = await toggleWishlistProduct(productId);
      if (res.success) {
        await refreshWishlist();
        return { success: true, wishlisted: res.data?.wishlisted };
      }
      return { success: false };
    },
    [refreshWishlist]
  );

  const recordCompletedOrder = useCallback((apiOrder: ApiOrder): Order => {
    const mapped = mapApiOrderToOrder(apiOrder);
    setOrders((prev) => {
      const filtered = prev.filter((o) => o.id !== mapped.id);
      return [mapped, ...filtered];
    });
    return mapped;
  }, []);

  const getOrderById = useCallback(
    (orderId: string) => {
      const cleanId = orderId.trim().toUpperCase();
      return orders.find((o) => o.id.toUpperCase() === cleanId);
    },
    [orders]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        loginWithOtp,
        register,
        logout,
        setUser,
        addresses,
        addAddress,
        editAddress,
        removeAddress,
        wishlist,
        isWishlisted,
        toggleWishlist,
        orders,
        refreshOrders,
        refreshWishlist,
        recordCompletedOrder,
        getOrderById,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

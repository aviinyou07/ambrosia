"use client";
import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { validateCouponCode } from '@/lib/apis';

export interface CartItem {
  id: string;
  title: string;
  slug: string;
  price: number;
  originalPrice: number;
  image: string;
  size: string;
  quantity: number;
  maxStock?: number;
}

interface AppliedPromo {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  serverDiscountAmount?: number;
}

interface CartContextType {
  items: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  removeFromCart: (id: string, size: string) => void;
  updateQuantity: (id: string, size: string, delta: number) => void;
  clearCart: () => void;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  cartCount: number;
  subtotal: number;
  discount: number;
  promoCode: string | null;
  applyPromoCode: (code: string) => Promise<{ success: boolean; message: string }>;
  removePromoCode: () => void;
  shippingFee: number;
  freeShippingThreshold: number;
  total: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_KEY = 'ambrosia_cart';
const PROMO_KEY = 'ambrosia_promo';

const FREE_SHIPPING_THRESHOLD = 2000;
const SHIPPING_COST = 150;

const computePromoDiscount = (promo: AppliedPromo | null, subtotal: number): number => {
  if (!promo || subtotal <= 0) return 0;
  if (promo.serverDiscountAmount !== undefined) {
    return Math.min(subtotal, promo.serverDiscountAmount);
  }
  if (promo.discountType === 'percentage') {
    return Math.min(subtotal, Math.round((subtotal * promo.discountValue) / 100));
  }
  return Math.min(subtotal, promo.discountValue);
};

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const saved = localStorage.getItem(CART_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) setItems(parsed);
        }
        const savedPromo = localStorage.getItem(PROMO_KEY);
        if (savedPromo) {
          const parsedPromo = JSON.parse(savedPromo) as AppliedPromo;
          if (parsedPromo?.code) setAppliedPromo(parsedPromo);
        }
      } catch {
        // ignore storage errors
      } finally {
        setIsLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items, isLoaded]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items]
  );

  // Re-validate active promo against backend whenever cart subtotal changes
  useEffect(() => {
    if (!isLoaded || !appliedPromo?.code || subtotal <= 0) return;
    let active = true;
    void validateCouponCode(appliedPromo.code, subtotal).then((res) => {
      if (!active) return;
      if (!res.success || !res.data) {
        setAppliedPromo(null);
        try {
          localStorage.removeItem(PROMO_KEY);
        } catch {
          // ignore
        }
        return;
      }
      setAppliedPromo((prev) =>
        prev && prev.serverDiscountAmount !== res.data!.discountAmount
          ? {
              code: res.data!.code,
              discountType: res.data!.discount_type,
              discountValue: res.data!.discount_value,
              serverDiscountAmount: res.data!.discountAmount,
            }
          : prev
      );
    });
    return () => {
      active = false;
    };
  }, [subtotal, isLoaded, appliedPromo?.code]);

  const discount = useMemo(
    () => computePromoDiscount(appliedPromo, subtotal),
    [appliedPromo, subtotal]
  );

  const cartCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : SHIPPING_COST;
  const total = Math.max(0, subtotal - discount + shippingFee);

  const addToCart = useCallback((item: Omit<CartItem, 'quantity'>, quantity = 1) => {
    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.id === item.id && i.size === item.size);
      if (existingIndex > -1) {
        const next = [...prev];
        const existing = next[existingIndex];
        const cap = item.maxStock ?? existing.maxStock;
        const desired = existing.quantity + quantity;
        next[existingIndex] = {
          ...existing,
          maxStock: cap,
          quantity: cap !== undefined ? Math.min(cap, desired) : desired,
        };
        return next;
      }
      const initialQty = item.maxStock !== undefined ? Math.min(item.maxStock, quantity) : quantity;
      if (initialQty <= 0) return prev;
      return [...prev, { ...item, quantity: initialQty }];
    });
    setIsCartOpen(true);
  }, []);

  const removeFromCart = useCallback((id: string, size: string) => {
    setItems((prev) => prev.filter((i) => !(i.id === id && i.size === size)));
  }, []);

  const updateQuantity = useCallback((id: string, size: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) => {
          if (i.id === id && i.size === size) {
            const rawNext = i.quantity + delta;
            if (rawNext <= 0) return null;
            const capped = i.maxStock !== undefined ? Math.min(i.maxStock, rawNext) : rawNext;
            return { ...i, quantity: capped };
          }
          return i;
        })
        .filter((i): i is CartItem => i !== null)
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setAppliedPromo(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(CART_KEY);
      localStorage.removeItem(PROMO_KEY);
    }
  }, []);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);

  const applyPromoCode = useCallback(
    async (code: string): Promise<{ success: boolean; message: string }> => {
      const cleanCode = code.trim().toUpperCase();
      if (!cleanCode) {
        return { success: false, message: 'Please enter a coupon code' };
      }

      const res = await validateCouponCode(cleanCode, subtotal);
      if (!res.success || !res.data) {
        return { success: false, message: res.message || 'Invalid or expired coupon code' };
      }

      const promo: AppliedPromo = {
        code: res.data.code,
        discountType: res.data.discount_type,
        discountValue: res.data.discount_value,
        serverDiscountAmount: res.data.discountAmount,
      };
      setAppliedPromo(promo);
      if (typeof window !== 'undefined') {
        localStorage.setItem(PROMO_KEY, JSON.stringify(promo));
      }
      return {
        success: true,
        message: `Coupon ${promo.code} applied (−₹${res.data.discountAmount.toLocaleString('en-IN')})`,
      };
    },
    [subtotal]
  );

  const removePromoCode = useCallback(() => {
    setAppliedPromo(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem(PROMO_KEY);
    }
  }, []);

  return (
    <CartContext.Provider
      value={{
        items,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        isCartOpen,
        openCart,
        closeCart,
        toggleCart,
        cartCount,
        subtotal,
        discount,
        promoCode: appliedPromo?.code || null,
        applyPromoCode,
        removePromoCode,
        shippingFee,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        total,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within an AuthProvider');
  }
  return context;
};

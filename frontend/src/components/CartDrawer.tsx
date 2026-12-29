"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CatalogImage from '@/components/CatalogImage';
import { useCart } from '@/context/CartContext';

export default function CartDrawer() {
  const {
    items,
    isCartOpen,
    closeCart,
    removeFromCart,
    updateQuantity,
    subtotal,
    discount,
    promoCode,
    applyPromoCode,
    removePromoCode,
    freeShippingThreshold,
    cartCount,
  } = useCart();
  const router = useRouter();
  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCart();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, closeCart]);

  if (!isCartOpen) return null;

  const amountNeeded = Math.max(0, freeShippingThreshold - subtotal);
  const progressPercent = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));

  const handleCheckout = () => {
    closeCart();
    router.push('/checkout');
  };

  const handleViewCart = () => {
    closeCart();
    router.push('/cart');
  };

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = await applyPromoCode(couponInput);
    setCouponFeedback({ text: res.message, ok: res.success });
    if (res.success) setCouponInput('');
  };

  return (
    <div className="fixed inset-0 z-[9999] flex justify-end" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity duration-300"
        onClick={closeCart}
      />

      <div className="relative w-full max-w-[420px] bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300">
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-lg tracking-wide text-gray-900 uppercase">
              Shopping Bag
            </h2>
            <span className="text-xs bg-[#4e342e] text-white px-2 py-0.5 rounded-full font-medium">
              {cartCount}
            </span>
          </div>
          <button
            type="button"
            onClick={closeCart}
            className="text-gray-400 hover:text-black p-1 transition-colors cursor-pointer"
            aria-label="Close shopping bag"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="bg-[#faf9f8] px-6 py-3.5 border-b border-gray-100">
          <div className="text-[12px] text-gray-700 tracking-wide mb-1.5 flex justify-between">
            {amountNeeded === 0 ? (
              <span className="text-emerald-700 font-medium">✨ You&apos;ve unlocked FREE Shipping!</span>
            ) : (
              <span>Add <strong className="text-[#4e342e]">₹{amountNeeded.toLocaleString('en-IN')}</strong> more for <strong>FREE Shipping</strong></span>
            )}
            <span className="text-gray-400 font-mono text-[11px]">{progressPercent}%</span>
          </div>
          <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#4e342e] transition-all duration-500 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-gray-100">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-16 h-16 rounded-full bg-[#faf9f8] flex items-center justify-center text-gray-300 mb-4">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
              </div>
              <h3 className="font-serif text-lg text-gray-900 mb-2">Your Bag is Empty</h3>
              <p className="text-xs text-gray-500 max-w-[240px] mb-6 leading-relaxed">
                Discover our handcrafted festive silhouettes and luxurious ethnic wear.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeCart();
                  router.push('/collections/new-arrivals');
                }}
                className="px-6 py-3 bg-[#4e342e] text-white text-xs tracking-[0.2em] uppercase font-medium hover:bg-[#3e2a25] transition-colors cursor-pointer"
              >
                Shop New Arrivals
              </button>
            </div>
          ) : (
            items.map((item) => {
              const atMaxStock = item.maxStock !== undefined && item.quantity >= item.maxStock;
              return (
                <div key={`${item.id}-${item.size}`} className="py-4 flex gap-4 items-start">
                  <Link
                    href={item.slug ? `/products/${item.slug}` : '/collections/all'}
                    onClick={closeCart}
                    className="relative w-20 h-24 bg-gray-50 shrink-0 overflow-hidden block"
                  >
                    <CatalogImage src={item.image} alt={item.title} fill className="object-cover" />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2">
                      <Link
                        href={item.slug ? `/products/${item.slug}` : '/collections/all'}
                        onClick={closeCart}
                        className="text-xs font-medium text-gray-800 hover:text-[#4e342e] transition-colors line-clamp-1 leading-snug"
                      >
                        {item.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id, item.size)}
                        className="text-gray-400 hover:text-red-500 p-0.5 transition-colors cursor-pointer"
                        aria-label={`Remove ${item.title}`}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>

                    <div className="text-[11px] text-gray-500 mt-1">
                      Size: <span className="font-medium text-gray-800">{item.size}</span>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center border border-gray-200">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.id, item.size, -1)}
                          aria-label="Decrease quantity"
                          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-black hover:bg-gray-50 text-xs transition-colors cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-8 text-center text-xs font-medium text-gray-800">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={atMaxStock}
                          onClick={() => updateQuantity(item.id, item.size, 1)}
                          aria-label="Increase quantity"
                          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-black hover:bg-gray-50 text-xs transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-right">
                        <span className="text-xs font-semibold text-[#4e342e]">
                          ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                        </span>
                        {item.originalPrice > item.price && (
                          <div className="text-[10px] text-gray-400 line-through">
                            ₹{(item.originalPrice * item.quantity).toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 border-t border-gray-100 bg-white space-y-3">
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Promo code"
                aria-label="Promo code"
                className="flex-1 text-xs border border-gray-200 px-3 py-2 outline-none focus:border-[#4e342e]"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-gray-900 text-white text-[10px] font-semibold uppercase tracking-wider cursor-pointer"
              >
                Apply
              </button>
            </form>
            {couponFeedback && (
              <p className={`text-[11px] ${couponFeedback.ok ? 'text-emerald-700' : 'text-red-500'}`}>
                {couponFeedback.text}
              </p>
            )}
            {promoCode && (
              <div className="flex items-center justify-between text-xs text-emerald-700">
                <span>Discount ({promoCode}): −₹{discount.toLocaleString('en-IN')}</span>
                <button
                  type="button"
                  onClick={() => {
                    removePromoCode();
                    setCouponFeedback(null);
                  }}
                  className="text-gray-400 hover:text-red-500 underline text-[11px] cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="flex justify-between items-center text-sm pt-1">
              <span className="text-gray-500 uppercase tracking-wider text-xs">Subtotal</span>
              <span className="font-serif text-lg text-gray-900 font-semibold">
                ₹{Math.max(0, subtotal - discount).toLocaleString('en-IN')}
              </span>
            </div>
            <p className="text-[11px] text-gray-400 font-light">
              Taxes included. Shipping calculated at checkout.
            </p>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={handleViewCart}
                className="w-full py-3 border border-[#4e342e] text-[#4e342e] text-xs font-semibold tracking-[0.15em] uppercase hover:bg-gray-50 transition-colors cursor-pointer"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={handleCheckout}
                className="w-full py-3 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.15em] uppercase hover:bg-[#3e2a25] transition-colors shadow-sm cursor-pointer"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

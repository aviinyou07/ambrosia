"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CatalogImage from '@/components/CatalogImage';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import {
  CheckoutOrderPayload,
  createCodOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from '@/lib/apis';

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

const loadRazorpayScript = (): Promise<boolean> => {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function CheckoutPage() {
  const {
    items,
    subtotal,
    discount,
    promoCode,
    applyPromoCode,
    removePromoCode,
    shippingFee,
    total,
    clearCart,
  } = useCart();
  const { user, addresses, recordCompletedOrder } = useAuth();
  const router = useRouter();

  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];
  const nameParts = (user?.name || defaultAddr?.fullName || '').trim().split(/\s+/);

  const [saveAddressChecked, setSaveAddressChecked] = useState(false);
  const { addAddress } = useAuth();
  const [formOverrides, setFormOverrides] = useState<Partial<{
    email: string;
    phone: string;
    firstName: string;
    lastName: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    paymentMethod: 'UPI' | 'Card' | 'COD';
  }>>({});

  const selectSavedAddress = (addrId: string) => {
    const found = addresses.find((a) => a.id === addrId);
    if (!found) return;
    const parts = found.fullName.trim().split(/\s+/);
    setFormOverrides((prev) => ({
      ...prev,
      firstName: parts[0] || '',
      lastName: parts.slice(1).join(' '),
      phone: found.phone || prev.phone,
      address: found.street,
      city: found.city,
      state: found.state,
      pincode: found.pincode,
    }));
  };

  const formData = {
    email: formOverrides.email ?? user?.email ?? '',
    phone: formOverrides.phone ?? user?.phone ?? defaultAddr?.phone ?? '',
    firstName: formOverrides.firstName ?? nameParts[0] ?? '',
    lastName: formOverrides.lastName ?? (nameParts.slice(1).join(' ') || ''),
    address: formOverrides.address ?? defaultAddr?.street ?? '',
    city: formOverrides.city ?? defaultAddr?.city ?? '',
    state: formOverrides.state ?? defaultAddr?.state ?? '',
    pincode: formOverrides.pincode ?? defaultAddr?.pincode ?? '',
    paymentMethod: formOverrides.paymentMethod ?? ('UPI' as 'UPI' | 'Card' | 'COD'),
  };

  const [couponInput, setCouponInput] = useState('');
  const [couponStatus, setCouponStatus] = useState<{ text: string; ok: boolean } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormOverrides((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    const res = await applyPromoCode(couponInput);
    setCouponStatus({ text: res.message, ok: res.success });
    if (res.success) setCouponInput('');
  };

  const buildOrderPayload = (): CheckoutOrderPayload => {
    const fullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim();
    return {
      customer_name: fullName,
      customer_email: formData.email.trim(),
      customer_phone: formData.phone.trim(),
      shipping_address: {
        fullName,
        address: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
        phone: formData.phone.trim(),
      },
      ...(promoCode ? { coupon_code: promoCode } : {}),
      payment_method: formData.paymentMethod,
      items: items.map((it) => ({
        product_id: it.id,
        size: it.size,
        quantity: it.quantity,
      })),
    };
  };

  const finalizeSuccess = (order: Parameters<typeof recordCompletedOrder>[0]) => {
    recordCompletedOrder(order);
    if (user && saveAddressChecked) {
      void addAddress({
        fullName: `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim(),
        phone: formData.phone.trim(),
        street: formData.address.trim(),
        city: formData.city.trim(),
        state: formData.state.trim(),
        pincode: formData.pincode.trim(),
      });
    }
    try {
      sessionStorage.setItem('ambrosia_last_order', JSON.stringify(order));
    } catch {
      // ignore
    }
    clearCart();
    router.push(`/checkout/success?orderId=${encodeURIComponent(order.id)}`);
  };

  const showCheckoutError = (msg: string) => {
    setErrorMsg(msg);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      router.push('/cart');
      return;
    }

    if (formData.phone.replace(/\D/g, '').length < 10) {
      showCheckoutError('Please enter a valid 10+ digit mobile number.');
      return;
    }
    if (!/^\d{6}$/.test(formData.pincode.trim())) {
      showCheckoutError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);
    const payload = buildOrderPayload();

    try {
      if (formData.paymentMethod === 'COD') {
        const res = await createCodOrder(payload);
        if (!res.success || !res.data) {
          showCheckoutError(res.message || 'Could not place your order. Please verify your details.');
          setIsSubmitting(false);
          return;
        }
        finalizeSuccess(res.data);
        return;
      }

      // Online payment via Razorpay
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        showCheckoutError('Unable to load Razorpay Checkout. Please check your connection or use Cash on Delivery.');
        setIsSubmitting(false);
        return;
      }

      const initRes = await createRazorpayOrder(payload);
      if (!initRes.success || !initRes.data) {
        showCheckoutError(initRes.message || 'Could not initiate online payment. Please try Cash on Delivery.');
        setIsSubmitting(false);
        return;
      }

      const { razorpayOrderId, amount, currency, keyId } = initRes.data;
      const rzp = new window.Razorpay({
        key: keyId,
        amount,
        currency,
        name: 'Ambrosia Vastra',
        description: 'Luxury Ethnic Wear Order',
        order_id: razorpayOrderId,
        prefill: {
          name: payload.customer_name,
          email: payload.customer_email,
          contact: payload.customer_phone,
        },
        theme: { color: '#4e342e' },
        handler: async (rzpResponse: RazorpaySuccessResponse) => {
          const verifyRes = await verifyRazorpayPayment({
            ...payload,
            razorpay_order_id: rzpResponse.razorpay_order_id,
            razorpay_payment_id: rzpResponse.razorpay_payment_id,
            razorpay_signature: rzpResponse.razorpay_signature,
          });
          if (!verifyRes.success || !verifyRes.data) {
            showCheckoutError(
              verifyRes.message ||
                'Payment received, but verification failed. Please contact care@ambrosiavastra.com.'
            );
            setIsSubmitting(false);
            return;
          }
          finalizeSuccess(verifyRes.data);
        },
        modal: {
          ondismiss: () => {
            setIsSubmitting(false);
            showCheckoutError('Payment was cancelled before completion. Your bag has been preserved.');
          },
        },
      });

      rzp.open();
    } catch {
      showCheckoutError('An unexpected error occurred during checkout. Please try again.');
      setIsSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="min-h-[70vh] flex flex-col items-center justify-center bg-white px-4 text-center">
        <h2 className="font-serif text-2xl text-gray-900 mb-3">Your Bag is Empty</h2>
        <p className="text-gray-500 text-sm mb-6">Add your favorite pieces before checking out.</p>
        <Link
          href="/collections/new-arrivals"
          className="px-8 py-3 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors"
        >
          Shop Now
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f8] pt-10 pb-24">
      <div className="w-full max-w-[1300px] mx-auto px-4 md:px-8">
        <div className="text-center pb-10 border-b border-gray-200">
          <h1 className="font-serif text-2xl tracking-[0.25em] uppercase text-gray-900 font-medium">
            Secure Checkout
          </h1>
          <div className="text-[11px] text-gray-500 uppercase tracking-widest mt-2 flex items-center justify-center gap-2">
            <span>Bag</span> <span>&gt;</span>
            <span className="text-[#4e342e] font-semibold">Checkout</span> <span>&gt;</span>
            <span>Confirmation</span>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-6 bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-sm">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-10">
          <div className="lg:col-span-7 space-y-10">
            <div className="bg-white p-6 md:p-8 shadow-xs border border-gray-100 rounded-sm">
              <h3 className="font-serif text-lg text-gray-900 uppercase tracking-wide mb-6">
                1. Contact Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    required
                    className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    placeholder="+91 98765 43210"
                    required
                    className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white p-6 md:p-8 shadow-xs border border-gray-100 rounded-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <h3 className="font-serif text-lg text-gray-900 uppercase tracking-wide">
                  2. Shipping Address
                </h3>
                {addresses.length > 0 && (
                  <select
                    defaultValue={defaultAddr?.id || ''}
                    onChange={(e) => selectSavedAddress(e.target.value)}
                    aria-label="Select saved shipping address"
                    className="text-xs border border-gray-200 px-3 py-1.5 bg-white text-gray-700 outline-none focus:border-[#4e342e]"
                  >
                    <option value="">Use Saved Address...</option>
                    {addresses.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.fullName} — {a.city} ({a.pincode})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                      First Name *
                    </label>
                    <input
                      type="text"
                      name="firstName"
                      value={formData.firstName}
                      onChange={handleChange}
                      required
                      className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                      Last Name *
                    </label>
                    <input
                      type="text"
                      name="lastName"
                      value={formData.lastName}
                      onChange={handleChange}
                      required
                      className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                    Street Address / Flat / Floor *
                  </label>
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    required
                    className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                      City *
                    </label>
                    <input
                      type="text"
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      required
                      className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                      State *
                    </label>
                    <input
                      type="text"
                      name="state"
                      value={formData.state}
                      onChange={handleChange}
                      required
                      className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                      PIN Code *
                    </label>
                    <input
                      type="text"
                      name="pincode"
                      pattern="\d{6}"
                      maxLength={6}
                      value={formData.pincode}
                      onChange={handleChange}
                      required
                      className="w-full border border-gray-200 px-3.5 py-2.5 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                </div>
                {user && (
                  <label className="flex items-center gap-2 text-gray-600 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAddressChecked}
                      onChange={(e) => setSaveAddressChecked(e.target.checked)}
                      className="accent-[#4e342e]"
                    />
                    <span>Save this delivery address to my account</span>
                  </label>
                )}
              </div>
            </div>

            <div className="bg-white p-6 md:p-8 shadow-xs border border-gray-100 rounded-sm">
              <h3 className="font-serif text-lg text-gray-900 uppercase tracking-wide mb-6">
                3. Payment Method
              </h3>
              <div className="space-y-3 text-xs">
                {[
                  {
                    id: 'UPI',
                    label: 'UPI / Netbanking via Razorpay',
                    desc: 'Instant checkout with Google Pay, PhonePe, Paytm, or UPI ID',
                  },
                  {
                    id: 'Card',
                    label: 'Credit / Debit Card via Razorpay',
                    desc: 'Visa, MasterCard, RuPay, American Express',
                  },
                  {
                    id: 'COD',
                    label: 'Cash on Delivery (COD)',
                    desc: 'Pay in cash or UPI upon package delivery',
                  },
                ].map((option) => (
                  <label
                    key={option.id}
                    className={`flex items-start gap-3 p-4 border cursor-pointer transition-all ${
                      formData.paymentMethod === option.id
                        ? 'border-[#4e342e] bg-[#faf9f8]'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.id}
                      checked={formData.paymentMethod === option.id}
                      onChange={handleChange}
                      className="mt-0.5 accent-[#4e342e]"
                    />
                    <div>
                      <div className="font-semibold text-gray-900">{option.label}</div>
                      <div className="text-gray-500 text-[11px] mt-0.5">{option.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer shadow-md disabled:opacity-60"
            >
              {isSubmitting
                ? 'Processing Order...'
                : formData.paymentMethod === 'COD'
                  ? `Place COD Order • ₹${total.toLocaleString('en-IN')}`
                  : `Pay Securely • ₹${total.toLocaleString('en-IN')}`}
            </button>

            <p className="text-[11px] text-gray-500 text-center leading-relaxed">
              By placing this order, you agree to our{' '}
              <Link href="/terms-and-conditions" className="underline hover:text-[#4e342e]">Terms &amp; Conditions</Link>,{' '}
              <Link href="/privacy-policy" className="underline hover:text-[#4e342e]">Privacy Policy</Link>,{' '}
              <Link href="/shipping-policy" className="underline hover:text-[#4e342e]">Shipping Policy</Link>, and{' '}
              <Link href="/cancellation-refund-policy" className="underline hover:text-[#4e342e]">Cancellation &amp; Refund Policy</Link>.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white p-6 md:p-8 border border-gray-200/60 sticky top-28 shadow-xs rounded-sm">
            <h3 className="font-serif text-lg text-gray-900 uppercase tracking-wide border-b border-gray-200 pb-4 mb-6">
              Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)
            </h3>

            <div className="divide-y divide-gray-100 max-h-[360px] overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={`${item.id}-${item.size}`} className="py-3 flex gap-3 items-center">
                  <div className="relative w-14 h-18 bg-gray-50 shrink-0">
                    <CatalogImage src={item.image} alt={item.title} fill className="object-cover" />
                    <span className="absolute -top-1.5 -right-1.5 bg-[#4e342e] text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-medium text-gray-800 truncate">{item.title}</h4>
                    <span className="text-[10px] text-gray-400 uppercase">Size: {item.size}</span>
                  </div>
                  <div className="text-xs font-semibold text-gray-900">
                    ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-gray-100 mt-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Enter promo code"
                  aria-label="Promo code"
                  className="flex-1 text-xs border border-gray-200 px-3 py-2 outline-none focus:border-[#4e342e]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="px-4 py-2 bg-gray-900 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {couponStatus && (
                <p className={`text-[11px] mt-1.5 ${couponStatus.ok ? 'text-emerald-700' : 'text-red-500'}`}>
                  {couponStatus.text}
                </p>
              )}
              {promoCode && (
                <button
                  type="button"
                  onClick={() => {
                    removePromoCode();
                    setCouponStatus(null);
                  }}
                  className="text-[11px] text-gray-400 hover:text-red-500 underline mt-1 cursor-pointer"
                >
                  Remove {promoCode}
                </button>
              )}
            </div>

            <div className="space-y-3 pt-6 border-t border-gray-200 mt-4 text-xs text-gray-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-semibold text-gray-900">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount ({promoCode})</span>
                  <span>- ₹{discount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-semibold text-gray-900">
                  {shippingFee === 0 ? 'FREE' : `₹${shippingFee}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-4 text-base font-serif font-bold text-gray-900">
                <span>Total Payable</span>
                <span className="text-[#4e342e]">₹{total.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}

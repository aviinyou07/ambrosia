"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import CatalogImage from '@/components/CatalogImage';
import { useAuth, type Address } from '@/context/AuthContext';
import {
  ApiReturnRequest,
  cancelCustomerOrder,
  changeUserPassword,
  confirmVerifyEmailOtp,
  getMyReturns,
  requestVerifyEmailOtp,
  setStoredToken,
  updateUserProfile,
} from '@/lib/apis';

const getOrderStatusBadgeClass = (status: string) => {
  switch (status) {
    case 'Cancelled':
      return 'bg-red-50 text-red-700 border-red-200';
    case 'Processing':
    case 'Confirmed':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Shipped':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    default:
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
};

export default function AccountPage() {
  const {
    user,
    setUser,
    isLoading,
    logout,
    orders,
    refreshOrders,
    addresses,
    addAddress,
    editAddress,
    removeAddress,
    wishlist,
    toggleWishlist,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'returns' | 'addresses' | 'profile'>('orders');
  const [statusFeedback, setStatusFeedback] = useState<{ text: string; ok: boolean } | null>(null);

  // Order cancellation
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Customer returns list
  const [myReturns, setMyReturns] = useState<ApiReturnRequest[]>([]);
  const [loadingReturns, setLoadingReturns] = useState(false);

  // Address form (create or edit)
  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addrSubmitting, setAddrSubmitting] = useState(false);
  const [addrForm, setAddrForm] = useState({
    fullName: '',
    street: '',
    city: '',
    state: '',
    pincode: '',
    phone: '',
    isDefault: false,
  });

  // Profile & password forms
  const [profileNameOverride, setProfileNameOverride] = useState<string | null>(null);
  const [profilePhoneOverride, setProfilePhoneOverride] = useState<string | null>(null);
  const profileName = profileNameOverride ?? user?.name ?? '';
  const profilePhone = profilePhoneOverride ?? user?.phone ?? '';
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [savingPwd, setSavingPwd] = useState(false);

  // Email verification OTP
  const [verifyOtpSent, setVerifyOtpSent] = useState(false);
  const [verifyOtpCode, setVerifyOtpCode] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);

  useEffect(() => {
    if (!user || activeTab !== 'returns') return;
    let active = true;
    void (async () => {
      const res = await getMyReturns();
      if (!active) return;
      if (res.success && Array.isArray(res.data)) setMyReturns(res.data);
      setLoadingReturns(false);
    })();
    return () => {
      active = false;
    };
  }, [user, activeTab]);

  const showFeedback = (text: string, ok: boolean) => {
    setStatusFeedback({ text, ok });
    setTimeout(() => setStatusFeedback(null), 5000);
  };

  const resetAddrForm = () => {
    setAddrForm({ fullName: '', street: '', city: '', state: '', pincode: '', phone: '', isDefault: false });
    setEditingAddressId(null);
    setIsAddingAddress(false);
  };

  const startEditAddress = (addr: Address) => {
    setEditingAddressId(addr.id);
    setAddrForm({
      fullName: addr.fullName,
      street: addr.street,
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
      phone: addr.phone,
      isDefault: Boolean(addr.isDefault),
    });
    setIsAddingAddress(true);
  };

  const handleAddressSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddrSubmitting(true);
    const res = editingAddressId
      ? await editAddress(editingAddressId, addrForm)
      : await addAddress(addrForm);
    setAddrSubmitting(false);

    if (!res.success) {
      showFeedback(res.message || 'Could not save address.', false);
      return;
    }
    showFeedback(editingAddressId ? 'Address updated.' : 'Address saved.', true);
    resetAddrForm();
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    const res = await cancelCustomerOrder(orderId, 'Cancelled from My Account');
    setCancellingId(null);
    if (!res.success) {
      showFeedback(res.message || 'Could not cancel order.', false);
      return;
    }
    await refreshOrders();
    showFeedback(`Order #${orderId} cancelled and inventory restored.`, true);
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const res = await updateUserProfile({ name: profileName, phone: profilePhone });
    setSavingProfile(false);
    if (!res.success || !res.data) {
      showFeedback(res.message || 'Failed to update profile.', false);
      return;
    }
    setUser(res.data);
    showFeedback('Profile details updated.', true);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      showFeedback('New passwords do not match.', false);
      return;
    }
    setSavingPwd(true);
    const res = await changeUserPassword({
      current_password: pwdForm.current_password,
      new_password: pwdForm.new_password,
    });
    setSavingPwd(false);
    if (!res.success) {
      showFeedback(res.message || 'Failed to change password.', false);
      return;
    }
    if (res.data?.token) {
      setStoredToken(res.data.token);
    }
    setPwdForm({ current_password: '', new_password: '', confirm_password: '' });
    showFeedback('Password updated cleanly. A confirmation alert was sent from security@ambrosiavastra.com.', true);
  };

  const handleRequestEmailVerify = async () => {
    setVerifyingEmail(true);
    const res = await requestVerifyEmailOtp();
    setVerifyingEmail(false);
    if (!res.success) {
      showFeedback(res.message || 'Could not send verification OTP.', false);
      return;
    }
    setVerifyOtpSent(true);
    showFeedback('Verification code sent to your email address.', true);
  };

  const handleConfirmEmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyingEmail(true);
    const res = await confirmVerifyEmailOtp(verifyOtpCode.trim());
    setVerifyingEmail(false);
    if (!res.success || !res.data?.user) {
      showFeedback(res.message || 'Invalid verification code.', false);
      return;
    }
    setUser(res.data.user);
    setVerifyOtpSent(false);
    setVerifyOtpCode('');
    await refreshOrders();
    showFeedback('Email verified! Any past guest orders with this email are now linked.', true);
  };

  if (isLoading) {
    return (
      <main className="min-h-[60vh] bg-[#faf9f8] flex items-center justify-center">
        <p className="text-xs uppercase tracking-widest text-gray-400">Loading your account...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-[70vh] bg-[#faf9f8] flex items-center justify-center px-4 py-20">
        <div className="bg-white p-8 md:p-12 border border-gray-100 shadow-sm max-w-md w-full text-center rounded-sm">
          <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase block mb-2">
            My Ambrosia
          </span>
          <h1 className="font-serif text-2xl text-gray-900 mb-3">Sign In to View Your Account</h1>
          <p className="text-xs text-gray-500 font-light mb-8 leading-relaxed">
            Access your past orders, delivery tracking, saved addresses, and wishlist.
          </p>
          <div className="flex flex-col gap-3">
            <Link
              href="/auth/login"
              className="w-full py-3.5 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors"
            >
              Sign In
            </Link>
            <Link
              href="/auth/register"
              className="w-full py-3.5 border border-[#4e342e] text-[#4e342e] text-xs font-semibold tracking-[0.2em] uppercase hover:bg-gray-50 transition-colors"
            >
              Create Account
            </Link>
          </div>
          <div className="mt-6 pt-6 border-t border-gray-100 text-xs text-gray-500">
            Checked out as a guest?{' '}
            <Link href="/order-tracking" className="text-[#4e342e] underline font-medium">
              Track your order here
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f8] pt-12 pb-24">
      <div className="w-full max-w-[1200px] mx-auto px-4 md:px-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-8 border-b border-gray-200 gap-4">
          <div>
            <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase block mb-1">
              My Ambrosia
            </span>
            <h1 className="text-[28px] md:text-[34px] font-serif text-gray-900 tracking-wide">
              Welcome, {user.name}
            </h1>
          </div>

          <button
            type="button"
            onClick={logout}
            className="text-xs text-red-600 hover:underline uppercase tracking-wider font-semibold cursor-pointer"
          >
            Sign Out
          </button>
        </div>

        {statusFeedback && (
          <div
            className={`mt-6 p-3.5 border text-xs ${
              statusFeedback.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {statusFeedback.text}
          </div>
        )}

        {user.email_verified === false && (
          <div className="mt-6 bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <strong>Verify your email</strong> ({user.email}) to link past guest orders and secure password recovery.
            </div>
            {!verifyOtpSent ? (
              <button
                type="button"
                disabled={verifyingEmail}
                onClick={handleRequestEmailVerify}
                className="px-4 py-2 bg-[#4e342e] text-white text-[11px] uppercase tracking-wider font-semibold shrink-0 cursor-pointer disabled:opacity-60"
              >
                {verifyingEmail ? 'Sending...' : 'Send Verification Code'}
              </button>
            ) : (
              <form onSubmit={handleConfirmEmailVerify} className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={verifyOtpCode}
                  onChange={(e) => setVerifyOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit OTP"
                  className="border border-amber-300 bg-white px-2.5 py-1.5 w-28 text-center font-mono"
                />
                <button
                  type="submit"
                  disabled={verifyingEmail}
                  className="px-4 py-1.5 bg-[#4e342e] text-white text-[11px] uppercase tracking-wider font-semibold cursor-pointer"
                >
                  Verify
                </button>
              </form>
            )}
          </div>
        )}

        <div className="flex gap-6 sm:gap-8 border-b border-gray-200 mt-8 text-xs uppercase tracking-widest overflow-x-auto">
          {[
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'wishlist', label: `Wishlist (${wishlist.length})` },
            { id: 'returns', label: 'Returns' },
            { id: 'addresses', label: `Addresses (${addresses.length})` },
            { id: 'profile', label: 'Profile & Security' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                const nextTab = tab.id as typeof activeTab;
                if (nextTab === 'returns') setLoadingReturns(true);
                setActiveTab(nextTab);
              }}
              className={`pb-4 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? 'border-[#4e342e] text-[#4e342e]'
                  : 'border-transparent text-gray-400 hover:text-gray-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="pt-8">
          {activeTab === 'orders' && (
            <div className="space-y-6">
              {orders.length === 0 ? (
                <div className="bg-white p-12 text-center border border-gray-100 rounded-sm">
                  <h3 className="font-serif text-lg text-gray-800 mb-2">No Orders Yet</h3>
                  <p className="text-xs text-gray-500 mb-6">When you place an order, it will appear here with full status tracking.</p>
                  <Link
                    href="/collections/new-arrivals"
                    className="inline-block px-8 py-3 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-widest hover:bg-[#3e2a25]"
                  >
                    Start Shopping
                  </Link>
                </div>
              ) : (
                orders.map((ord) => (
                  <div key={ord.id} className="bg-white p-6 border border-gray-100 shadow-2xs rounded-sm">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center pb-4 border-b border-gray-100 gap-2 mb-4 text-xs">
                      <div>
                        <span className="text-gray-400 uppercase tracking-wider text-[10px] mr-2">Order</span>
                        <strong className="text-gray-900 font-mono text-sm">{ord.id}</strong>
                        <span className="text-gray-400 ml-3">• {ord.date}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${getOrderStatusBadgeClass(ord.status)}`}>
                          {ord.status}
                        </span>
                        {ord.paymentStatus && (
                          <span className="text-[10px] uppercase tracking-wider text-gray-500">
                            ({ord.paymentMethod} • {ord.paymentStatus})
                          </span>
                        )}
                        <span className="font-serif text-sm font-bold text-[#4e342e]">
                          ₹{ord.total.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-gray-50">
                      {ord.items.map((item) => (
                        <div key={`${item.id}-${item.size}`} className="py-3 flex items-center justify-between text-xs gap-4">
                          <div className="flex items-center gap-4">
                            <div className="relative w-12 h-16 bg-gray-50 shrink-0">
                              <CatalogImage src={item.image} alt={item.title} fill className="object-cover" />
                            </div>
                            <div>
                              <span className="font-medium text-gray-800">{item.title}</span>
                              <div className="text-[11px] text-gray-400 mt-0.5">Size: {item.size} | Qty: {item.quantity}</div>
                            </div>
                          </div>
                          <div className="font-semibold text-gray-900">
                            ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 border-t border-gray-100 flex flex-wrap justify-between items-center gap-3 text-xs text-gray-500">
                      <div>
                        <span>Shipped to: {ord.shippingAddress.fullName}, {ord.shippingAddress.city}</span>
                        {ord.trackingNumber && (
                          <span className="block text-[11px] text-gray-600 mt-0.5">
                            AWB ({ord.trackingCarrier || 'Courier'}): <strong className="font-mono">{ord.trackingNumber}</strong>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4">
                        {['Confirmed', 'Processing'].includes(ord.status) && (
                          <button
                            type="button"
                            disabled={cancellingId === ord.id}
                            onClick={() => handleCancelOrder(ord.id)}
                            className="text-red-600 hover:underline font-medium cursor-pointer disabled:opacity-50"
                          >
                            {cancellingId === ord.id ? 'Cancelling...' : 'Cancel Order'}
                          </button>
                        )}
                        {ord.status === 'Delivered' && (
                          <Link
                            href={`/returns/raise?orderId=${encodeURIComponent(ord.id)}`}
                            className="text-gray-600 hover:text-[#4e342e] underline"
                          >
                            Return / Exchange
                          </Link>
                        )}
                        <Link
                          href={`/order-tracking?id=${encodeURIComponent(ord.id)}`}
                          className="text-[#4e342e] underline font-medium hover:text-black"
                        >
                          Track Package →
                        </Link>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'wishlist' && (
            <div>
              {wishlist.length === 0 ? (
                <div className="bg-white p-12 text-center border border-gray-100 rounded-sm">
                  <h3 className="font-serif text-lg text-gray-800 mb-2">Your Wishlist Is Empty</h3>
                  <p className="text-xs text-gray-500 mb-6">Save your favourite silhouettes to revisit or shop later.</p>
                  <Link
                    href="/collections/all"
                    className="inline-block px-8 py-3 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-widest hover:bg-[#3e2a25]"
                  >
                    Browse Collections
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                  {wishlist.map((prod) => (
                    <div key={prod.id} className="bg-white border border-gray-100 p-3 flex flex-col justify-between">
                      <Link href={`/products/${prod.slug}`} className="group block">
                        <div className="relative aspect-[3/4] bg-gray-50 overflow-hidden mb-3">
                          <CatalogImage src={prod.images[0]} alt={prod.title} fill className="object-cover group-hover:scale-105 transition-transform duration-500" />
                        </div>
                        <h4 className="text-xs font-medium text-gray-800 line-clamp-1 group-hover:text-[#4e342e]">{prod.title}</h4>
                        <p className="text-xs font-semibold text-gray-900 mt-1">₹{prod.price.toLocaleString('en-IN')}</p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(prod.id)}
                        className="mt-3 text-[11px] text-red-500 hover:underline text-left cursor-pointer"
                      >
                        Remove from Wishlist
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'returns' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-serif text-lg text-gray-900">Your Return &amp; Exchange Requests</h3>
                <Link
                  href="/returns/raise"
                  className="px-4 py-2 border border-[#4e342e] text-[#4e342e] text-xs font-semibold uppercase tracking-wider hover:bg-[#4e342e] hover:text-white transition-colors"
                >
                  + Raise New Request
                </Link>
              </div>
              {loadingReturns ? (
                <div className="bg-white p-8 border border-gray-100 text-xs text-gray-400">Loading return requests...</div>
              ) : myReturns.length === 0 ? (
                <div className="bg-white p-8 border border-gray-100 text-xs text-gray-500">
                  No return or exchange requests filed yet.
                </div>
              ) : (
                myReturns.map((rr) => (
                  <div key={rr.id} className="bg-white p-5 border border-gray-100 text-xs flex flex-col sm:flex-row justify-between gap-4">
                    <div>
                      <div className="font-mono font-bold text-gray-900">{rr.id} • Order #{rr.order_id}</div>
                      <div className="text-gray-600 mt-1">{rr.request_type}: {rr.reason}</div>
                      {rr.admin_notes && <div className="text-gray-500 mt-1">Note: {rr.admin_notes}</div>}
                      {rr.pickup_tracking && <div className="text-gray-500 mt-0.5">Pickup Tracking: {rr.pickup_tracking}</div>}
                    </div>
                    <div className="text-right">
                      <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-800 text-[10px] font-semibold uppercase tracking-wider">
                        {rr.status}
                      </span>
                      <div className="text-[11px] text-gray-400 mt-2">
                        {new Date(rr.created_at).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'addresses' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="font-serif text-lg text-gray-900">Delivery Addresses</h3>
                <button
                  type="button"
                  onClick={() => (isAddingAddress ? resetAddrForm() : setIsAddingAddress(true))}
                  className="px-4 py-2 border border-[#4e342e] text-[#4e342e] text-xs font-semibold uppercase tracking-wider hover:bg-[#4e342e] hover:text-white transition-colors cursor-pointer"
                >
                  {isAddingAddress ? 'Cancel' : '+ Add Address'}
                </button>
              </div>

              {isAddingAddress && (
                <form onSubmit={handleAddressSubmit} className="bg-white p-6 border border-gray-200 text-xs space-y-4">
                  <h4 className="font-serif text-sm uppercase tracking-wider text-gray-800">
                    {editingAddressId ? 'Edit Saved Address' : 'Add New Address'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      placeholder="Full Name"
                      value={addrForm.fullName}
                      onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                      required
                      className="border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                    />
                    <input
                      type="tel"
                      placeholder="Phone Number"
                      value={addrForm.phone}
                      onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                      required
                      className="border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Street Address, Building, Apartment"
                    value={addrForm.street}
                    onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                    required
                    className="w-full border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <input
                      type="text"
                      placeholder="City"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                      required
                      className="border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                    />
                    <input
                      type="text"
                      placeholder="State"
                      value={addrForm.state}
                      onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                      required
                      className="border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                    />
                    <input
                      type="text"
                      placeholder="6-Digit PIN Code"
                      pattern="\d{6}"
                      value={addrForm.pincode}
                      onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                      required
                      className="border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={addrForm.isDefault}
                      onChange={(e) => setAddrForm({ ...addrForm, isDefault: e.target.checked })}
                      className="accent-[#4e342e]"
                    />
                    <span>Set as default shipping address</span>
                  </label>
                  <button
                    type="submit"
                    disabled={addrSubmitting}
                    className="px-6 py-2.5 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#3e2a25] cursor-pointer disabled:opacity-60"
                  >
                    {addrSubmitting ? 'Saving...' : editingAddressId ? 'Update Address' : 'Save Address'}
                  </button>
                </form>
              )}

              {addresses.length === 0 ? (
                <div className="bg-white p-8 border border-gray-100 text-xs text-gray-500">
                  No saved addresses yet. Add one above for faster checkout.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div key={addr.id} className="bg-white p-6 border border-gray-100 shadow-2xs rounded-sm text-xs relative">
                      <div className="flex items-center justify-between mb-1">
                        <div className="font-semibold text-sm text-gray-900">{addr.fullName}</div>
                        {addr.isDefault && (
                          <span className="px-2 py-0.5 bg-[#faf3f0] text-[#4e342e] text-[10px] uppercase tracking-wider font-semibold">
                            Default
                          </span>
                        )}
                      </div>
                      <div className="text-gray-600 leading-relaxed mb-3">
                        {addr.street}<br />
                        {addr.city}, {addr.state} - {addr.pincode}<br />
                        Phone: {addr.phone}
                      </div>
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => startEditAddress(addr)}
                          className="text-[#4e342e] hover:underline text-[11px] cursor-pointer"
                        >
                          Edit
                        </button>
                        {!addr.isDefault && (
                          <button
                            type="button"
                            onClick={() => void editAddress(addr.id, { isDefault: true })}
                            className="text-gray-600 hover:underline text-[11px] cursor-pointer"
                          >
                            Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void removeAddress(addr.id)}
                          className="text-red-500 hover:underline text-[11px] cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl">
              <form onSubmit={handleProfileSave} className="bg-white p-6 md:p-8 border border-gray-100 text-xs space-y-4">
                <h3 className="font-serif text-lg text-gray-900 mb-2">Account Profile</h3>
                <div>
                  <label htmlFor="prof-name" className="block text-gray-500 mb-1 uppercase tracking-wider text-[10px]">
                    Full Name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileNameOverride(e.target.value)}
                    className="w-full border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>
                <div>
                  <label htmlFor="prof-email" className="block text-gray-500 mb-1 uppercase tracking-wider text-[10px]">
                    Email Address
                  </label>
                  <input
                    id="prof-email"
                    type="email"
                    readOnly
                    value={user.email}
                    className="w-full border border-gray-200 bg-gray-50 p-2.5 text-gray-500 outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prof-phone" className="block text-gray-500 mb-1 uppercase tracking-wider text-[10px]">
                    Phone Number
                  </label>
                  <input
                    id="prof-phone"
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhoneOverride(e.target.value)}
                    className="w-full border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-6 py-2.5 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#3e2a25] cursor-pointer disabled:opacity-60"
                >
                  {savingProfile ? 'Saving...' : 'Update Profile'}
                </button>
              </form>

              <form onSubmit={handleChangePassword} className="bg-white p-6 md:p-8 border border-gray-100 text-xs space-y-4">
                <h3 className="font-serif text-lg text-gray-900 mb-2">Change Password</h3>
                <div>
                  <label htmlFor="cur-pwd" className="block text-gray-500 mb-1 uppercase tracking-wider text-[10px]">
                    Current Password
                  </label>
                  <input
                    id="cur-pwd"
                    type="password"
                    required
                    value={pwdForm.current_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })}
                    className="w-full border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>
                <div>
                  <label htmlFor="new-pwd" className="block text-gray-500 mb-1 uppercase tracking-wider text-[10px]">
                    New Password
                  </label>
                  <input
                    id="new-pwd"
                    type="password"
                    required
                    minLength={6}
                    value={pwdForm.new_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })}
                    className="w-full border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>
                <div>
                  <label htmlFor="conf-pwd" className="block text-gray-500 mb-1 uppercase tracking-wider text-[10px]">
                    Confirm New Password
                  </label>
                  <input
                    id="conf-pwd"
                    type="password"
                    required
                    minLength={6}
                    value={pwdForm.confirm_password}
                    onChange={(e) => setPwdForm({ ...pwdForm, confirm_password: e.target.value })}
                    className="w-full border border-gray-200 p-2.5 outline-none focus:border-[#4e342e]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="px-6 py-2.5 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#3e2a25] cursor-pointer disabled:opacity-60"
                >
                  {savingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

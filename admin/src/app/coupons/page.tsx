"use client";
import React, { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, CheckCircle2, XCircle, X, Search } from 'lucide-react';
import {
  getAdminCoupons,
  createCoupon,
  updateCoupon,
  toggleCouponActive,
  deleteCoupon,
} from '@/lib/apis';

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    discount_type: 'percentage' as 'percentage' | 'fixed',
    discount_value: '',
    min_order_value: '0',
    max_discount_amount: '',
    usage_limit: '',
    expires_at: '',
  });

  const fetchCoupons = async () => {
    setErrorMsg(null);
    try {
      const res = await getAdminCoupons();
      if (res.success && res.data) {
        setCoupons(res.data);
      } else {
        setErrorMsg(res.message || 'Failed to load coupons.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error loading coupons.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const openCreateModal = () => {
    setErrorMsg(null);
    setEditingCoupon(null);
    setFormData({
      code: '',
      discount_type: 'percentage',
      discount_value: '15',
      min_order_value: '1999',
      max_discount_amount: '',
      usage_limit: '100',
      expires_at: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (c: any) => {
    setErrorMsg(null);
    setEditingCoupon(c);
    setFormData({
      code: c.code,
      discount_type: c.discount_type,
      discount_value: String(c.discount_value),
      min_order_value: String(c.min_order_value || '0'),
      max_discount_amount: c.max_discount_amount ? String(c.max_discount_amount) : '',
      usage_limit: c.usage_limit ? String(c.usage_limit) : '',
      expires_at: c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 10) : '',
    });
    setIsModalOpen(true);
  };

  const handleToggle = async (c: any) => {
    setErrorMsg(null);
    const nextState = !c.is_active;
    const res = await toggleCouponActive(c.id, nextState);
    if (res.success) {
      setCoupons((prev) =>
        prev.map((item) => (item.id === c.id ? { ...item, is_active: nextState } : item))
      );
      setStatusMsg(`Voucher ${c.code} ${nextState ? 'activated' : 'disabled'}.`);
      setTimeout(() => setStatusMsg(null), 3000);
    } else {
      setErrorMsg(res.message || 'Failed to toggle status');
    }
  };

  const handleDelete = async (id: string, code: string) => {
    setErrorMsg(null);
    const res = await deleteCoupon(id);
    setConfirmDeleteId(null);
    if (res.success) {
      setCoupons((prev) => prev.filter((item) => item.id !== id));
      setStatusMsg(`Voucher ${code} deleted.`);
      setTimeout(() => setStatusMsg(null), 3000);
    } else {
      setErrorMsg(res.message || 'Failed to delete coupon');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const val = parseFloat(formData.discount_value);
    if (formData.discount_type === 'percentage' && (!Number.isFinite(val) || val <= 0 || val > 100)) {
      setErrorMsg('Percentage discount must be between 1 and 100.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        code: formData.code.trim().toUpperCase(),
        discount_type: formData.discount_type,
        discount_value: val,
        min_order_value: parseFloat(formData.min_order_value) || 0,
        max_discount_amount:
          formData.discount_type === 'percentage' && formData.max_discount_amount
            ? parseFloat(formData.max_discount_amount)
            : null,
        usage_limit: formData.usage_limit ? parseInt(formData.usage_limit, 10) : null,
        expires_at: formData.expires_at || null,
      };

      const res = editingCoupon
        ? await updateCoupon(editingCoupon.id, payload)
        : await createCoupon({
            ...payload,
            usage_limit: payload.usage_limit ?? undefined,
            expires_at: payload.expires_at ?? undefined,
          });

      if (res.success) {
        setIsModalOpen(false);
        setStatusMsg(`Voucher ${payload.code} saved.`);
        setTimeout(() => setStatusMsg(null), 3000);
        fetchCoupons();
      } else {
        setErrorMsg(res.message || 'Failed to save coupon');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Server error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCoupons = coupons.filter((c) => {
    if (!search.trim()) return true;
    return String(c.code || '').toLowerCase().includes(search.trim().toLowerCase());
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Promotions &amp; Discount Vouchers
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Generate promotional promo codes, establish minimum threshold values, and manage voucher limits.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center space-x-2 px-4 py-2.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white text-xs font-semibold rounded-xl shadow-lg transition-all border border-[#8d6e63]/40"
        >
          <Plus className="w-4 h-4" />
          <span>Create Coupon Code</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={fetchCoupons} className="underline text-amber-300 ml-4">Retry</button>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-xl text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="relative w-full sm:w-80">
        <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search coupon code..."
          className="w-full pl-10 pr-4 py-2 bg-[#11141e] border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#8d6e63]"
        />
      </div>

      <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800/80 text-gray-400 uppercase tracking-wider text-[10px] bg-[#0d0f17]">
                <th className="py-3.5 px-4 font-semibold">Voucher Code</th>
                <th className="py-3.5 px-4 font-semibold">Benefit</th>
                <th className="py-3.5 px-4 font-semibold">Minimum Cart</th>
                <th className="py-3.5 px-4 font-semibold">Usage Meter</th>
                <th className="py-3.5 px-4 font-semibold">Expiration</th>
                <th className="py-3.5 px-4 font-semibold">State</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/40">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    Loading promotion rules...
                  </td>
                </tr>
              ) : filteredCoupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    No matching discount coupons configured.
                  </td>
                </tr>
              ) : (
                filteredCoupons.map((c) => {
                  const isExpired = Boolean(c.expires_at && new Date(c.expires_at).getTime() < Date.now());
                  return (
                  <tr key={c.id} className="hover:bg-gray-800/20 transition-colors">
                    <td className="py-3.5 px-4">
                      <span className="font-mono font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        {c.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-white">
                      {c.discount_type === 'percentage'
                        ? `${c.discount_value}% OFF${c.max_discount_amount ? ` (up to ₹${parseFloat(c.max_discount_amount).toLocaleString('en-IN')})` : ''}`
                        : `₹${parseFloat(c.discount_value).toLocaleString('en-IN')} Flat`}
                    </td>
                    <td className="py-3.5 px-4 text-gray-300">
                      ₹{parseFloat(c.min_order_value || '0').toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 text-gray-300">
                      {c.times_used || 0} / {c.usage_limit || '∞'} used
                    </td>
                    <td className="py-3.5 px-4 text-gray-400">
                      {c.expires_at
                        ? new Date(c.expires_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'No Expiry'}
                    </td>
                    <td className="py-3.5 px-4">
                      {isExpired ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] border font-medium bg-amber-500/10 text-amber-400 border-amber-500/30">
                          <XCircle className="w-3 h-3" />
                          <span>Expired</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => handleToggle(c)}
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] border font-medium ${
                            c.is_active
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                              : 'bg-gray-800 text-gray-500 border-gray-700'
                          }`}
                        >
                          {c.is_active ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          <span>{c.is_active ? 'Active' : 'Disabled'}</span>
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => openEditModal(c)}
                          className="p-1.5 text-gray-400 hover:text-amber-400 hover:bg-gray-800 rounded-lg transition-colors"
                          title="Edit Coupon"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === c.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(c.id, c.code)}
                            className="px-2 py-1 bg-red-600 text-white rounded text-[10px] font-semibold"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(c.id)}
                            className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-950/20 rounded-lg transition-colors"
                            title="Delete Coupon"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between">
              <h3 className="text-base font-serif font-bold text-white">
                {editingCoupon ? 'Edit Promo Voucher' : 'Create Promo Voucher'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-gray-400 mb-1 font-medium">Coupon Code *</label>
                <input
                  type="text"
                  required
                  value={formData.code}
                  onChange={(e) => setFormData((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
                  placeholder="e.g. AMBROSIA10"
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-amber-400 font-mono font-bold uppercase focus:outline-none focus:border-[#8d6e63]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Discount Type</label>
                  <select
                    value={formData.discount_type}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        discount_type: e.target.value as 'percentage' | 'fixed',
                      }))
                    }
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Discount Value *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={formData.discount_type === 'percentage' ? 100 : undefined}
                    value={formData.discount_value}
                    onChange={(e) => setFormData((prev) => ({ ...prev, discount_value: e.target.value }))}
                    placeholder="15"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white font-bold focus:outline-none"
                  />
                </div>
              </div>

              {formData.discount_type === 'percentage' && (
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Max Discount Cap (₹ optional)</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.max_discount_amount}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, max_discount_amount: e.target.value }))
                    }
                    placeholder="No cap if empty (e.g. 500)"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Min Order Cart (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.min_order_value}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, min_order_value: e.target.value }))
                    }
                    placeholder="1999"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-medium">Total Usage Limit</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.usage_limit}
                    onChange={(e) => setFormData((prev) => ({ ...prev, usage_limit: e.target.value }))}
                    placeholder="Unlimited if empty"
                    className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-400 mb-1 font-medium">Expiration Date</label>
                <input
                  type="date"
                  value={formData.expires_at}
                  onChange={(e) => setFormData((prev) => ({ ...prev, expires_at: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-800 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-[#4e342e] hover:bg-[#5d3f37] text-white font-semibold rounded-xl shadow-md border border-[#8d6e63]/40"
                >
                  {submitting ? 'Saving...' : editingCoupon ? 'Save Changes' : 'Issue Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

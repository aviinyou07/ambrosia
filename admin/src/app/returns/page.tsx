"use client";
import React, { useEffect, useState } from 'react';
import { X, Search } from 'lucide-react';
import {
  getAdminReturns,
  getAdminReturnDetails,
  resolveAssetUrl,
  updateReturnRequestStatus,
} from '@/lib/apis';

const statusFilters = ['All', 'Pending', 'Approved', 'Pickup Scheduled', 'Rejected', 'Completed', 'Refunded'];

export default function AdminReturnsPage() {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState('All');
  const [search, setSearch] = useState('');

  const [selectedReturn, setSelectedReturn] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [pickupTracking, setPickupTracking] = useState('');
  const [refundAmount, setRefundAmount] = useState('');

  const fetchReturns = async () => {
    setErrorMsg(null);
    try {
      const res = await getAdminReturns(activeFilter);
      if (res.success && res.data) {
        setReturns(res.data);
      } else {
        setErrorMsg(res.message || 'Failed to load return requests.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error loading return requests.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns();
  }, [activeFilter]);

  const openDetails = async (ret: any) => {
    setErrorMsg(null);
    setSelectedReturn(ret);
    setAdminNotes(ret.admin_notes || '');
    setPickupTracking(ret.pickup_tracking || '');
    setRefundAmount(
      ret.refund_amount !== null && ret.refund_amount !== undefined ? String(ret.refund_amount) : ''
    );
    setIsModalOpen(true);

    const res = await getAdminReturnDetails(ret.id);
    if (res.success && res.data) {
      setSelectedReturn(res.data);
      setAdminNotes(res.data.admin_notes || '');
      setPickupTracking(res.data.pickup_tracking || '');
      setRefundAmount(
        res.data.refund_amount !== null && res.data.refund_amount !== undefined
          ? String(res.data.refund_amount)
          : ''
      );
    }
  };

  const handleUpdateStatus = async (returnId: string, status: string, includeDetails = false) => {
    setErrorMsg(null);
    setUpdating(true);
    try {
      const details = includeDetails
        ? {
            admin_notes: adminNotes.trim() || undefined,
            pickup_tracking: pickupTracking.trim() || undefined,
            refund_amount: refundAmount.trim() ? parseFloat(refundAmount) : null,
          }
        : undefined;
      const res = await updateReturnRequestStatus(returnId, status, details);
      if (res.success) {
        fetchReturns();
        setStatusMsg(`Claim #${returnId} marked as ${status}.`);
        setTimeout(() => setStatusMsg(null), 3500);
        if (selectedReturn && selectedReturn.id === returnId) {
          setSelectedReturn((prev: any) => ({ ...prev, status, ...(res.data || {}) }));
        }
      } else {
        setErrorMsg(res.message || 'Failed to update status');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error updating status');
    } finally {
      setUpdating(false);
    }
  };

  const filteredReturns = returns.filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      String(r.id || '').toLowerCase().includes(q) ||
      String(r.order_id || '').toLowerCase().includes(q) ||
      String(r.customer_name || '').toLowerCase().includes(q) ||
      String(r.customer_email || '').toLowerCase().includes(q) ||
      String(r.reason || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Returns, Exchanges &amp; Dispute Resolution
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Resolve consumer return claims, schedule reverse pickup logistics, and authorize refund releases.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={fetchReturns} className="underline text-amber-300 ml-4">Retry</button>
        </div>
      )}

      {statusMsg && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-xl text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
        <div className="flex flex-wrap gap-1 bg-[#11141e] p-1 rounded-xl border border-gray-800/80 w-fit">
          {statusFilters.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeFilter === tab
                  ? 'bg-[#4e342e] text-white shadow-sm'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Claim, Order, Customer..."
            className="w-full pl-10 pr-4 py-2 bg-[#11141e] border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#8d6e63]"
          />
        </div>
      </div>

      <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800/80 text-gray-400 uppercase tracking-wider text-[10px] bg-[#0d0f17]">
                <th className="py-3.5 px-4 font-semibold">Claim ID</th>
                <th className="py-3.5 px-4 font-semibold">Order ID</th>
                <th className="py-3.5 px-4 font-semibold">Customer</th>
                <th className="py-3.5 px-4 font-semibold">Request Type</th>
                <th className="py-3.5 px-4 font-semibold">Reason</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/40">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    Inspecting dispute queue...
                  </td>
                </tr>
              ) : filteredReturns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-gray-500">
                    No return claims under {activeFilter} status.
                  </td>
                </tr>
              ) : (
                filteredReturns.map((r) => {
                  let statusColor = 'bg-gray-800 text-gray-300 border-gray-700';
                  if (r.status === 'Pending') statusColor = 'bg-amber-500/10 text-amber-400 border-amber-500/30';
                  if (r.status === 'Approved') statusColor = 'bg-blue-500/10 text-blue-400 border-blue-500/30';
                  if (r.status === 'Pickup Scheduled') statusColor = 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30';
                  if (r.status === 'Rejected') statusColor = 'bg-red-500/10 text-red-400 border-red-500/30';
                  if (r.status === 'Refunded' || r.status === 'Completed') statusColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';

                  return (
                    <tr key={r.id} className="hover:bg-gray-800/20 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-amber-400">{r.id}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-300">#{r.order_id}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-white">{r.customer_name || 'Customer'}</p>
                        <p className="text-[10px] text-gray-500">{r.customer_email}</p>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-gray-200">{r.request_type}</td>
                      <td className="py-3.5 px-4 text-gray-400 max-w-xs truncate">{r.reason}</td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] border font-medium ${statusColor}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => openDetails(r)}
                            className="px-2.5 py-1 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-xs transition-colors"
                          >
                            Inspect
                          </button>
                          {r.status === 'Pending' && (
                            <>
                              <button
                                disabled={updating}
                                onClick={() => handleUpdateStatus(r.id, 'Approved')}
                                className="px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-40 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px]"
                              >
                                Approve
                              </button>
                              <button
                                disabled={updating}
                                onClick={() => handleUpdateStatus(r.id, 'Rejected')}
                                className="px-2.5 py-1 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-40 text-red-400 border border-red-500/30 rounded-lg text-[10px]"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {r.status === 'Approved' && (
                            <button
                              disabled={updating}
                              onClick={() => handleUpdateStatus(r.id, 'Pickup Scheduled')}
                              className="px-2.5 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-40 text-cyan-400 border border-cyan-500/30 rounded-lg text-[10px]"
                            >
                              Schedule Pickup
                            </button>
                          )}
                          {r.status === 'Pickup Scheduled' && (
                            <button
                              disabled={updating}
                              onClick={() => handleUpdateStatus(r.id, r.request_type === 'Return' ? 'Refunded' : 'Completed')}
                              className="px-2.5 py-1 bg-purple-500/10 hover:bg-purple-500/20 disabled:opacity-40 text-purple-400 border border-purple-500/30 rounded-lg text-[10px]"
                            >
                              {r.request_type === 'Return' ? 'Issue Refund' : 'Mark Completed'}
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

      {isModalOpen && selectedReturn && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-amber-400 uppercase">Dispute Inspection</span>
                <h3 className="text-base font-serif font-bold text-white mt-0.5">
                  Claim #{selectedReturn.id}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
              <div className="bg-[#0b0d13] p-4 rounded-xl border border-gray-800 space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-400">Order Reference:</span>
                  <span className="font-mono font-bold text-amber-400">#{selectedReturn.order_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Claim Type:</span>
                  <span className="text-white font-medium">{selectedReturn.request_type}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Current Status:</span>
                  <span className="text-amber-300 font-medium">{selectedReturn.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Stated Reason:</span>
                  <span className="text-white font-medium">{selectedReturn.reason}</span>
                </div>
                {selectedReturn.comments && (
                  <div className="pt-2 border-t border-gray-800 text-gray-300 italic">
                    &ldquo;{selectedReturn.comments}&rdquo;
                  </div>
                )}
              </div>

              {Array.isArray(selectedReturn.items) && selectedReturn.items.length > 0 && (
                <div>
                  <h4 className="font-semibold text-gray-300 uppercase tracking-wider text-[10px] mb-2">
                    Order Items
                  </h4>
                  <div className="space-y-2">
                    {selectedReturn.items.map((it: any) => {
                      const imgSrc = resolveAssetUrl(it.image);
                      return (
                        <div
                          key={it.id}
                          className="p-2.5 bg-[#0b0d13] border border-gray-800 rounded-lg flex items-center justify-between"
                        >
                          <div className="flex items-center space-x-2.5">
                            <div className="w-8 h-10 rounded bg-gray-800 overflow-hidden shrink-0">
                              {imgSrc && <img src={imgSrc} alt="" className="w-full h-full object-cover" />}
                            </div>
                            <div>
                              <p className="font-medium text-white">{it.title}</p>
                              <p className="text-[10px] text-gray-400">Size {it.size} • Qty {it.quantity}</p>
                            </div>
                          </div>
                          <p className="font-bold text-white">
                            ₹{(parseFloat(it.unit_price) * it.quantity).toLocaleString('en-IN')}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-[#0b0d13] p-4 rounded-xl border border-gray-800 space-y-3">
                <h4 className="font-semibold text-gray-300 uppercase tracking-wider text-[10px]">
                  Resolution &amp; Reverse Logistics
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-400 mb-1">Reverse Pickup AWB</label>
                    <input
                      type="text"
                      value={pickupTracking}
                      onChange={(e) => setPickupTracking(e.target.value)}
                      placeholder="e.g. REV-849201"
                      className="w-full px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-amber-400 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">Refund Amount (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      placeholder="Optional override"
                      className="w-full px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-gray-400 mb-1">Resolution / Internal Notes</label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Inspection outcome, refund reference, or rejection note..."
                    className="w-full px-3 py-2 bg-[#11141e] border border-gray-800 rounded-lg text-white"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-gray-800 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdateStatus(selectedReturn.id, 'Approved', true)}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-semibold shadow"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdateStatus(selectedReturn.id, 'Pickup Scheduled', true)}
                  className="px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl font-semibold shadow"
                >
                  Pickup Scheduled
                </button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdateStatus(selectedReturn.id, 'Completed', true)}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold shadow"
                >
                  Completed
                </button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdateStatus(selectedReturn.id, 'Refunded', true)}
                  className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-semibold shadow"
                >
                  Refunded
                </button>
                <button
                  type="button"
                  disabled={updating}
                  onClick={() => handleUpdateStatus(selectedReturn.id, 'Rejected', true)}
                  className="px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl font-semibold shadow"
                >
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

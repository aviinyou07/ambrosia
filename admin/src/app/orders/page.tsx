"use client";
import React, { useEffect, useState } from 'react';
import {
  Search,
  Eye,
  Truck,
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Mail,
} from 'lucide-react';
import {
  getAdminOrders,
  getAdminOrderDetails,
  getAdminOrderInvoice,
  resendAdminOrderEmail,
  updateOrderStatus,
  updateOrderPaymentStatus,
  resolveAssetUrl,
} from '@/lib/apis';

const statusTabs = ['All', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const PAGE_SIZE = 50;

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [resendingType, setResendingType] = useState<'confirmation' | 'status' | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [invoiceData, setInvoiceData] = useState<any | null>(null);

  const [newStatus, setNewStatus] = useState('');
  const [newPaymentStatus, setNewPaymentStatus] = useState('');
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  const fetchOrders = async (pageIndex = page) => {
    setErrorMsg(null);
    try {
      const res = await getAdminOrders({
        status: activeTab,
        search,
        limit: PAGE_SIZE,
        offset: pageIndex * PAGE_SIZE,
      });
      if (res.success && res.data) {
        setOrders(res.data);
      } else {
        setErrorMsg(res.message || 'Failed to load orders.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error loading orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(0);
    fetchOrders(0);
  }, [activeTab]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    fetchOrders(0);
  };

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const openOrderDetails = async (order: any) => {
    setModalError(null);
    setSelectedOrder(order);
    setNewStatus(order.status);
    setNewPaymentStatus(order.payment_status || 'Pending');
    setCarrier(order.tracking_carrier || '');
    setTrackingNumber(order.tracking_number || '');
    setIsDetailsOpen(true);

    const res = await getAdminOrderDetails(order.id);
    if (res.success && res.data) {
      setSelectedOrder(res.data);
      setNewStatus(res.data.status);
      setNewPaymentStatus(res.data.payment_status || 'Pending');
      setCarrier(res.data.tracking_carrier || '');
      setTrackingNumber(res.data.tracking_number || '');
    }
  };

  const handleUpdateStatus = async () => {
    if (!selectedOrder) return;
    setModalError(null);
    setStatusUpdating(true);

    try {
      const statusRes = await updateOrderStatus(
        selectedOrder.id,
        newStatus,
        carrier,
        trackingNumber
      );

      if (!statusRes.success) {
        setModalError(statusRes.message || 'Failed to update order status');
        return;
      }

      if (newPaymentStatus && newPaymentStatus !== selectedOrder.payment_status) {
        const payRes = await updateOrderPaymentStatus(selectedOrder.id, newPaymentStatus);
        if (!payRes.success) {
          setModalError(payRes.message || 'Order status updated, but payment status failed');
          return;
        }
      }

      setIsDetailsOpen(false);
      showToast(`Order #${selectedOrder.id} updated cleanly.`);
      fetchOrders(page);
    } catch (err: any) {
      setModalError(err.message || 'Error updating order');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleResendEmail = async (type: 'confirmation' | 'status') => {
    if (!selectedOrder) return;
    setModalError(null);
    setResendingType(type);
    try {
      const res = await resendAdminOrderEmail(selectedOrder.id, type);
      if (res.success) {
        showToast(
          type === 'confirmation'
            ? `Order confirmation email sent to ${selectedOrder.customer_email}.`
            : `Order status email sent to ${selectedOrder.customer_email}.`
        );
      } else {
        setModalError(res.message || 'Failed to resend email.');
      }
    } catch (err: any) {
      setModalError(err?.message || 'Error resending email.');
    } finally {
      setResendingType(null);
    }
  };

  const handleOpenInvoice = async (orderId: string) => {
    setModalError(null);
    setLoadingInvoice(true);
    try {
      const res = await getAdminOrderInvoice(orderId);
      if (res.success && res.data) {
        setInvoiceData(res.data);
      } else {
        setModalError(res.message || 'Failed to load tax invoice.');
      }
    } catch (err: any) {
      setModalError(err?.message || 'Error loading invoice.');
    } finally {
      setLoadingInvoice(false);
    }
  };

  const escapeHtml = (value: unknown) =>
    String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handlePrintInvoiceWindow = () => {
    if (!invoiceData) return;
    const w = window.open('', '_blank', 'width=840,height=920');
    if (!w) {
      setModalError('Popup blocked by browser. Please allow popups to print.');
      return;
    }
    const ord = invoiceData.order || {};
    const merch = invoiceData.merchant || {};
    const rows = Array.isArray(ord.items)
      ? ord.items
          .map(
            (it: any) =>
              `<tr><td>${escapeHtml(it.title)} (${escapeHtml(it.size || 'Std')})</td><td style="text-align:center">${Number(it.quantity) || 1}</td><td style="text-align:right">₹${Number(it.unit_price || 0).toLocaleString('en-IN')}</td><td style="text-align:right">₹${(Number(it.unit_price || 0) * (Number(it.quantity) || 1)).toLocaleString('en-IN')}</td></tr>`
          )
          .join('')
      : '';
    w.document.open();
    w.document.write(`<!doctype html><html><head><title>Invoice ${escapeHtml(invoiceData.invoice_number)}</title><style>body{font-family:Georgia,serif;color:#222;margin:32px;line-height:1.5}h1{margin:0;color:#4e342e}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border-bottom:1px solid #ddd;padding:10px 6px;font-size:13px}th{text-align:left;background:#f7f4f1}.meta{display:flex;justify-content:space-between;margin:16px 0;font-size:13px}.totals{margin-top:16px;text-align:right;font-size:14px}</style></head><body><h1>${escapeHtml(merch.name || 'AMBROSIA VASTRA')}</h1><p style="font-size:12px;color:#666;margin:4px 0 0">${escapeHtml(merch.website || '')} • ${escapeHtml(merch.support_email || '')}</p><hr/><div class="meta"><div><strong>Invoice:</strong> ${escapeHtml(invoiceData.invoice_number)}<br/><strong>Order ID:</strong> #${escapeHtml(ord.id)}<br/><strong>Date:</strong> ${escapeHtml(new Date(ord.created_at || invoiceData.issued_at).toLocaleDateString('en-IN'))}</div><div><strong>Bill To:</strong><br/>${escapeHtml(ord.customer_name)}<br/>${escapeHtml(ord.customer_email)} • ${escapeHtml(ord.customer_phone)}<br/>${escapeHtml(ord.shipping_address || '')}, ${escapeHtml(ord.city || '')} ${escapeHtml(ord.state || '')} ${escapeHtml(ord.pincode || '')}</div></div><table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Amount</th></tr></thead><tbody>${rows}</tbody></table><div class="totals"><p>Subtotal: ₹${Number(ord.subtotal || 0).toLocaleString('en-IN')}</p><p>Discount: -₹${Number(ord.discount || 0).toLocaleString('en-IN')}</p><p>Shipping: ₹${Number(ord.shipping || 0).toLocaleString('en-IN')}</p><p style="font-size:17px"><strong>Total Paid/Due: ₹${Number(ord.total || 0).toLocaleString('en-IN')}</strong> (${escapeHtml(ord.payment_method)} • ${escapeHtml(ord.payment_status)})</p></div></body></html>`);
    w.document.close();
    w.focus();
    w.print();
  };

  const handleExportCsv = () => {
    const csvEscape = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Order ID', 'Date', 'Customer Name', 'Email', 'Phone', 'Total (INR)', 'Payment Method', 'Payment Status', 'Order Status', 'Carrier', 'Tracking Number'];
    const lines = orders.map((o) =>
      [
        o.id,
        o.created_at ? new Date(o.created_at).toISOString() : '',
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        o.total,
        o.payment_method,
        o.payment_status,
        o.status,
        o.tracking_carrier || '',
        o.tracking_number || '',
      ]
        .map(csvEscape)
        .join(',')
    );
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ambrosia-orders-${activeTab.toLowerCase()}-p${page + 1}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Order Fulfillment &amp; Logistics
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Track customer orders, assign courier AWB tracking numbers, and manage payment &amp; shipment states.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={orders.length === 0}
          className="inline-flex items-center space-x-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-40 text-gray-200 text-xs font-medium rounded-xl border border-gray-700"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-xl text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => fetchOrders(page)} className="underline text-amber-300 ml-4">Retry</button>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex flex-wrap gap-1 bg-[#11141e] p-1 rounded-xl border border-gray-800/80">
          {statusTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab
                  ? 'bg-[#4e342e] text-white shadow-sm'
                  : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearchSubmit} className="w-full md:w-96 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID, name, email..."
              className="w-full pl-10 pr-4 py-2 bg-[#11141e] border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#8d6e63]"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-xl text-xs"
          >
            Search
          </button>
        </form>
      </div>

      <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-gray-800/80 text-gray-400 uppercase tracking-wider text-[10px] bg-[#0d0f17]">
                <th className="py-3.5 px-4 font-semibold">Order</th>
                <th className="py-3.5 px-4 font-semibold">Customer</th>
                <th className="py-3.5 px-4 font-semibold">Payment</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold">Tracking Carrier</th>
                <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/40">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-500">
                    Loading customer orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-500">
                    No orders found under {activeTab} status.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => {
                  let statusColor = 'bg-gray-800 text-gray-300 border-gray-700';
                  if (ord.status === 'Confirmed') statusColor = 'bg-blue-500/10 text-blue-400 border-blue-500/30';
                  if (ord.status === 'Processing') statusColor = 'bg-amber-500/10 text-amber-400 border-amber-500/30';
                  if (ord.status === 'Shipped') statusColor = 'bg-purple-500/10 text-purple-400 border-purple-500/30';
                  if (ord.status === 'Delivered') statusColor = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
                  if (ord.status === 'Cancelled') statusColor = 'bg-red-500/10 text-red-400 border-red-500/30';

                  return (
                    <tr key={ord.id} className="hover:bg-gray-800/20 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-mono font-bold text-amber-400">#{ord.id}</p>
                        <p className="text-[10px] text-gray-500 mt-0.5">
                          {new Date(ord.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-gray-200">{ord.customer_name}</p>
                        <p className="text-[10px] text-gray-500">{ord.customer_email}</p>
                        <p className="text-[10px] text-gray-500">{ord.customer_phone}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-white">₹{parseFloat(ord.total).toLocaleString('en-IN')}</p>
                        <p className="text-[10px] text-gray-400">
                          {ord.payment_method} • {ord.payment_status}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] border font-medium ${statusColor}`}>
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {ord.tracking_number ? (
                          <div className="text-[11px]">
                            <p className="text-gray-300 font-medium">{ord.tracking_carrier}</p>
                            <p className="text-amber-400 font-mono text-[10px]">{ord.tracking_number}</p>
                          </div>
                        ) : (
                          <span className="text-gray-600 italic">Not Assigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => openOrderDetails(ord)}
                          className="px-3 py-1.5 bg-gray-800/80 hover:bg-gray-800 text-gray-300 hover:text-white rounded-lg text-xs font-medium border border-gray-700/60 transition-colors inline-flex items-center space-x-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 border-t border-gray-800/80 flex items-center justify-between text-xs text-gray-400 bg-[#0d0f17]">
          <span>Page {page + 1}</span>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => {
                const next = page - 1;
                setPage(next);
                fetchOrders(next);
              }}
              className="px-2.5 py-1 bg-gray-800 rounded-lg disabled:opacity-40 flex items-center space-x-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={orders.length < PAGE_SIZE}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchOrders(next);
              }}
              className="px-2.5 py-1 bg-gray-800 rounded-lg disabled:opacity-40 flex items-center space-x-1"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {isDetailsOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-2xl my-8 shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-mono text-amber-400 uppercase tracking-wider">
                  Order Details
                </span>
                <h3 className="text-base font-serif font-bold text-white mt-0.5">
                  Order #{selectedOrder.id}
                </h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  disabled={loadingInvoice}
                  onClick={() => handleOpenInvoice(selectedOrder.id)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-lg text-xs border border-gray-700"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{loadingInvoice ? 'Loading...' : 'Tax Invoice'}</span>
                </button>
                <button
                  onClick={() => setIsDetailsOpen(false)}
                  className="p-1.5 text-gray-400 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {modalError && (
              <div className="mx-6 mt-4 p-3 bg-red-950/50 border border-red-800/60 rounded-xl text-xs text-red-200">
                {modalError}
              </div>
            )}

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#0b0d13] p-4 rounded-xl border border-gray-800">
                <div>
                  <h4 className="font-semibold text-gray-300 uppercase tracking-wider text-[10px] mb-2">
                    Customer Information
                  </h4>
                  <p className="font-medium text-white">{selectedOrder.customer_name}</p>
                  <p className="text-gray-400">{selectedOrder.customer_email}</p>
                  <p className="text-gray-400">{selectedOrder.customer_phone}</p>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-300 uppercase tracking-wider text-[10px] mb-2">
                    Delivery Destination
                  </h4>
                  {selectedOrder.shipping_address ? (
                    <div className="text-gray-400 space-y-0.5">
                      <p className="text-white">
                        {selectedOrder.shipping_address.address || selectedOrder.shipping_address.street}
                      </p>
                      <p>
                        {selectedOrder.shipping_address.city}, {selectedOrder.shipping_address.state} -{' '}
                        {selectedOrder.shipping_address.pincode}
                      </p>
                    </div>
                  ) : (
                    <p className="text-gray-500">Address details unavailable</p>
                  )}
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-gray-300 uppercase tracking-wider text-[10px] mb-3">
                  Purchased Items ({Array.isArray(selectedOrder.items) ? selectedOrder.items.length : 0})
                </h4>
                <div className="space-y-2 border border-gray-800 rounded-xl divide-y divide-gray-800/60 overflow-hidden">
                  {Array.isArray(selectedOrder.items) &&
                    selectedOrder.items.map((it: any) => {
                      const imgSrc = resolveAssetUrl(it.image);
                      return (
                        <div key={it.id} className="p-3 bg-[#0b0d13] flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-12 rounded bg-gray-800 overflow-hidden shrink-0 border border-gray-700/60">
                              {imgSrc && (
                                <img src={imgSrc} alt={it.title} className="w-full h-full object-cover" />
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-gray-200">{it.title}</p>
                              <p className="text-[10px] text-gray-400">
                                Size: <span className="text-amber-400 font-bold">{it.size}</span> • Qty:{' '}
                                {it.quantity}
                              </p>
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

              <div className="bg-[#0b0d13] p-4 rounded-xl border border-gray-800 space-y-2">
                <div className="flex justify-between text-gray-400">
                  <span>Subtotal:</span>
                  <span>₹{parseFloat(selectedOrder.subtotal || '0').toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Discount Applied {selectedOrder.coupon_code ? `(${selectedOrder.coupon_code})` : ''}:</span>
                  <span className="text-emerald-400">
                    -₹{parseFloat(selectedOrder.discount || '0').toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-gray-400">
                  <span>Shipping Fee:</span>
                  <span>₹{parseFloat(selectedOrder.shipping_fee || '0').toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-white pt-2 border-t border-gray-800">
                  <span>Total Amount:</span>
                  <span className="text-amber-400">
                    ₹{parseFloat(selectedOrder.total || '0').toLocaleString('en-IN')}
                  </span>
                </div>
                {selectedOrder.razorpay_payment_id && (
                  <div className="text-[10px] text-gray-500 font-mono pt-1">
                    Razorpay Payment ID: {selectedOrder.razorpay_payment_id}
                  </div>
                )}
              </div>

              <div className="bg-[#151926] p-4 rounded-xl border border-gray-700 space-y-4">
                <div className="flex items-center space-x-2 text-amber-400 font-semibold text-xs">
                  <Truck className="w-4 h-4" />
                  <span>Courier Dispatch &amp; Payment Status Management</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-400 mb-1">Order Status</label>
                    <select
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-700 rounded-xl text-white focus:outline-none"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Processing">Processing</option>
                      <option value="Shipped">Shipped</option>
                      <option value="Delivered">Delivered</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">Payment Status</label>
                    <select
                      value={newPaymentStatus}
                      onChange={(e) => setNewPaymentStatus(e.target.value)}
                      className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-700 rounded-xl text-white focus:outline-none"
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid</option>
                      <option value="Failed">Failed</option>
                      <option value="Refunded">Refunded</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">Carrier Partner</label>
                    <input
                      type="text"
                      value={carrier}
                      onChange={(e) => setCarrier(e.target.value)}
                      placeholder="e.g. Blue Dart / Delhivery"
                      className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-700 rounded-xl text-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1">AWB Tracking Number</label>
                    <input
                      type="text"
                      value={trackingNumber}
                      onChange={(e) => setTrackingNumber(e.target.value)}
                      placeholder="e.g. 78392184912"
                      className="w-full px-3 py-2 bg-[#0b0d13] border border-gray-700 rounded-xl text-amber-400 font-mono focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={resendingType !== null}
                      onClick={() => handleResendEmail('confirmation')}
                      className="inline-flex items-center space-x-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-200 rounded-xl text-[11px] border border-gray-700"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{resendingType === 'confirmation' ? 'Sending...' : 'Resend Confirmation'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={resendingType !== null}
                      onClick={() => handleResendEmail('status')}
                      className="inline-flex items-center space-x-1.5 px-3 py-2 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-200 rounded-xl text-[11px] border border-gray-700"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{resendingType === 'status' ? 'Sending...' : 'Resend Tracking Email'}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleUpdateStatus}
                    disabled={statusUpdating}
                    className="px-5 py-2 bg-[#4e342e] hover:bg-[#5d3f37] text-white font-semibold rounded-xl shadow-md border border-[#8d6e63]/40"
                  >
                    {statusUpdating ? 'Updating...' : 'Save Order Updates'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {invoiceData && (
        <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white text-gray-900 rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="p-4 bg-[#11141e] text-white flex items-center justify-between">
              <span className="text-xs font-mono text-amber-400">{invoiceData.invoice_number}</span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handlePrintInvoiceWindow}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-[#4e342e] hover:bg-[#5d3f37] text-white text-xs font-semibold rounded-lg"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceData(null)}
                  className="p-1 text-gray-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs">
              <div className="flex justify-between border-b pb-4">
                <div>
                  <h4 className="font-serif text-lg font-bold text-[#4e342e]">{invoiceData.merchant?.name}</h4>
                  <p className="text-gray-600">{invoiceData.merchant?.website} • {invoiceData.merchant?.support_email}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold">Invoice {invoiceData.invoice_number}</p>
                  <p className="text-gray-600">Order #{invoiceData.order?.id}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4 text-gray-700">
                <div>
                  <p className="font-semibold text-gray-900">Billed To</p>
                  <p>{invoiceData.order?.customer_name}</p>
                  <p>{invoiceData.order?.customer_email}</p>
                  <p>{invoiceData.order?.customer_phone}</p>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Ship To</p>
                  <p>{invoiceData.order?.shipping_address}</p>
                  <p>{invoiceData.order?.city}, {invoiceData.order?.state} {invoiceData.order?.pincode}</p>
                </div>
              </div>
              <table className="w-full text-left border-t border-b">
                <thead>
                  <tr className="bg-gray-100 text-gray-600">
                    <th className="py-2 px-2">Item</th>
                    <th className="py-2 px-2 text-center">Qty</th>
                    <th className="py-2 px-2 text-right">Price</th>
                    <th className="py-2 px-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {(invoiceData.order?.items || []).map((it: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2 px-2">{it.title} ({it.size})</td>
                      <td className="py-2 px-2 text-center">{it.quantity}</td>
                      <td className="py-2 px-2 text-right">₹{Number(it.unit_price || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2 px-2 text-right font-medium">₹{(Number(it.unit_price || 0) * Number(it.quantity || 1)).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-right space-y-1">
                <p className="text-gray-600">Subtotal: ₹{Number(invoiceData.order?.subtotal || 0).toLocaleString('en-IN')}</p>
                {Number(invoiceData.order?.discount || 0) > 0 && (
                  <p className="text-emerald-700">Discount: -₹{Number(invoiceData.order?.discount || 0).toLocaleString('en-IN')}</p>
                )}
                <p className="text-gray-600">Shipping: ₹{Number(invoiceData.order?.shipping || 0).toLocaleString('en-IN')}</p>
                <p className="text-sm font-bold text-gray-900">Grand Total: ₹{Number(invoiceData.order?.total || 0).toLocaleString('en-IN')}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

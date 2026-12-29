"use client";
import React, { useEffect, useState } from 'react';
import {
  Search,
  ShoppingBag,
  ShieldCheck,
  UserCheck,
  Ban,
  CheckCircle2,
  Mail,
  MessageSquare,
  X,
} from 'lucide-react';
import {
  getAdminCustomers,
  getAdminCustomerDetails,
  getAdminNewsletterSubscribers,
  getAdminContactInquiries,
  updateCustomerRole,
  updateCustomerBlockedStatus,
  updateContactInquiryStatus,
} from '@/lib/apis';
import { useAdminAuth } from '@/context/AdminAuthContext';

export default function AdminCustomersPage() {
  const { user: currentAdmin } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<'customers' | 'newsletter' | 'inquiries'>('customers');

  const [customers, setCustomers] = useState<any[]>([]);
  const [subscribers, setSubscribers] = useState<any[]>([]);
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const showToast = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const fetchTabData = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      if (activeTab === 'customers') {
        const res = await getAdminCustomers(search);
        if (res.success && res.data) setCustomers(res.data);
        else setErrorMsg(res.message || 'Failed to load customers.');
      } else if (activeTab === 'newsletter') {
        const res = await getAdminNewsletterSubscribers();
        if (res.success && res.data) setSubscribers(res.data);
        else setErrorMsg(res.message || 'Failed to load newsletter subscribers.');
      } else {
        const res = await getAdminContactInquiries();
        if (res.success && res.data) setInquiries(res.data);
        else setErrorMsg(res.message || 'Failed to load contact inquiries.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Network error.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchTabData();
  }, [activeTab]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchTabData();
  };

  const openCustomerDetails = async (cust: any) => {
    setSelectedCustomer(cust);
    setDetailLoading(true);
    setIsModalOpen(true);

    const res = await getAdminCustomerDetails(cust.id);
    setDetailLoading(false);
    if (res.success && res.data) {
      setSelectedCustomer(res.data);
    } else {
      setErrorMsg(res.message || 'Could not load customer orders.');
    }
  };

  const handleToggleRole = async (cust: any) => {
    if (currentAdmin?.id === cust.id) {
      setErrorMsg('You cannot change your own administrator role.');
      return;
    }

    const newRole = cust.role === 'admin' ? 'customer' : 'admin';
    const res = await updateCustomerRole(cust.id, newRole);
    if (res.success) {
      setCustomers((prev) => prev.map((c) => (c.id === cust.id ? { ...c, role: newRole } : c)));
      showToast(`Updated ${cust.name} role to ${newRole}.`);
    } else {
      setErrorMsg(res.message || 'Failed to update role.');
    }
  };

  const handleToggleBlock = async (cust: any) => {
    if (currentAdmin?.id === cust.id) {
      setErrorMsg('You cannot suspend your own account.');
      return;
    }
    const nextBlocked = !cust.is_blocked;
    const res = await updateCustomerBlockedStatus(cust.id, nextBlocked);
    if (res.success) {
      setCustomers((prev) => prev.map((c) => (c.id === cust.id ? { ...c, is_blocked: nextBlocked } : c)));
      showToast(nextBlocked ? `Suspended ${cust.email}.` : `Reactivated ${cust.email}.`);
    } else {
      setErrorMsg(res.message || 'Failed to update account status.');
    }
  };

  const handleInquiryStatus = async (id: string, status: 'new' | 'in_progress' | 'resolved') => {
    const res = await updateContactInquiryStatus(id, status);
    if (res.success) {
      setInquiries((prev) => prev.map((iq) => (iq.id === id ? { ...iq, status } : iq)));
      showToast('Inquiry status updated.');
    } else {
      setErrorMsg(res.message || 'Failed to update inquiry status.');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-800/80 pb-6">
        <div>
          <h2 className="text-xl md:text-2xl font-serif text-white tracking-wide">
            Customer Directory, Newsletter &amp; Inquiries
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Client LTV, order histories, access suspension, newsletter signups, and storefront concierge messages.
          </p>
        </div>

        <div className="flex bg-[#11141e] p-1 rounded-xl border border-gray-800 text-xs">
          {[
            { id: 'customers', label: 'Customers' },
            { id: 'newsletter', label: 'Newsletter' },
            { id: 'inquiries', label: 'Inquiries' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                activeTab === t.id ? 'bg-[#4e342e] text-white' : 'text-gray-400 hover:text-gray-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 bg-emerald-950/50 border border-emerald-700/60 rounded-xl text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-200 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={fetchTabData} className="underline text-amber-300 ml-4">Retry</button>
        </div>
      )}

      {activeTab === 'customers' && (
        <>
          <form onSubmit={handleSearchSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by customer name, email, or phone..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#11141e] border border-gray-800 rounded-xl text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#8d6e63]"
              />
            </div>
            <button type="submit" className="px-4 py-2.5 bg-gray-800 hover:bg-gray-700 text-gray-200 rounded-xl text-xs">
              Search
            </button>
          </form>

          <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-800/80 text-gray-400 uppercase tracking-wider text-[10px] bg-[#0d0f17]">
                    <th className="py-3.5 px-4 font-semibold">Client Name</th>
                    <th className="py-3.5 px-4 font-semibold">Contact Email</th>
                    <th className="py-3.5 px-4 font-semibold">Orders</th>
                    <th className="py-3.5 px-4 font-semibold">LTV</th>
                    <th className="py-3.5 px-4 font-semibold">Role &amp; State</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800/40">
                  {loading ? (
                    <tr><td colSpan={6} className="py-12 text-center text-gray-500">Accessing client records...</td></tr>
                  ) : customers.length === 0 ? (
                    <tr><td colSpan={6} className="py-12 text-center text-gray-500">No customers found.</td></tr>
                  ) : (
                    customers.map((c) => {
                      const isSelf = currentAdmin?.id === c.id;
                      return (
                        <tr key={c.id} className="hover:bg-gray-800/20 transition-colors">
                          <td className="py-3.5 px-4">
                            <p className="font-medium text-white">{c.name}</p>
                            <p className="text-[10px] text-gray-500">{c.phone || 'No phone'}</p>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-gray-300 font-mono text-[11px]">{c.email}</p>
                            <span className={`text-[10px] ${c.email_verified ? 'text-emerald-400' : 'text-gray-500'}`}>
                              {c.email_verified ? 'Verified' : 'Unverified'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="inline-flex items-center space-x-1 font-semibold text-amber-400">
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>{c.total_orders || 0}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-white">
                            ₹{parseFloat(c.total_spent || '0').toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1.5">
                              <span
                                className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] border font-medium ${
                                  c.role === 'admin'
                                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                    : 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                                }`}
                              >
                                {c.role === 'admin' ? <ShieldCheck className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                                <span className="capitalize">{c.role}</span>
                              </span>
                              {c.is_blocked && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/10 text-red-400 border border-red-500/30">
                                  Suspended
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end space-x-1.5">
                              <button
                                onClick={() => openCustomerDetails(c)}
                                className="px-2.5 py-1 bg-gray-800/80 hover:bg-gray-800 text-gray-300 rounded-lg text-xs"
                              >
                                Details
                              </button>
                              <button
                                disabled={isSelf}
                                onClick={() => handleToggleRole(c)}
                                className="px-2.5 py-1 bg-[#4e342e]/40 hover:bg-[#4e342e] text-amber-300 rounded-lg text-[10px] disabled:opacity-30"
                              >
                                Role
                              </button>
                              <button
                                disabled={isSelf}
                                onClick={() => handleToggleBlock(c)}
                                title={c.is_blocked ? 'Reactivate account' : 'Suspend account'}
                                className="px-2 py-1 bg-gray-800 hover:bg-red-950/50 text-red-300 rounded-lg text-[10px] disabled:opacity-30"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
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
        </>
      )}

      {activeTab === 'newsletter' && (
        <div className="bg-[#11141e] border border-gray-800/80 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-gray-800 flex items-center justify-between text-xs text-gray-300">
            <span className="flex items-center gap-2 font-semibold"><Mail className="w-4 h-4 text-amber-400" /> Subscribed Emails ({subscribers.length})</span>
          </div>
          <div className="divide-y divide-gray-800/50 text-xs">
            {loading ? (
              <div className="p-8 text-center text-gray-500">Loading subscribers...</div>
            ) : subscribers.length === 0 ? (
              <div className="p-8 text-center text-gray-500">No newsletter signups yet.</div>
            ) : (
              subscribers.map((s) => (
                <div key={s.id} className="px-5 py-3 flex items-center justify-between">
                  <span className="font-mono text-gray-200">{s.email}</span>
                  <span className="text-gray-500 text-[11px]">
                    {new Date(s.subscribed_at).toLocaleDateString('en-IN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'inquiries' && (
        <div className="space-y-3">
          {loading ? (
            <div className="bg-[#11141e] p-8 rounded-2xl text-center text-xs text-gray-500">Loading inquiries...</div>
          ) : inquiries.length === 0 ? (
            <div className="bg-[#11141e] p-8 rounded-2xl text-center text-xs text-gray-500">No storefront inquiries received yet.</div>
          ) : (
            inquiries.map((iq) => (
              <div key={iq.id} className="bg-[#11141e] border border-gray-800/80 rounded-2xl p-5 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-white">{iq.name}</span>
                    <span className="text-amber-400 font-mono ml-2">{iq.email}</span>
                    {iq.phone && <span className="text-gray-400 ml-2">• {iq.phone}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-gray-500">{new Date(iq.created_at).toLocaleString('en-IN')}</span>
                    <select
                      value={iq.status || 'new'}
                      onChange={(e) => handleInquiryStatus(iq.id, e.target.value as any)}
                      className="bg-[#0b0d13] border border-gray-700 rounded-lg px-2 py-1 text-[11px] text-gray-200"
                    >
                      <option value="new">New</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
                <p className="text-gray-300 leading-relaxed flex items-start gap-2 pt-1">
                  <MessageSquare className="w-3.5 h-3.5 text-gray-500 shrink-0 mt-0.5" />
                  <span>{iq.message}</span>
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {isModalOpen && selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#11141e] border border-gray-800 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-gray-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-serif font-bold text-white">{selectedCustomer.name}</h3>
                <p className="text-xs text-gray-400">{selectedCustomer.email} • {selectedCustomer.phone || 'No phone'}</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-1.5 text-gray-400 hover:text-white rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto text-xs">
              {detailLoading ? (
                <p className="text-gray-400 text-center py-4">Loading customer details...</p>
              ) : (
                <>
                  {Array.isArray(selectedCustomer.addresses) && selectedCustomer.addresses.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-semibold text-gray-300 uppercase tracking-wider text-[10px]">
                        Saved Shipping Addresses
                      </h4>
                      {selectedCustomer.addresses.map((addr: any) => (
                        <div key={addr.id} className="p-3 bg-[#0b0d13] border border-gray-800 rounded-xl text-gray-300">
                          <span className="font-semibold text-white">{addr.full_name}</span> • {addr.street}, {addr.city}, {addr.state} - {addr.pincode} ({addr.phone})
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-3">
                    <h4 className="font-semibold text-gray-300 uppercase tracking-wider text-[10px]">
                      Order Purchase History
                    </h4>
                    {Array.isArray(selectedCustomer.orders) && selectedCustomer.orders.length > 0 ? (
                      selectedCustomer.orders.map((ord: any) => (
                        <div key={ord.id} className="p-3 bg-[#0b0d13] border border-gray-800 rounded-xl space-y-1.5">
                          <div className="flex justify-between items-center">
                            <span className="font-mono font-bold text-amber-400">#{ord.id}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] bg-gray-800 text-gray-300 border border-gray-700">
                              {ord.status}
                            </span>
                          </div>
                          <div className="flex justify-between text-gray-400">
                            <span>{new Date(ord.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                            <span className="font-bold text-white">₹{parseFloat(ord.total).toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 py-4 text-center">No previous purchase records found.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

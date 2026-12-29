"use client";
import React, { useState, use, useEffect } from 'react';
import Link from 'next/link';
import { mapApiOrderToOrder, Order, useAuth } from '@/context/AuthContext';
import { getOrderById as getBackendOrder } from '@/lib/apis';

interface OrderTrackingProps {
  searchParams: Promise<{ id?: string }>;
}

const getTrackingSteps = (order: Order) => {
  const status = order.status;
  if (status === 'Cancelled') {
    return [
      { title: 'Order Placed', desc: 'Order received by Ambrosia', done: true },
      { title: 'Order Cancelled', desc: 'This order was cancelled and any reserved stock restored', done: true },
    ];
  }
  const rank =
    status === 'Delivered'
      ? 4
      : status === 'Shipped'
        ? 3
        : status === 'Processing'
          ? 2
          : 1;

  return [
    { title: 'Order Confirmed', desc: 'Order verified and confirmed', done: rank >= 1 },
    { title: 'Quality Check & Packing', desc: 'Hand-inspected and packed at our atelier', done: rank >= 2 },
    {
      title: 'In Transit / Shipped',
      desc: order.trackingCarrier ? `Handed over to ${order.trackingCarrier}` : 'Dispatched with courier partner',
      done: rank >= 3,
    },
    { title: 'Delivered', desc: 'Delivered to your shipping address', done: rank >= 4 },
  ];
};

export default function OrderTrackingPage({ searchParams }: OrderTrackingProps) {
  const resolvedParams = use(searchParams);
  const initialId = resolvedParams.id || '';
  const { user, getOrderById } = useAuth();

  const [orderInput, setOrderInput] = useState(initialId);
  const [emailInput, setEmailInput] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(() =>
    initialId ? getOrderById(initialId) || null : null
  );
  const [hasSearched, setHasSearched] = useState(() =>
    Boolean(initialId && getOrderById(initialId))
  );
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!initialId || trackedOrder || !user?.email) return;
    let active = true;
    void getBackendOrder(initialId.trim().toUpperCase(), user.email).then((res) => {
      if (!active) return;
      setHasSearched(true);
      if (res.success && res.data) {
        setTrackedOrder(mapApiOrderToOrder(res.data));
      } else {
        setErrorMsg(res.message || `Order #${initialId.trim().toUpperCase()} not found.`);
      }
    });
    return () => {
      active = false;
    };
  }, [initialId, trackedOrder, user]);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderInput.trim()) return;

    setHasSearched(true);
    setErrorMsg(null);
    setTrackedOrder(null);

    const cleanId = orderInput.trim().toUpperCase();
    const localMatch = getOrderById(cleanId);
    if (localMatch) {
      setTrackedOrder(localMatch);
      return;
    }

    const emailToSend = emailInput.trim() || user?.email || '';
    if (!emailToSend) {
      setErrorMsg('Please enter the email address used on the order to view tracking details.');
      return;
    }

    setIsLoading(true);
    const res = await getBackendOrder(cleanId, emailToSend);
    setIsLoading(false);

    if (res.success && res.data) {
      setTrackedOrder(mapApiOrderToOrder(res.data));
    } else {
      setErrorMsg(res.message || `No order found matching ${cleanId} and ${emailToSend}.`);
    }
  };

  const steps = trackedOrder ? getTrackingSteps(trackedOrder) : [];

  return (
    <main className="min-h-screen bg-[#faf9f8] pt-12 pb-24">
      <div className="w-full max-w-[900px] mx-auto px-4 md:px-8">
        <div className="text-center mb-10">
          <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase mb-2 block">
            Shipment Status
          </span>
          <h1 className="text-[32px] md:text-[38px] font-serif text-gray-900 mb-3 tracking-wide">
            Track Your Order
          </h1>
          <p className="text-xs text-gray-500 font-light max-w-md mx-auto">
            Enter your Order ID and order email address to check real-time dispatch and delivery status.
          </p>
        </div>

        <form onSubmit={handleTrack} className="bg-white p-6 md:p-8 shadow-xs border border-gray-100 rounded-sm mb-10">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <input
              type="text"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              placeholder="Order ID (e.g. AMB-98214)"
              aria-label="Order ID"
              required
              className="sm:col-span-5 border border-gray-200 px-4 py-3 text-xs outline-none focus:border-[#4e342e]"
            />
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder={user?.email ? user.email : 'Order Email Address'}
              aria-label="Order email address"
              required={!user}
              className="sm:col-span-4 border border-gray-200 px-4 py-3 text-xs outline-none focus:border-[#4e342e]"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="sm:col-span-3 px-6 py-3 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors cursor-pointer disabled:opacity-60"
            >
              {isLoading ? 'Checking...' : 'Track Order'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-4 rounded-sm mb-8 text-center">
            {errorMsg}
          </div>
        )}

        {hasSearched && trackedOrder && (
          <div className="bg-white p-6 md:p-10 shadow-xs border border-gray-100 rounded-sm">
            <div className="flex justify-between items-center pb-6 border-b border-gray-100 mb-8">
              <div>
                <span className="text-[10px] text-gray-400 uppercase tracking-widest block">Tracking ID</span>
                <span className="font-mono text-base font-bold text-[#4e342e]">{trackedOrder.id}</span>
                <span className="text-[11px] text-gray-400 block mt-0.5">Placed on {trackedOrder.date}</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-gray-400 uppercase tracking-widest block">Status</span>
                <span className={`text-xs font-semibold px-3 py-1 rounded-full border inline-block mt-1 ${
                  trackedOrder.status === 'Cancelled'
                    ? 'text-red-700 bg-red-50 border-red-200'
                    : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                }`}>
                  {trackedOrder.status}
                </span>
              </div>
            </div>

            <div className="space-y-8 relative pl-6 border-l-2 border-gray-100 ml-4 my-8">
              {steps.map((st, i) => (
                <div key={i} className="relative">
                  <div className={`absolute -left-[31px] top-0.5 w-4 h-4 rounded-full border-2 ${
                    st.done ? 'bg-[#4e342e] border-[#4e342e]' : 'bg-white border-gray-300'
                  }`} />
                  <h4 className={`text-xs font-semibold uppercase tracking-wider ${
                    st.done ? 'text-gray-900' : 'text-gray-400'
                  }`}>
                    {st.title}
                  </h4>
                  <p className="text-[11px] text-gray-500 mt-0.5 font-light">{st.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 pt-6 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-gray-500">
              <span>
                {trackedOrder.trackingCarrier && trackedOrder.trackingNumber ? (
                  <>Carrier: <strong>{trackedOrder.trackingCarrier}</strong> (AWB: {trackedOrder.trackingNumber})</>
                ) : (
                  <>Total: <strong>₹{trackedOrder.total.toLocaleString('en-IN')}</strong> • Dispatch details will appear once shipped</>
                )}
              </span>
              <Link href="/contact" className="text-[#4e342e] underline font-medium">
                Need Help with this Order?
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

"use client";
import React, { useState } from 'react';
import { submitContactInquiry } from '@/lib/apis';

interface ContactClientProps {
  atelierTitle: string;
  atelierLines: string[];
  hoursLines: string[];
  supportEmail: string;
  website: string;
}

export default function ContactClient({
  atelierTitle,
  atelierLines,
  hoursLines,
  supportEmail,
  website,
}: ContactClientProps) {
  const [formData, setFormData] = useState({ name: '', email: '', phone: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) return;
    setErrorMsg(null);
    setSubmitting(true);

    const res = await submitContactInquiry({
      name: formData.name.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim() || undefined,
      message: formData.message.trim(),
    });
    setSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || 'Unable to send your message right now. Please try again.');
      return;
    }

    setSubmitted(true);
    setFormData({ name: '', email: '', phone: '', message: '' });
  };

  return (
    <main className="min-h-screen bg-white pt-16 pb-24">
      <div className="w-full max-w-[1200px] mx-auto px-4 md:px-8">
        <div className="text-center mb-16">
          <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase mb-2 block">
            Customer Concierge
          </span>
          <h1 className="text-[32px] md:text-[40px] font-serif text-gray-900 mb-4 tracking-wide uppercase">
            Contact Us
          </h1>
          <p className="text-gray-500 text-sm font-light max-w-md mx-auto leading-relaxed">
            Have a question regarding styling, tailoring, or an existing order? Our concierge is here to assist.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 bg-[#faf9f8] p-8 md:p-10 border border-gray-100 space-y-8 text-xs text-gray-600">
            <div>
              <h3 className="font-serif text-base text-gray-900 uppercase tracking-wider mb-2">Our Atelier</h3>
              <p className="leading-relaxed">
                {atelierTitle}
                {atelierLines.map((line, i) => (
                  <React.Fragment key={i}>
                    <br />
                    {line}
                  </React.Fragment>
                ))}
              </p>
            </div>

            <div>
              <h3 className="font-serif text-base text-gray-900 uppercase tracking-wider mb-2">Concierge Hours</h3>
              <p className="leading-relaxed">
                {hoursLines.map((line, i) => (
                  <React.Fragment key={i}>
                    {i > 0 && <br />}
                    {line}
                  </React.Fragment>
                ))}
              </p>
            </div>

            <div>
              <h3 className="font-serif text-base text-gray-900 uppercase tracking-wider mb-2">Direct Reach</h3>
              <p className="leading-relaxed">
                Email:{' '}
                <a href={`mailto:${supportEmail}`} className="font-semibold text-gray-900 underline">
                  {supportEmail}
                </a>
                <br />
                Website: <strong className="text-gray-900">{website}</strong>
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            {submitted ? (
              <div className="bg-[#faf9f8] p-10 text-center border border-gray-200">
                <div className="w-12 h-12 bg-[#faf3f0] text-[#4e342e] rounded-full flex items-center justify-center text-lg mx-auto mb-3">
                  ✓
                </div>
                <h3 className="font-serif text-xl text-gray-900 mb-2">Inquiry Received</h3>
                <p className="text-xs text-gray-500 mb-6">
                  Our concierge team has received your message and will reply shortly. For urgent queries, email{' '}
                  <a href={`mailto:${supportEmail}`} className="text-[#4e342e] underline font-medium">
                    {supportEmail}
                  </a>
                  .
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="px-6 py-2.5 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                {errorMsg && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contact-name" className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                      Your Name *
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-email" className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                      Email Address *
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-phone" className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                    Phone (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-gray-600 mb-1.5 uppercase tracking-wider text-[10px] font-medium">
                    Message / Inquiry *
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    placeholder="Order ID (if applicable), garment inquiry, or custom query..."
                    className="w-full border border-gray-200 p-3 outline-none focus:border-[#4e342e]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 bg-[#4e342e] text-white font-semibold uppercase tracking-[0.2em] text-[12px] hover:bg-[#3e2a25] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

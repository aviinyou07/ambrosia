"use client";
import React, { useState } from 'react';
import type { FaqItem } from '@/lib/apis';

interface FAQProps {
  faqs?: FaqItem[];
  showEmptyState?: boolean;
}

export default function FAQ({ faqs = [], showEmptyState = false }: FAQProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (faqs.length === 0 && !showEmptyState) {
    return null;
  }

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className="py-24 bg-[#faf9f8]">
      <div className="w-full max-w-3xl mx-auto px-4 md:px-8">
        <div className="text-center mb-16">
          <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase mb-4 block">
            Support
          </span>
          <h2 className="text-[32px] md:text-[40px] font-serif text-gray-900 tracking-wide">
            Frequently Asked Questions
          </h2>
        </div>

        {faqs.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-md p-10 text-center text-sm text-gray-500 font-light">
            No FAQs published yet.
          </div>
        ) : (
          <div className="space-y-4">
            {faqs.map((faq, index) => (
              <div
                key={faq.id}
                className={`border border-gray-200 bg-white rounded-md transition-all duration-300 ${
                  openIndex === index ? 'shadow-md border-transparent' : 'hover:border-gray-300'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={openIndex === index}
                  className="w-full flex justify-between items-center cursor-pointer p-6 text-left"
                  onClick={() => toggleFAQ(index)}
                >
                  <span className={`text-[15px] tracking-wide transition-colors ${
                    openIndex === index ? 'text-[#4e342e] font-medium' : 'text-gray-700 font-light'
                  }`}>
                    {faq.question}
                  </span>
                  <span className={`text-xl transition-transform duration-300 ${
                    openIndex === index ? 'text-[#4e342e] rotate-45' : 'text-gray-400'
                  }`}>
                    +
                  </span>
                </button>
                <div
                  className={`overflow-hidden transition-all duration-300 ease-in-out px-6 ${
                    openIndex === index ? 'max-h-[600px] pb-6 opacity-100' : 'max-h-0 opacity-0'
                  }`}
                >
                  <p className="text-gray-600 text-sm font-light leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

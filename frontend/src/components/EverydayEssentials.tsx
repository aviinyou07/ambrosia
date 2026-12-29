import React from 'react';
import Link from 'next/link';
import type { SiteSection } from '@/lib/apis';

export default function EverydayEssentials({ section }: { section?: SiteSection }) {
  if (!section?.is_active || !section.data?.title) return null;

  const eyebrow = typeof section.data.eyebrow === 'string' ? section.data.eyebrow : '';
  const title = typeof section.data.title === 'string' ? section.data.title : '';
  const subtitle = typeof section.data.subtitle === 'string' ? section.data.subtitle : '';
  const cta_label = typeof section.data.cta_label === 'string' ? section.data.cta_label : '';
  const cta_link = typeof section.data.cta_link === 'string' ? section.data.cta_link : '/collections/new-arrivals';

  return (
    <section className="w-full bg-[#dfdedc] py-24 md:py-32 flex flex-col items-center justify-center text-center px-4">
      <div className="max-w-3xl mx-auto flex flex-col items-center">
        {eyebrow && (
          <span className="text-[11px] font-semibold text-[#4e342e] tracking-[0.2em] uppercase mb-6">
            {eyebrow}
          </span>
        )}
        <h2 className="text-4xl md:text-6xl font-serif text-gray-900 mb-6 tracking-wide">
          {title}
        </h2>
        {subtitle && (
          <p className="text-gray-700 text-[15px] mb-10 tracking-wide font-light">
            {subtitle}
          </p>
        )}
        {cta_label && (
          <Link
            href={cta_link}
            className="bg-[#1a1a1a] text-white px-10 py-3 text-[11px] font-semibold tracking-[0.2em] hover:bg-black transition-colors uppercase"
          >
            {cta_label}
          </Link>
        )}
      </div>
    </section>
  );
}

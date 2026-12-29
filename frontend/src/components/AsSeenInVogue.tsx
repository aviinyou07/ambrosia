import React from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import type { SiteSection } from '@/lib/apis';

export default function AsSeenInVogue({ section }: { section?: SiteSection }) {
  if (!section?.is_active) return null;

  const d = section.data || {};
  const heading = typeof d.heading === 'string' ? d.heading.trim() : '';
  const mainImage = typeof d.main_image_url === 'string' ? d.main_image_url.trim() : '';
  const detailImage = typeof d.detail_image_url === 'string' ? d.detail_image_url.trim() : '';

  if (!heading || !mainImage) return null;

  const marqueeText = typeof d.marquee === 'string' ? d.marquee.trim() : '';
  const halfTrack = marqueeText ? `${marqueeText} ${marqueeText} ${marqueeText} ` : '';
  const repeatedMarquee = halfTrack ? `${halfTrack}${halfTrack}` : '';

  return (
    <section className="py-24 bg-white overflow-hidden border-b border-gray-100">
      {repeatedMarquee && (
        <div className="w-full relative whitespace-nowrap mb-24 opacity-90 overflow-hidden flex items-center">
          <h3 className="text-[32px] md:text-[44px] font-serif text-gray-800 tracking-wide leading-none animate-[marquee_25s_linear_infinite]">
            {repeatedMarquee}
          </h3>
        </div>
      )}

      <div className="container mx-auto px-4 md:px-8 max-w-[1400px]">
        <div className="flex flex-col md:flex-row items-center gap-16 md:gap-32">
          <div className="w-full md:w-1/2 flex justify-center md:justify-end relative">
            <div className="relative w-full max-w-[450px] aspect-[4/5] shadow-2xl bg-white p-4">
              <div className="relative w-full h-full border border-gray-100 overflow-hidden">
                <CatalogImage
                  src={mainImage}
                  alt={heading}
                  fill
                  className="object-cover"
                />
              </div>
              {typeof d.publication === 'string' && d.publication && (
                <div className="absolute top-0 left-0 w-full h-12 bg-white flex justify-center items-center border-b border-gray-100">
                  <span className="font-serif text-lg tracking-[0.2em] font-bold">{d.publication}</span>
                </div>
              )}
            </div>

            {detailImage && (
              <div className="absolute -left-4 md:-left-12 bottom-12 w-[200px] aspect-[3/4] shadow-xl bg-white p-2 hidden sm:block">
                <div className="relative w-full h-full overflow-hidden">
                  <CatalogImage src={detailImage} alt="Editorial detail" fill className="object-cover" />
                </div>
              </div>
            )}
          </div>

          <div className="w-full md:w-1/2 flex flex-col justify-center items-center md:items-start text-center md:text-left">
            <h2 className="text-[32px] md:text-[42px] font-serif text-gray-900 mb-6 tracking-wide leading-tight">
              {heading}
            </h2>
            {typeof d.description === 'string' && d.description && (
              <p className="text-gray-500 text-[15px] leading-relaxed max-w-md mb-10 font-light tracking-wide">
                {d.description}
              </p>
            )}
            {typeof d.cta_label === 'string' && d.cta_label && (
              <Link
                href={typeof d.cta_link === 'string' && d.cta_link ? d.cta_link : '/about'}
                className="bg-[#1a1a1a] text-white px-8 py-3.5 text-[11px] font-semibold tracking-[0.2em] hover:bg-black transition-colors uppercase flex items-center gap-3"
              >
                <span>-</span> {d.cta_label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

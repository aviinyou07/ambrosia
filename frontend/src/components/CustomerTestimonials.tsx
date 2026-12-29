import React from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import type { SiteSection } from '@/lib/apis';

export default function CustomerTestimonials({ section }: { section?: SiteSection }) {
  if (!section?.is_active) return null;

  const d = section.data || {};
  const backImg = typeof d.back_image_url === 'string' ? d.back_image_url.trim() : '';
  const frontImg = typeof d.front_image_url === 'string' ? d.front_image_url.trim() : '';
  const title = typeof d.title === 'string' ? d.title.trim() : '';

  if (!title || (!backImg && !frontImg)) return null;

  return (
    <section className="py-24 bg-white">
      <div className="container mx-auto px-4 md:px-8 max-w-[1400px]">
        <div className="mb-16 md:mb-24 text-left md:ml-12">
          {typeof d.heading === 'string' && d.heading && (
            <h2 className="text-[32px] md:text-[40px] font-serif text-gray-900 mb-2 tracking-wide">
              {d.heading}
            </h2>
          )}
          {typeof d.subheading === 'string' && d.subheading && (
            <p className="text-gray-500 text-sm tracking-wide font-light">
              {d.subheading}
            </p>
          )}
        </div>

        <div className="flex flex-col md:flex-row items-center justify-between gap-12 md:gap-8">
          <div className="w-full md:w-[55%] relative h-[450px] md:h-[600px] flex justify-center items-center">
            {backImg && (
              <div className="absolute left-[5%] md:left-[10%] top-0 w-[55%] h-[80%] z-10 shadow-sm overflow-hidden">
                <CatalogImage
                  src={backImg}
                  alt={title}
                  fill
                  className="object-cover"
                />
              </div>
            )}

            {frontImg && (
              <div className="absolute right-[5%] md:right-[15%] bottom-0 w-[50%] h-[75%] z-20 shadow-xl bg-white p-2">
                <div className="relative w-full h-full overflow-hidden">
                  <CatalogImage
                    src={frontImg}
                    alt={typeof d.eyebrow === 'string' && d.eyebrow ? d.eyebrow : title}
                    fill
                    className="object-cover"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="w-full md:w-[40%] flex flex-col justify-center items-start text-left mt-10 md:mt-0 px-4 md:px-0 md:pr-12">
            {typeof d.eyebrow === 'string' && d.eyebrow && (
              <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase mb-4">
                {d.eyebrow}
              </span>
            )}
            <h3 className="text-[32px] md:text-[38px] font-serif text-gray-900 mb-6 leading-tight tracking-wide whitespace-pre-line">
              {title}
            </h3>
            {typeof d.description === 'string' && d.description && (
              <p className="text-gray-500 text-[15px] leading-relaxed mb-10 font-light tracking-wide">
                {d.description}
              </p>
            )}
            {typeof d.cta_label === 'string' && d.cta_label && (
              <Link
                href={typeof d.cta_link === 'string' && d.cta_link ? d.cta_link : '/collections/all'}
                className="bg-[#1a1a1a] text-white px-10 py-3.5 text-[11px] font-semibold tracking-[0.2em] hover:bg-black transition-colors uppercase"
              >
                {d.cta_label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

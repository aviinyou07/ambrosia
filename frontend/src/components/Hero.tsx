import React from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import type { SiteSection } from '@/lib/apis';

export default function Hero({ section }: { section?: SiteSection }) {
  if (!section?.is_active) return null;

  const data = section.data || {};
  const headline = typeof data.headline === 'string' ? data.headline.trim() : '';
  const subtitle = typeof data.subtitle === 'string' ? data.subtitle.trim() : '';
  const imageUrl = typeof data.image_url === 'string' ? data.image_url.trim() : '';
  const ctaLabel = typeof data.cta_label === 'string' ? data.cta_label.trim() : '';
  const ctaLink = typeof data.cta_link === 'string' && data.cta_link.trim() ? data.cta_link.trim() : '/collections/all';

  if (!headline && !imageUrl) return null;

  return (
    <section className="relative isolate w-full h-[80vh] flex items-end overflow-hidden bg-gradient-to-br from-[#2d1e1a] via-[#4e342e] to-[#6d4c41]">
      {imageUrl && (
        <div className="absolute inset-0 z-0">
          <CatalogImage
            src={imageUrl}
            alt={headline || 'Hero banner'}
            fill
            className="object-cover object-center"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
        </div>
      )}

      <div className="relative z-10 container mx-auto px-4 md:px-8 pb-12 w-full">
        {headline && (
          <h1 className="text-white text-5xl md:text-7xl font-serif font-light tracking-wide max-w-3xl leading-tight">
            {headline}
          </h1>
        )}
        {subtitle && (
          <p className="text-white/85 text-sm md:text-base font-light mt-4 max-w-xl tracking-wide">
            {subtitle}
          </p>
        )}
        {ctaLabel && (
          <Link
            href={ctaLink}
            className="mt-6 inline-block bg-white text-[#4e342e] px-8 py-3 text-[11px] font-semibold tracking-[0.2em] uppercase hover:bg-white/90 transition-colors"
          >
            {ctaLabel}
          </Link>
        )}
      </div>
    </section>
  );
}

import React from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import type { SiteSection } from '@/lib/apis';

interface FeaturedBanner {
  eyebrow?: string;
  title: string;
  cta_label?: string;
  link?: string;
  image_url?: string;
}

export default function FeaturedCategories({ section }: { section?: SiteSection }) {
  if (!section?.is_active) return null;

  const banners: FeaturedBanner[] = Array.isArray(section.data?.banners)
    ? section.data.banners.filter(
        (b: FeaturedBanner) => typeof b.image_url === 'string' && b.image_url.trim() !== ''
      )
    : [];

  if (banners.length === 0) return null;

  return (
    <section className="py-12 bg-white">
      <div className="w-full max-w-[1800px] mx-auto px-4 md:px-6">
        <div className="flex flex-col md:flex-row gap-4 md:gap-6">
          {banners.map((banner, idx) => (
            <div key={idx} className="w-full md:w-1/2 relative aspect-[4/3] md:aspect-[16/10] overflow-hidden group bg-[#3a2a25]">
              <CatalogImage
                src={banner.image_url}
                alt={banner.title || banner.eyebrow || 'Featured collection'}
                fill
                className="object-cover transition-transform duration-1000 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors duration-500" />

              <div className="absolute inset-0 flex flex-col justify-end p-8 md:p-12 text-white">
                {banner.eyebrow && (
                  <span className="text-[10px] md:text-[11px] font-semibold tracking-[0.2em] uppercase mb-3 opacity-90">
                    {banner.eyebrow}
                  </span>
                )}
                <h3 className="text-[24px] md:text-[28px] font-serif leading-tight mb-6 max-w-md">
                  {banner.title}
                </h3>
                <div>
                  <Link
                    href={banner.link || '/collections/all'}
                    className="bg-[#1a1a1a] text-white px-8 py-3 text-[11px] font-semibold tracking-[0.2em] hover:bg-white hover:text-black transition-colors uppercase inline-block"
                  >
                    {banner.cta_label || 'SHOP'}
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

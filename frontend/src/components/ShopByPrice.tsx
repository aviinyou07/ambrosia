import React from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import type { SiteSection } from '@/lib/apis';

interface PriceTier {
  price: string;
  maxPrice?: number;
  backImage?: string;
  frontImage?: string;
}

export default function ShopByPrice({ section }: { section?: SiteSection }) {
  if (!section?.is_active) return null;

  const tiers: PriceTier[] = Array.isArray(section.data?.tiers)
    ? section.data.tiers.filter(
        (t: PriceTier) =>
          (typeof t.backImage === 'string' && t.backImage.trim() !== '') ||
          (typeof t.frontImage === 'string' && t.frontImage.trim() !== '')
      )
    : [];

  if (tiers.length === 0) return null;

  const heading = typeof section.data?.heading === 'string' ? section.data.heading : 'Shop By Price';

  return (
    <section className="py-16 md:py-24 bg-white">
      <div className="w-full max-w-[1600px] mx-auto px-4 md:px-10 lg:px-16">
        <h2 className="text-[32px] md:text-[36px] font-serif text-center mb-16 text-gray-800 tracking-wide">
          {heading}
        </h2>

        <div className="flex flex-wrap justify-center gap-10 md:gap-20">
          {tiers.map((item, idx) => {
            const numericMax = item.maxPrice ?? parseInt(String(item.price).replace(/[^0-9]/g, ''), 10);
            return (
              <Link
                href={`/collections/all?maxPrice=${encodeURIComponent(String(numericMax || ''))}`}
                key={idx}
                className="group relative block w-[260px] h-[300px] cursor-pointer"
              >
                <div className="absolute top-0 right-0 w-[130px] h-[130px] bg-[#f8e1e7] z-0 transition-transform duration-500 group-hover:scale-105" />

                <div className="absolute top-[40px] left-0 w-[150px] aspect-square z-10 overflow-hidden shadow-sm">
                  <CatalogImage
                    src={item.backImage}
                    alt={`Styles under ${item.price}`}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                </div>

                <div className="absolute top-[20px] right-[10px] w-[140px] h-[200px] z-20 overflow-hidden shadow-md">
                  <CatalogImage
                    src={item.frontImage}
                    alt={`Styles under ${item.price}`}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                </div>

                <div className="absolute bottom-[20px] left-0 z-30 text-left">
                  <div className="text-[10px] md:text-[11px] text-gray-500 uppercase tracking-widest leading-none mb-1.5">
                    Styles under
                  </div>
                  <div className="text-[26px] md:text-[28px] text-gray-900 leading-none">
                    {item.price}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

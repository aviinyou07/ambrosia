"use client";
import React, { useMemo, useRef } from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import type { Category, Product } from '@/lib/apis';

interface CategoryCarouselProps {
  category?: string;
  categorySlug?: string;
  categoryObj?: Category | null;
  products?: Product[];
}

export default function CategoryCarousel({
  category,
  categorySlug,
  categoryObj,
  products = [],
}: CategoryCarouselProps) {
  const carouselRef = useRef<HTMLDivElement>(null);

  const cards = useMemo(() => {
    const productImages = products.map((p) => p.images[0]).filter(Boolean);
    const subItems: string[] = [];

    if (categoryObj?.subcategories) {
      for (const group of categoryObj.subcategories) {
        for (const item of group.items || []) {
          if (!subItems.includes(item)) subItems.push(item);
        }
      }
    }

    if (subItems.length > 0) {
      return subItems.slice(0, 8).map((label, idx) => ({
        title: label,
        filter: label,
        image: productImages[idx % Math.max(1, productImages.length)] || categoryObj?.image || '',
      }));
    }

    const styles = new Set<string>();
    for (const p of products) {
      if (p.style) styles.add(p.style);
      if (p.fabric) styles.add(p.fabric);
    }

    return Array.from(styles).slice(0, 6).map((label, idx) => ({
      title: label,
      filter: label,
      image: productImages[idx % Math.max(1, productImages.length)] || categoryObj?.image || '',
    }));
  }, [categoryObj, products]);

  if (cards.length === 0) {
    return null;
  }

  const targetCategorySlug = categorySlug || (category || 'all').toLowerCase().replace(/\s+/g, '-');

  return (
    <section className="pt-8 pb-16 bg-white overflow-hidden">
      <div className="w-full max-w-[1800px] mx-auto px-4 md:px-6 text-center">
        <div className="flex items-center justify-center gap-4 mb-10">
          <button
            type="button"
            onClick={() => carouselRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}
            className="text-gray-400 hover:text-black p-2 transition-colors cursor-pointer"
            aria-label="Previous styles"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <h2 className="text-[28px] md:text-[32px] font-serif text-gray-800 tracking-wide">
            {category || 'Collection'} styles
          </h2>
          <button
            type="button"
            onClick={() => carouselRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
            className="text-gray-400 hover:text-black p-2 transition-colors cursor-pointer"
            aria-label="Next styles"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>

        <div ref={carouselRef} className="flex gap-6 overflow-x-auto hide-scrollbar snap-x pb-4">
          {cards.map((cat, index) => (
            <Link
              href={`/collections/${targetCategorySlug}?filter=${encodeURIComponent(cat.filter)}`}
              key={index}
              className="relative flex-none w-[280px] md:w-[320px] aspect-square group snap-start block"
            >
              <div
                className="w-full h-full relative overflow-hidden bg-[#f5f2ee]"
                style={{ borderTopLeftRadius: '120px', borderBottomRightRadius: '120px' }}
              >
                <CatalogImage
                  src={cat.image}
                  alt={cat.title}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/35 group-hover:bg-black/45 transition-colors duration-300" />
                <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                  <h3 className="text-white text-[18px] md:text-[20px] font-serif tracking-wide leading-snug">
                    {cat.title}
                  </h3>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

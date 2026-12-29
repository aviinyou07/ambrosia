import React from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import type { SiteSection } from '@/lib/apis';

interface InfluencerCard {
  eyebrow?: string;
  title: string;
  link?: string;
  image_url?: string;
}

export default function InfluencerPicks({ section }: { section?: SiteSection }) {
  if (!section?.is_active) return null;

  const cards: InfluencerCard[] = Array.isArray(section.data?.cards)
    ? section.data.cards.filter(
        (c: InfluencerCard) => typeof c.image_url === 'string' && c.image_url.trim() !== ''
      )
    : [];

  if (cards.length === 0) return null;

  return (
    <section className="py-12 bg-white mb-24">
      <div className="w-full max-w-[1800px] mx-auto px-4 md:px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {cards.map((item, idx) => (
            <Link href={item.link || '/collections/all'} key={idx} className="group relative block aspect-[3/4] md:aspect-[4/5] overflow-hidden bg-[#3a2a25]">
              <CatalogImage
                src={item.image_url}
                alt={item.title || 'Featured edit'}
                fill
                className="object-cover transition-transform duration-1000 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

              <div className="absolute bottom-6 left-6 right-6">
                {item.eyebrow && (
                  <p className="text-[#a8e6cf] text-[10px] font-bold tracking-[0.2em] uppercase mb-1">
                    {item.eyebrow}
                  </p>
                )}
                <h3 className="text-white text-[20px] md:text-[24px] font-serif">
                  {item.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

import Link from 'next/link';
import React from 'react';
import CatalogImage from './CatalogImage';
import type { Category } from '@/lib/apis';

export default function CollectionList({ categories = [] }: { categories?: Category[] }) {
  const readyCategories = categories.filter((c) => c.image && c.image.trim() !== '');
  if (!readyCategories.length) return null;

  return (
    <section className="pt-16 md:pt-24 pb-20 bg-white">
      <div className="w-full max-w-[1700px] mx-auto px-4 md:px-6 lg:px-8">
        <h2 className="text-[32px] md:text-[36px] font-serif text-center mb-12 text-gray-800 tracking-wide">
          Collection list
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-6 md:gap-x-12 gap-y-16">
          {readyCategories.slice(0, 8).map((collection) => (
            <Link href={`/collections/${collection.slug}`} key={collection.id} className="group block text-center">
              <div
                className="w-full aspect-[4/5] relative overflow-hidden mb-6 mx-auto bg-[#f5f2ee]"
                style={{ borderTopLeftRadius: '140px', borderBottomRightRadius: '140px' }}
              >
                <CatalogImage
                  src={collection.image}
                  alt={collection.name}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
              </div>
              <h3 className="text-[12px] md:text-[14px] text-gray-600 tracking-wide px-2 leading-relaxed uppercase">
                {collection.name}
              </h3>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

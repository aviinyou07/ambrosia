import React from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import { fetchNormalizedProducts } from '@/lib/apis';

interface RelatedProductsProps {
  categorySlug?: string;
  currentProductId?: string;
}

export default async function RelatedProducts({ categorySlug, currentProductId }: RelatedProductsProps) {
  const categoryList = categorySlug
    ? await fetchNormalizedProducts({ category: categorySlug, limit: 6 })
    : [];
  const filteredCategory = categoryList.filter((p) => p.id !== currentProductId);

  let displayProducts = filteredCategory.slice(0, 4);
  if (displayProducts.length < 4) {
    const fallbackAll = await fetchNormalizedProducts({ limit: 8 });
    const existingIds = new Set([currentProductId, ...displayProducts.map((p) => p.id)]);
    for (const p of fallbackAll) {
      if (!existingIds.has(p.id) && displayProducts.length < 4) {
        displayProducts.push(p);
        existingIds.add(p.id);
      }
    }
  }
  displayProducts = displayProducts.slice(0, 4);

  if (displayProducts.length === 0) return null;

  return (
    <section className="py-16 md:py-24 bg-[#faf9f8] border-t border-gray-100">
      <div className="w-full max-w-[1700px] mx-auto px-4 md:px-6 lg:px-8">
        <h2 className="text-[24px] md:text-[28px] font-serif text-center mb-12 text-gray-800 tracking-wide uppercase">
          You May Also Like
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-12">
          {displayProducts.map((product) => (
            <Link href={`/products/${product.slug}`} key={product.id} className="group block">
              <div className="relative w-full aspect-[3/4] mb-4 bg-gray-50 overflow-hidden">
                <CatalogImage
                  src={product.images[0]}
                  alt={product.title}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />
                {product.discountPercentage > 0 && (
                  <div className="absolute top-4 right-4 bg-[#b52a5c] text-white text-[10px] md:text-[11px] font-semibold px-3 py-1 tracking-wider uppercase">
                    {product.discountPercentage}% off
                  </div>
                )}
              </div>

              <div className="text-center px-2">
                <h3 className="text-[13px] md:text-[14px] text-gray-700 tracking-wide mb-2 line-clamp-1">
                  {product.title}
                </h3>
                <div className="flex justify-center items-center gap-3">
                  <span className="text-[#4e342e] font-semibold text-[14px]">
                    ₹{product.price.toLocaleString('en-IN')}
                  </span>
                  {product.originalPrice > product.price && (
                    <span className="text-gray-400 line-through text-[12px]">
                      ₹{product.originalPrice.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

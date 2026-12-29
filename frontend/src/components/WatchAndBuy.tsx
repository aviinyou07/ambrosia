"use client";
import React, { useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import CatalogImage from './CatalogImage';
import type { Product } from '@/lib/apis';

export default function WatchAndBuy({ products = [] }: { products?: Product[] }) {
  const { addToCart } = useCart();
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  if (products.length === 0) {
    return null;
  }

  return (
    <section className="py-16 bg-white">
      <div className="container mx-auto px-4 md:px-8">
        <h2 className="text-3xl md:text-4xl font-serif text-center mb-10 text-gray-800">
          Curated Highlights
        </h2>

        <div className="flex gap-4 overflow-x-auto hide-scrollbar snap-x pb-4">
          {products.map((item) => {
            const availableVariants = item.variants?.filter((v) => v.stock > 0) || [];
            const defaultSize = availableVariants[0]?.size || item.sizes[0] || '';
            const chosenSize = selectedSizes[item.id] || defaultSize;
            const chosenStock = item.variants?.find((v) => v.size === chosenSize)?.stock;
            const isAvailable = Boolean(chosenSize) && (chosenStock === undefined || chosenStock > 0);

            return (
              <Link
                href={`/products/${item.slug}`}
                key={item.id}
                className="min-w-[260px] md:min-w-[280px] h-[450px] relative rounded-xl overflow-hidden shrink-0 snap-center group cursor-pointer block bg-[#f5f2ee]"
              >
                <CatalogImage
                  src={item.images[0]}
                  alt={item.title}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent group-hover:from-black/70 transition-colors" />

                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 w-[92%] pill-label py-2.5 px-3.5 flex flex-col gap-2 z-10">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col overflow-hidden text-left">
                      <span className="text-[11px] font-medium text-gray-800 truncate">{item.title}</span>
                      <span className="text-[12px] font-bold text-[#4e342e]">
                        ₹{item.price.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={!isAvailable}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!isAvailable) return;
                        addToCart({
                          id: item.id,
                          title: item.title,
                          slug: item.slug,
                          price: item.price,
                          originalPrice: item.originalPrice,
                          image: item.images[0] || '',
                          size: chosenSize,
                          maxStock: chosenStock,
                        });
                      }}
                      className="px-2.5 py-1 bg-[#4e342e] text-white text-[10px] font-semibold uppercase tracking-wider rounded-sm shrink-0 hover:bg-[#3e2a25] transition-colors cursor-pointer disabled:opacity-50"
                      title={isAvailable ? `Add size ${chosenSize}` : 'Out of stock'}
                    >
                      {isAvailable ? `+ Add` : 'Sold Out'}
                    </button>
                  </div>

                  {availableVariants.length > 0 && (
                    <div
                      className="flex flex-wrap gap-1"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                    >
                      {availableVariants.slice(0, 5).map((v) => (
                        <button
                          key={v.size}
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setSelectedSizes((prev) => ({ ...prev, [item.id]: v.size }));
                          }}
                          className={`px-1.5 py-0.5 text-[9px] font-semibold border rounded-xs cursor-pointer ${
                            chosenSize === v.size
                              ? 'bg-[#4e342e] text-white border-[#4e342e]'
                              : 'bg-white text-gray-700 border-gray-300 hover:border-[#4e342e]'
                          }`}
                        >
                          {v.size}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

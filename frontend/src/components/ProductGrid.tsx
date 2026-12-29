"use client";
import Link from 'next/link';
import React from 'react';
import CatalogImage from './CatalogImage';
import { useAuth } from '@/context/AuthContext';
import type { Product } from '@/lib/apis';

export default function ProductGrid({ products = [] }: { products?: Product[] }) {
  const { isWishlisted, toggleWishlist } = useAuth();

  return (
    <section className="py-16 md:py-24 bg-white">
      <div className="w-full max-w-[1800px] mx-auto px-4 md:px-6">
        <div className="text-center mb-10">
          <h2 className="text-2xl md:text-3xl font-serif text-gray-800 uppercase tracking-widest mb-2">
            Featured Collection
          </h2>
          <Link href="/collections/all" className="text-sm font-medium text-gray-500 uppercase tracking-wider hover:text-black transition-colors">
            View All
          </Link>
        </div>

        {products.length === 0 ? (
          <div className="bg-[#faf9f8] py-14 px-6 text-center max-w-xl mx-auto rounded-sm">
            <h3 className="font-serif text-xl text-gray-800 mb-2">New Arrivals Coming Soon</h3>
            <p className="text-xs text-gray-500 font-light">
              Our curated seasonal ensembles are being prepared in the studio.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {products.map((product) => {
              const saved = isWishlisted(product.id);
              const secondImage = product.images[1];
              return (
                <div key={product.id} className="group relative">
                  <Link href={`/products/${product.slug}`} className="block">
                    <div className="relative aspect-[3/4] mb-4 bg-gray-100 overflow-hidden">
                      <CatalogImage
                        src={product.images[0]}
                        alt={product.title}
                        fill
                        className={`object-cover transition-all duration-700 ${
                          secondImage ? 'group-hover:opacity-0' : 'group-hover:scale-105'
                        }`}
                      />
                      {secondImage && (
                        <CatalogImage
                          src={secondImage}
                          alt={`${product.title} alternate view`}
                          fill
                          className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100 group-hover:scale-105"
                        />
                      )}

                      <div className="absolute top-3 left-3 flex flex-col gap-1 items-start">
                        {!product.inStock && (
                          <span className="bg-gray-900/85 text-white text-[10px] uppercase tracking-wider px-2 py-0.5 font-medium">
                            Sold Out
                          </span>
                        )}
                        {product.tag && (
                          <span className="bg-black/75 text-white text-[10px] uppercase tracking-wider px-2 py-0.5 font-medium">
                            {product.tag}
                          </span>
                        )}
                      </div>

                      {product.discountPercentage > 0 && (
                        <div className="absolute top-3 right-3 bg-[#b52a5c] text-white text-[10px] uppercase tracking-wider px-2 py-1 font-medium">
                          {product.discountPercentage}% off
                        </div>
                      )}
                    </div>

                    <div className="text-center px-2">
                      <h3 className="text-xs text-gray-600 font-medium mb-2 line-clamp-2 leading-relaxed">
                        {product.title}
                      </h3>
                      <div className="flex justify-center items-center gap-2 text-[13px]">
                        <span className="text-gray-900 font-medium">₹{product.price.toLocaleString('en-IN')}</span>
                        {product.originalPrice > product.price && (
                          <span className="text-gray-400 line-through text-[12px]">
                            ₹{product.originalPrice.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>

                  <button
                    type="button"
                    aria-label={saved ? `Remove ${product.title} from wishlist` : `Add ${product.title} to wishlist`}
                    onClick={() => void toggleWishlist(product.id)}
                    className={`absolute bottom-16 right-3 w-8 h-8 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-sm transition-colors cursor-pointer ${
                      saved ? 'text-[#b52a5c]' : 'text-gray-500 hover:text-[#4e342e]'
                    }`}
                  >
                    {saved ? '♥' : '♡'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

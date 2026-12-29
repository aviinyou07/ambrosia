"use client";
import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import CatalogImage from './CatalogImage';
import { useAuth } from '@/context/AuthContext';
import { Product } from '@/lib/apis';

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'newest';

interface CategoryProductGridProps {
  category?: string;
  products: Product[];
  activeFilter?: string;
  maxPrice?: number;
}

export default function CategoryProductGrid({
  category,
  products,
  activeFilter,
  maxPrice,
}: CategoryProductGridProps) {
  const { isWishlisted, toggleWishlist } = useAuth();
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [selectedFabric, setSelectedFabric] = useState<string>('');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [dismissUrlFilter, setDismissUrlFilter] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState(12);

  const effectiveUrlFilter = dismissUrlFilter ? undefined : activeFilter;
  const effectiveMaxPrice = dismissUrlFilter ? undefined : maxPrice;

  const availableSizes = useMemo(() => {
    const s = new Set<string>();
    for (const p of products) {
      for (const sz of p.sizes) if (sz) s.add(sz);
    }
    return Array.from(s);
  }, [products]);

  const availableFabrics = useMemo(() => {
    const f = new Set<string>();
    for (const p of products) {
      if (p.fabric) f.add(p.fabric);
    }
    return Array.from(f);
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = products;
    if (effectiveMaxPrice !== undefined) {
      list = list.filter((p) => p.price <= effectiveMaxPrice);
    }
    if (effectiveUrlFilter) {
      const f = effectiveUrlFilter.toLowerCase();
      list = list.filter(
        (p) =>
          p.style?.toLowerCase().includes(f) ||
          p.fabric?.toLowerCase().includes(f) ||
          p.tag?.toLowerCase().includes(f) ||
          p.color?.toLowerCase().includes(f) ||
          p.title.toLowerCase().includes(f)
      );
    }
    if (selectedSize) {
      list = list.filter((p) =>
        p.variants && p.variants.length > 0
          ? p.variants.some((v) => v.size === selectedSize && v.stock > 0)
          : p.sizes.includes(selectedSize)
      );
    }
    if (selectedFabric) {
      list = list.filter((p) => p.fabric?.toLowerCase() === selectedFabric.toLowerCase());
    }
    if (inStockOnly) {
      list = list.filter((p) => p.inStock);
    }
    return list;
  }, [products, effectiveMaxPrice, effectiveUrlFilter, selectedSize, selectedFabric, inStockOnly]);

  const sortedProducts = useMemo(() => {
    const copy = [...filteredProducts];
    if (sortBy === 'price-asc') {
      return copy.sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return copy.sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'newest') {
      return copy.sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
    }
    return copy;
  }, [filteredProducts, sortBy]);

  const handleLoadMore = () => {
    setVisibleCount((prev) => prev + 8);
  };

  const hasAnyFilter = Boolean(effectiveUrlFilter || effectiveMaxPrice !== undefined || selectedSize || selectedFabric || inStockOnly);

  const clearAllFilters = () => {
    setSelectedSize('');
    setSelectedFabric('');
    setInStockOnly(false);
    setDismissUrlFilter(true);
  };

  const displayTitle = category || 'Collection';

  return (
    <section className="pb-24 bg-white">
      <div className="w-full max-w-[1700px] mx-auto px-4 md:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-4 border-b border-gray-100 pb-6">
          <div>
            <h2 className="text-[24px] md:text-[28px] font-serif text-gray-800 tracking-wide uppercase">
              All {displayTitle}
              {effectiveUrlFilter ? ` — ${effectiveUrlFilter}` : ''}
              {effectiveMaxPrice !== undefined ? ` Under ₹${effectiveMaxPrice}` : ''}
            </h2>
            <span className="text-xs text-gray-400 font-light">
              Showing {Math.min(visibleCount, sortedProducts.length)} of {sortedProducts.length} styles
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {availableSizes.length > 0 && (
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                aria-label="Filter by size"
                className="border border-gray-200 px-3 py-2 outline-none text-gray-700 bg-white focus:border-[#4e342e] cursor-pointer"
              >
                <option value="">All Sizes</option>
                {availableSizes.map((sz) => (
                  <option key={sz} value={sz}>Size {sz}</option>
                ))}
              </select>
            )}

            {availableFabrics.length > 0 && (
              <select
                value={selectedFabric}
                onChange={(e) => setSelectedFabric(e.target.value)}
                aria-label="Filter by fabric"
                className="border border-gray-200 px-3 py-2 outline-none text-gray-700 bg-white focus:border-[#4e342e] cursor-pointer"
              >
                <option value="">All Fabrics</option>
                {availableFabrics.map((fab) => (
                  <option key={fab} value={fab}>{fab}</option>
                ))}
              </select>
            )}

            <label className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#4e342e]"
              />
              <span>In Stock</span>
            </label>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="border border-gray-200 px-3 py-2 outline-none text-gray-700 bg-white focus:border-[#4e342e] cursor-pointer"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="newest">Newest First</option>
            </select>

            {hasAnyFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-3 py-2 text-[#4e342e] underline font-medium cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {sortedProducts.length === 0 ? (
          <div className="bg-[#faf9f8] py-16 px-6 text-center max-w-xl mx-auto rounded-sm">
            <h3 className="font-serif text-xl text-gray-900 mb-2">No Styles Found</h3>
            <p className="text-xs text-gray-500 mb-6 font-light">
              No ensembles matched your selected filters. Reset filters or view our full wardrobe.
            </p>
            <div className="flex justify-center gap-3">
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-6 py-3 border border-[#4e342e] text-[#4e342e] text-xs font-semibold uppercase tracking-widest hover:bg-gray-50 cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
              <Link
                href="/collections/all"
                className="inline-block px-8 py-3 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-widest hover:bg-[#3e2a25]"
              >
                View All Collections
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-12 transition-all duration-500">
            {sortedProducts.slice(0, visibleCount).map((product) => {
              const saved = isWishlisted(product.id);
              const secondImg = product.images[1];
              return (
                <div key={product.id} className="group relative">
                  <Link href={`/products/${product.slug}`} className="block">
                    <div className="relative w-full aspect-[3/4] mb-4 bg-gray-50 overflow-hidden">
                      <CatalogImage
                        src={product.images[0]}
                        alt={product.title}
                        fill
                        className={`object-cover transition-all duration-700 ${
                          secondImg ? 'group-hover:opacity-0' : 'group-hover:scale-105'
                        }`}
                      />
                      {secondImg && (
                        <CatalogImage
                          src={secondImg}
                          alt={`${product.title} alternate view`}
                          fill
                          className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100 group-hover:scale-105"
                        />
                      )}
                      {product.discountPercentage > 0 && (
                        <div className="absolute top-4 right-4 bg-[#b52a5c] text-white text-[10px] md:text-[11px] font-semibold px-2.5 py-1 tracking-wider uppercase">
                          {product.discountPercentage}% off
                        </div>
                      )}
                      <div className="absolute top-4 left-4 flex flex-col gap-1 items-start">
                        {!product.inStock && (
                          <div className="bg-gray-900/85 text-white text-[9px] font-medium px-2 py-0.5 tracking-wider uppercase">
                            Sold Out
                          </div>
                        )}
                        {product.tag && (
                          <div className="bg-black/70 text-white text-[9px] font-medium px-2 py-0.5 tracking-wider uppercase">
                            {product.tag}
                          </div>
                        )}
                      </div>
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
                  <button
                    type="button"
                    aria-label={saved ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
                    onClick={() => void toggleWishlist(product.id)}
                    className={`absolute bottom-16 right-3 w-8 h-8 rounded-full bg-white/90 shadow-xs flex items-center justify-center text-sm cursor-pointer ${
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

        {visibleCount < sortedProducts.length && (
          <div className="mt-16 text-center">
            <button
              type="button"
              onClick={handleLoadMore}
              className="px-10 py-3 bg-white border border-[#4e342e] text-[#4e342e] text-[13px] font-semibold tracking-[0.2em] uppercase hover:bg-[#4e342e] hover:text-white transition-colors duration-300 cursor-pointer"
            >
              Load More
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

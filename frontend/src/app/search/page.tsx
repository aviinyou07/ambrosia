"use client";
import React, { useState, useEffect, useMemo, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CatalogImage from '@/components/CatalogImage';
import { Product, fetchNormalizedProducts, fetchStorefrontData } from '@/lib/apis';

interface SearchPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedParams = use(searchParams);
  const initialQuery = resolvedParams.q || '';
  const router = useRouter();

  const [inputVal, setInputVal] = useState(initialQuery);
  const [results, setResults] = useState<Product[]>([]);
  const [popularTerms, setPopularTerms] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'newest'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(16);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setVisibleCount(16);
      const [list, storefront] = await Promise.all([
        initialQuery.trim()
          ? fetchNormalizedProducts({ search: initialQuery.trim(), limit: 120 })
          : fetchNormalizedProducts({ isFeatured: true, limit: 12 }),
        fetchStorefrontData(),
      ]);
      if (active) {
        setResults(list);
        const terms = storefront?.sections?.popular_searches?.data?.terms;
        setPopularTerms(Array.isArray(terms) ? terms.map(String).filter(Boolean) : []);
        setInputVal(initialQuery);
        setIsLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [initialQuery]);

  const displayedResults = useMemo(() => {
    const list = inStockOnly ? results.filter((p) => p.inStock) : [...results];
    if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (sortBy === 'newest') {
      list.sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
    }
    return list;
  }, [results, inStockOnly, sortBy]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(inputVal.trim() ? `/search?q=${encodeURIComponent(inputVal.trim())}` : '/search');
  };

  const handlePillClick = (term: string) => {
    setInputVal(term);
    router.push(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <main className="min-h-screen bg-white pt-16 pb-24">
      <div className="w-full max-w-[1700px] mx-auto px-4 md:px-8">
        <div className="max-w-2xl mx-auto text-center mb-14">
          <span className="text-[10px] font-semibold text-gray-400 tracking-[0.25em] uppercase mb-2 block">
            Discover
          </span>
          <h1 className="text-[32px] md:text-[38px] font-serif text-gray-900 mb-8 tracking-wide">
            Search Collections
          </h1>

          <form onSubmit={handleSearchSubmit} className="relative mb-6">
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Search by silhouette, fabric, color, or style..."
              aria-label="Search collections"
              className="w-full py-4 pl-6 pr-14 border border-gray-300 text-sm outline-none focus:border-[#4e342e] shadow-xs"
            />
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4e342e] p-2 hover:opacity-75 transition-opacity cursor-pointer"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
          </form>

          {popularTerms.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2">
              <span className="text-xs text-gray-400 self-center mr-1">Popular:</span>
              {popularTerms.map((term) => (
                <button
                  type="button"
                  key={term}
                  onClick={() => handlePillClick(term)}
                  className="text-xs bg-[#faf9f8] border border-gray-200 px-3 py-1.5 text-gray-600 hover:bg-[#4e342e] hover:text-white transition-colors cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="border-b border-gray-100 pb-4 mb-10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs text-gray-500">
          <div>
            {initialQuery.trim() ? (
              <>Showing results for: <strong className="text-gray-900 font-medium">&ldquo;{initialQuery}&rdquo;</strong></>
            ) : (
              <>Trending selections</>
            )}{' '}
            <span className="ml-2 text-gray-400">
              ({isLoading ? 'Searching...' : `${displayedResults.length} items found`})
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 cursor-pointer text-gray-600">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#4e342e]"
              />
              <span>In Stock Only</span>
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              aria-label="Sort search results"
              className="border border-gray-200 px-3 py-1.5 outline-none text-gray-700 bg-white focus:border-[#4e342e]"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="newest">Newest First</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] bg-gray-100 animate-pulse" />
            ))}
          </div>
        ) : displayedResults.length === 0 ? (
          <div className="text-center py-20 bg-[#faf9f8] max-w-xl mx-auto rounded-sm">
            <h3 className="font-serif text-xl text-gray-800 mb-2">No Matching Products</h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto mb-6">
              We couldn&apos;t find anything matching &ldquo;{initialQuery}&rdquo;. Try searching with broader terms or browse our collections.
            </p>
            <Link
              href="/collections/all"
              className="inline-block px-6 py-2.5 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-wider hover:bg-[#3e2a25]"
            >
              Explore All Collections
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-12">
              {displayedResults.slice(0, visibleCount).map((product) => (
                <Link href={`/products/${product.slug}`} key={product.id} className="group block">
                  <div className="relative w-full aspect-[3/4] mb-4 bg-gray-50 overflow-hidden">
                    <CatalogImage
                      src={product.images[0]}
                      alt={product.title}
                      fill
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                    />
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
              ))}
            </div>

            {visibleCount < displayedResults.length && (
              <div className="mt-14 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 16)}
                  className="px-10 py-3 border border-[#4e342e] text-[#4e342e] text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#4e342e] hover:text-white transition-colors cursor-pointer"
                >
                  Load More
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

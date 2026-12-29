"use client";
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import type { Category, SiteSection, SubcategoryGroup } from '@/lib/apis';

interface NavLinkConfig {
  label: string;
  href: string;
}

interface NavbarProps {
  categories?: Category[];
  brand?: SiteSection;
  popularSearches?: SiteSection;
  navigation?: SiteSection;
}

export default function Navbar({ categories = [], brand, popularSearches, navigation }: NavbarProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [expandedMobileMenu, setExpandedMobileMenu] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { openCart, cartCount } = useCart();
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isSearchOpen && !isMobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setIsMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSearchOpen, isMobileNavOpen]);

  const brandName = typeof brand?.data?.name === 'string' ? brand.data.name : '';
  const logoUrl = typeof brand?.data?.logo_url === 'string' ? brand.data.logo_url.trim() : '';
  const popularTerms: string[] = useMemo(() => {
    const terms = popularSearches?.is_active !== false ? popularSearches?.data?.terms : [];
    return Array.isArray(terms) ? terms.map(String).filter(Boolean) : [];
  }, [popularSearches]);

  const navLinks = useMemo<Array<{ name: string; href: string; megaMenu?: SubcategoryGroup[] }>>(() => {
    if (navigation?.is_active === false) {
      return [];
    }

    const navData = (navigation?.data || {}) as {
      prefix_links?: NavLinkConfig[];
      include_categories?: boolean;
      suffix_links?: NavLinkConfig[];
    };

    const parseCustomLinks = (list?: unknown): Array<{ name: string; href: string }> =>
      Array.isArray(list)
        ? list
            .map((item) => {
              const obj = (item || {}) as Record<string, unknown>;
              const name = typeof obj.label === 'string' ? obj.label.trim() : '';
              const href = typeof obj.href === 'string' ? obj.href.trim() : '';
              return name && href ? { name, href } : null;
            })
            .filter((entry): entry is { name: string; href: string } => entry !== null)
        : [];

    const prefixLinks = parseCustomLinks(navData.prefix_links);
    const includeCategories = navData.include_categories !== false;
    const categoryLinks = includeCategories
      ? categories.map((cat) => ({
          name: cat.name,
          href: `/collections/${cat.slug}`,
          megaMenu:
            Array.isArray(cat.subcategories) && cat.subcategories.length > 0
              ? (cat.subcategories as SubcategoryGroup[])
              : undefined,
        }))
      : [];
    const suffixLinks = parseCustomLinks(navData.suffix_links);

    return [...prefixLinks, ...categoryLinks, ...suffixLinks];
  }, [categories, navigation]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handlePopularSearchClick = (term: string) => {
    setIsSearchOpen(false);
    router.push(`/search?q=${encodeURIComponent(term)}`);
  };

  return (
    <nav className="bg-white border-b border-gray-100 sticky top-0 z-[1000]">
      <div className="w-full max-w-[1800px] mx-auto px-4 md:px-6">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 py-2.5 md:py-3 relative">
          <div className="flex items-center gap-3 relative justify-self-start">
            <button
              type="button"
              onClick={() => setIsMobileNavOpen((prev) => !prev)}
              className="md:hidden text-gray-700 hover:text-[#4e342e] p-1 transition-colors cursor-pointer"
              aria-label={isMobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileNavOpen}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {isMobileNavOpen ? (
                  <>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </>
                ) : (
                  <>
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <line x1="3" y1="12" x2="21" y2="12" />
                    <line x1="3" y1="18" x2="21" y2="18" />
                  </>
                )}
              </svg>
            </button>

            <button
              type="button"
              className="text-gray-700 hover:text-[#4e342e] transition-colors flex items-center gap-2 cursor-pointer"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              aria-label="Toggle search"
              aria-expanded={isSearchOpen}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span className="text-sm tracking-wide font-medium hidden sm:inline">Search</span>
            </button>

            {isSearchOpen && (
              <div className="absolute top-full left-0 mt-6 w-[280px] sm:w-[360px] bg-white shadow-2xl border border-gray-100 p-6 z-50 cursor-default">
                <form onSubmit={handleSearchSubmit} className="flex items-center border-b border-gray-200 pb-3">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search for ethnic wear..."
                    aria-label="Search for ethnic wear"
                    className="w-full text-[13px] outline-none text-gray-700 placeholder-gray-400 tracking-wide bg-transparent"
                    autoFocus
                  />
                  <button type="submit" aria-label="Submit search" className="text-[#4e342e] hover:opacity-70 transition-opacity cursor-pointer">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                  </button>
                </form>

                {popularTerms.length > 0 && (
                  <div className="mt-6">
                    <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase mb-4 block">
                      Popular Searches
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {popularTerms.map((term) => (
                        <button
                          type="button"
                          key={term}
                          onClick={() => handlePopularSearchClick(term)}
                          className="text-[11px] bg-gray-50 text-gray-600 px-3.5 py-2 cursor-pointer hover:bg-[#ffe1ef] hover:text-[#4e342e] transition-colors border border-gray-100 rounded-sm"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {logoUrl ? (
            <Link
              href="/"
              aria-label={brandName || 'Home'}
              className="justify-self-center flex items-center justify-center shrink-0 py-0.5 focus:outline-none"
            >
              <Image
                src={logoUrl}
                alt={brandName || 'Ambrosia Vastra'}
                width={421}
                height={79}
                priority
                className="h-8 sm:h-10 md:h-11 w-auto max-w-[165px] sm:max-w-[230px] md:max-w-[260px] object-contain"
              />
            </Link>
          ) : brandName ? (
            <Link
              href="/"
              className="justify-self-center px-5 py-2 text-xs md:text-sm font-light tracking-[0.3em] text-white bg-[#4e342e] whitespace-nowrap uppercase hover:bg-[#3e2a25] transition-colors"
            >
              {brandName}
            </Link>
          ) : (
            <span className="justify-self-center" />
          )}

          <div className="flex items-center gap-4 md:gap-6 justify-self-end">
            <Link
              href={isAuthenticated ? '/account' : '/auth/login'}
              className="text-gray-700 hover:text-[#4e342e] transition-colors flex items-center gap-1.5"
              aria-label="Account"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="sm:hidden">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <span className="text-sm tracking-wide font-medium hidden sm:inline">
                {isAuthenticated ? 'Account' : 'Sign In'}
              </span>
            </Link>

            <button
              type="button"
              onClick={openCart}
              aria-label="Open shopping bag"
              className="text-gray-700 flex items-center gap-1.5 hover:text-[#4e342e] transition-colors relative cursor-pointer"
            >
              <span className="text-sm tracking-wide font-medium hidden sm:inline">Cart</span>
              <div className="relative">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="21" r="1" />
                  <circle cx="20" cy="21" r="1" />
                  <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-[#4e342e] text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                    {cartCount}
                  </span>
                )}
              </div>
            </button>
          </div>
        </div>

        <div className="hidden md:flex justify-center flex-wrap gap-x-6 gap-y-2 py-3.5 whitespace-nowrap">
          {navLinks.map((link) => (
            <div key={link.href + link.name} className="group">
              <Link
                href={link.href}
                className="text-[13px] font-medium tracking-wide text-gray-500 hover:text-[#4e342e] transition-colors pb-[15px] group-hover:border-b-2 group-hover:border-[#4e342e] group-hover:text-[#4e342e]"
              >
                {link.name}
              </Link>

              {link.megaMenu && (
                <div className="absolute top-full left-0 w-full bg-white shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-all duration-300 z-50 pt-10 pb-16 px-12 border-t border-gray-100 cursor-default">
                  <div className="w-full max-w-[1400px] mx-auto flex justify-center gap-24">
                    <div className="w-[200px]">
                      <Link
                        href={link.href}
                        className="text-[13px] text-gray-800 hover:text-[#4e342e] transition-colors font-medium"
                      >
                        All {link.name}
                      </Link>
                    </div>
                    {link.megaMenu.map((col, idx) => (
                      <div key={idx} className="w-[200px]">
                        <h4 className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase mb-6">
                          {col.title}
                        </h4>
                        <ul className="space-y-4">
                          {col.items.map((item, i) => (
                            <li key={i}>
                              <Link
                                href={`${link.href}?filter=${encodeURIComponent(item)}`}
                                className="text-[13px] text-gray-600 hover:text-[#4e342e] transition-colors"
                              >
                                {item}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {isMobileNavOpen && (
          <div className="md:hidden border-t border-gray-100 py-4 space-y-1 max-h-[70vh] overflow-y-auto">
            {navLinks.map((link) => {
              const hasSub = Boolean(link.megaMenu && link.megaMenu.length > 0);
              const isExpanded = expandedMobileMenu === link.href + link.name;
              return (
                <div key={link.href + link.name}>
                  <div className="flex items-center justify-between">
                    <Link
                      href={link.href}
                      onClick={() => setIsMobileNavOpen(false)}
                      className="flex-1 px-2 py-2.5 text-sm text-gray-700 hover:text-[#4e342e] hover:bg-gray-50 rounded-sm"
                    >
                      {link.name}
                    </Link>
                    {hasSub && (
                      <button
                        type="button"
                        aria-label={`Toggle ${link.name} subcategories`}
                        onClick={() =>
                          setExpandedMobileMenu(isExpanded ? null : link.href + link.name)
                        }
                        className="px-3 py-2 text-gray-500 text-base cursor-pointer"
                      >
                        {isExpanded ? '−' : '+'}
                      </button>
                    )}
                  </div>
                  {hasSub && isExpanded && (
                    <div className="pl-4 pb-2 space-y-2 border-l border-gray-100 ml-3">
                      {link.megaMenu!.map((col, idx) => (
                        <div key={idx}>
                          <div className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider px-2 pt-1">
                            {col.title}
                          </div>
                          {col.items.map((item, i) => (
                            <Link
                              key={i}
                              href={`${link.href}?filter=${encodeURIComponent(item)}`}
                              onClick={() => setIsMobileNavOpen(false)}
                              className="block px-2 py-1 text-xs text-gray-600 hover:text-[#4e342e]"
                            >
                              {item}
                            </Link>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="pt-2 border-t border-gray-100 flex gap-4 px-2">
              <Link
                href={isAuthenticated ? '/account' : '/auth/login'}
                onClick={() => setIsMobileNavOpen(false)}
                className="text-xs font-semibold uppercase tracking-wider text-[#4e342e]"
              >
                {isAuthenticated ? 'My Account' : 'Sign In / Register'}
              </Link>
              <Link
                href="/order-tracking"
                onClick={() => setIsMobileNavOpen(false)}
                className="text-xs font-semibold uppercase tracking-wider text-gray-600"
              >
                Track Order
              </Link>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}

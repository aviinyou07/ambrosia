import React from 'react';
import type { Metadata } from 'next';
import CategoryProductGrid from '@/components/CategoryProductGrid';
import CategoryCarousel from '@/components/CategoryCarousel';
import { fetchNormalizedCategoryBySlug, fetchNormalizedProducts } from '@/lib/apis';

export const dynamic = 'force-dynamic';

interface CategoryPageProps {
  params: Promise<{ category: string }>;
  searchParams?: Promise<{ maxPrice?: string; style?: string; filter?: string }>;
}

const formatSlugTitle = (slug: string) =>
  slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category } = await params;
  const catObj = await fetchNormalizedCategoryBySlug(category);
  const title = catObj?.name || (category === 'all' ? 'All Collections' : formatSlugTitle(category));
  return {
    title,
    description: catObj?.description || `Explore ${title} by Ambrosia — handcrafted luxury ethnic wear.`,
  };
}

export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const resolvedParams = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const categorySlug = resolvedParams.category || 'all';

  const [categoryObj, products] = await Promise.all([
    fetchNormalizedCategoryBySlug(categorySlug),
    fetchNormalizedProducts({ category: categorySlug }),
  ]);

  const formattedCategory =
    categoryObj?.name || (categorySlug === 'all' ? 'All Collections' : formatSlugTitle(categorySlug));

  const maxPriceNum = resolvedSearchParams.maxPrice ? parseInt(resolvedSearchParams.maxPrice, 10) : undefined;
  const styleFilter = resolvedSearchParams.style || resolvedSearchParams.filter;

  return (
    <main className="min-h-screen bg-white pt-16 md:pt-24">
      <div className="w-full max-w-[1700px] mx-auto px-4 md:px-6 lg:px-8 mb-8 text-center">
        <h1 className="text-[32px] md:text-[40px] font-serif text-gray-800 tracking-wide uppercase">
          {formattedCategory}
        </h1>
        {categoryObj?.description && (
          <p className="text-gray-500 text-sm max-w-xl mx-auto mt-2 font-light">
            {categoryObj.description}
          </p>
        )}
        <div className="w-16 h-[2px] bg-[#4e342e] mx-auto mt-6" />
      </div>

      <CategoryCarousel
        category={formattedCategory}
        categorySlug={categorySlug}
        categoryObj={categoryObj}
        products={products}
      />

      <CategoryProductGrid
        category={formattedCategory}
        products={products}
        maxPrice={Number.isFinite(maxPriceNum) ? maxPriceNum : undefined}
        activeFilter={styleFilter}
      />
    </main>
  );
}

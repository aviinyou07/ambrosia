import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import CatalogImage from '@/components/CatalogImage';
import { fetchBlogPostBySlug } from '@/lib/apis';

export const dynamic = 'force-dynamic';

interface BlogArticleProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: BlogArticleProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchBlogPostBySlug(slug);
  if (!post) return { title: 'Article Not Found' };
  return {
    title: post.title,
    description: post.excerpt || post.title,
    openGraph: {
      title: post.title,
      description: post.excerpt || post.title,
      images: post.image_url ? [post.image_url] : [],
    },
  };
}

export default async function BlogDetailPage({ params }: BlogArticleProps) {
  const { slug } = await params;
  const post = await fetchBlogPostBySlug(slug);
  if (!post) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-white pt-12 pb-24">
      <article className="w-full max-w-[880px] mx-auto px-4 md:px-8">
        <div className="mb-8 text-[11px] uppercase tracking-[0.2em] text-gray-400 flex items-center gap-2">
          <Link href="/blogs" className="hover:text-[#4e342e] transition-colors">
            The Ambrosia Journal
          </Link>
          {post.category && (
            <>
              <span>/</span>
              <span className="text-[#4e342e] font-semibold">{post.category}</span>
            </>
          )}
        </div>

        <h1 className="text-[30px] md:text-[42px] font-serif text-gray-900 leading-tight mb-4">
          {post.title}
        </h1>

        <div className="text-xs text-gray-500 font-light flex items-center gap-3 mb-10">
          <span>
            {new Date(post.published_at).toLocaleDateString('en-IN', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </span>
          {post.read_time && (
            <>
              <span>•</span>
              <span>{post.read_time}</span>
            </>
          )}
        </div>

        {post.image_url && (
          <div className="relative aspect-[16/9] bg-gray-100 mb-12 overflow-hidden">
            <CatalogImage src={post.image_url} alt={post.title} fill priority className="object-cover" />
          </div>
        )}

        {post.excerpt && (
          <p className="text-base md:text-lg text-gray-700 font-serif italic leading-relaxed mb-8 border-l-2 border-[#4e342e] pl-5">
            {post.excerpt}
          </p>
        )}

        <div className="prose prose-neutral max-w-none text-sm md:text-base text-gray-600 font-light leading-relaxed whitespace-pre-line">
          {post.content || post.excerpt}
        </div>

        <div className="mt-14 pt-8 border-t border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4">
          <Link
            href="/blogs"
            className="text-xs uppercase tracking-[0.2em] font-semibold text-gray-600 hover:text-[#4e342e]"
          >
            ← Back to All Stories
          </Link>
          <Link
            href="/collections/all"
            className="px-7 py-3 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-[0.2em] hover:bg-[#3e2a25]"
          >
            Shop Curated Pieces
          </Link>
        </div>
      </article>
    </main>
  );
}

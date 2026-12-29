import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import CatalogImage from '@/components/CatalogImage';
import { fetchBlogPosts } from '@/lib/apis';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Journal & Styling Stories',
  description: 'Dispatches on textile heritage, seasonal wardrobe curation, and behind-the-scenes artisanal craft from Ambrosia Vastra.',
};

export default async function BlogsPage() {
  const posts = await fetchBlogPosts();

  return (
    <main className="min-h-screen bg-white pt-16 pb-24">
      <div className="w-full max-w-[1400px] mx-auto px-4 md:px-8">
        <div className="text-center mb-16">
          <span className="text-[10px] font-semibold text-gray-400 tracking-[0.25em] uppercase mb-2 block">
            The Ambrosia Journal
          </span>
          <h1 className="text-[32px] md:text-[42px] font-serif text-gray-900 mb-4 tracking-wide uppercase">
            Stories &amp; Styling
          </h1>
          <p className="text-gray-500 text-sm font-light max-w-md mx-auto">
            Dispatches on textile heritage, seasonal wardrobe curation, and behind-the-scenes artisanal craft.
          </p>
        </div>

        {posts.length === 0 ? (
          <div className="bg-[#faf9f8] border border-gray-100 py-16 px-6 text-center max-w-xl mx-auto rounded-sm">
            <h2 className="font-serif text-xl text-gray-900 mb-2">No Journal Stories Yet</h2>
            <p className="text-xs text-gray-500 font-light mb-6">
              Editorial features and styling guides will appear here once published in the studio.
            </p>
            <Link
              href="/collections/all"
              className="inline-block px-8 py-3 bg-[#4e342e] text-white text-xs font-semibold uppercase tracking-widest hover:bg-[#3e2a25]"
            >
              Explore Collections
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            {posts.map((post) => (
              <article key={post.id} className="group">
                <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden mb-6">
                  <CatalogImage
                    src={post.image_url}
                    alt={post.title}
                    fill
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  {post.category && (
                    <span className="absolute top-4 left-4 bg-white/90 text-gray-800 text-[10px] uppercase tracking-wider font-semibold px-2.5 py-1">
                      {post.category}
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="text-[11px] text-gray-400 tracking-wide font-light flex items-center gap-2">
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

                  <h2 className="font-serif text-xl text-gray-900 group-hover:text-[#4e342e] transition-colors leading-snug">
                    <Link href={`/blogs/${encodeURIComponent(post.slug)}`}>{post.title}</Link>
                  </h2>

                  {post.excerpt && (
                    <p className="text-xs text-gray-500 font-light leading-relaxed line-clamp-3">
                      {post.excerpt}
                    </p>
                  )}

                  <div className="pt-2">
                    <Link
                      href={`/blogs/${encodeURIComponent(post.slug)}`}
                      className="text-xs font-semibold uppercase tracking-wider text-[#4e342e] inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform"
                    >
                      Read Story →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

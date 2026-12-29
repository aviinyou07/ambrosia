import React from 'react';
import Link from 'next/link';
import CatalogImage from '@/components/CatalogImage';
import { fetchStorefrontData } from '@/lib/apis';

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  const storefront = await fetchStorefrontData();
  const aboutSection = storefront?.sections?.about_page;
  const about = aboutSection?.data || {};
  const press = storefront?.sections?.press_feature?.data || {};

  const eyebrow = typeof about.eyebrow === 'string' ? about.eyebrow : '';
  const headline = typeof about.headline === 'string' ? about.headline : '';
  const intro = typeof about.intro === 'string' ? about.intro : '';
  const philosophyEyebrow = typeof about.philosophy_eyebrow === 'string' ? about.philosophy_eyebrow : '';
  const philosophyTitle = typeof about.philosophy_title === 'string' ? about.philosophy_title : '';
  const paragraph1 = typeof about.paragraph_1 === 'string' ? about.paragraph_1 : '';
  const paragraph2 = typeof about.paragraph_2 === 'string' ? about.paragraph_2 : '';
  const imageUrl = typeof about.image_url === 'string' ? about.image_url.trim() : '';

  if (!aboutSection?.is_active || !headline) {
    return (
      <main className="min-h-screen bg-white pt-16 pb-24">
        <div className="w-full max-w-[1200px] mx-auto px-4 md:px-8 text-center">
          <p className="text-sm text-gray-500 font-light">Brand story has not been published yet.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white pt-16 pb-24">
      <div className="w-full max-w-[1200px] mx-auto px-4 md:px-8">
        <div className="text-center max-w-3xl mx-auto mb-20">
          {eyebrow && (
            <span className="text-[10px] font-semibold text-gray-400 tracking-[0.25em] uppercase mb-3 block">
              {eyebrow}
            </span>
          )}
          <h1 className="text-[36px] md:text-[50px] font-serif text-gray-900 mb-6 tracking-wide leading-tight">
            {headline}
          </h1>
          {intro && (
            <p className="text-gray-500 text-sm md:text-base font-light leading-relaxed">
              {intro}
            </p>
          )}
        </div>

        {(imageUrl || philosophyTitle || paragraph1 || paragraph2) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-center mb-24">
            {imageUrl && (
              <div className="relative aspect-[4/5] bg-gray-50 overflow-hidden shadow-xl">
                <CatalogImage
                  src={imageUrl}
                  alt={headline}
                  fill
                  className="object-cover"
                />
              </div>
            )}

            <div className={`space-y-6 text-gray-600 text-sm font-light leading-relaxed ${imageUrl ? '' : 'md:col-span-2 max-w-2xl mx-auto'}`}>
              {philosophyEyebrow && (
                <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase block">
                  {philosophyEyebrow}
                </span>
              )}
              {philosophyTitle && (
                <h2 className="text-2xl md:text-3xl font-serif text-gray-900 leading-snug">
                  {philosophyTitle}
                </h2>
              )}
              {paragraph1 && <p>{paragraph1}</p>}
              {paragraph2 && <p>{paragraph2}</p>}
            </div>
          </div>
        )}

        {typeof press.heading === 'string' && press.heading && (
          <div className="bg-[#faf9f8] p-10 md:p-16 border border-gray-100 text-center mb-24 rounded-sm">
            {typeof press.publication === 'string' && press.publication && (
              <span className="font-serif text-2xl tracking-[0.2em] text-gray-900 font-bold block mb-4">
                {press.publication}
              </span>
            )}
            {typeof press.description === 'string' && press.description && (
              <blockquote className="font-serif text-lg md:text-xl text-gray-800 italic max-w-2xl mx-auto mb-6 leading-relaxed">
                &ldquo;{press.description}&rdquo;
              </blockquote>
            )}
            <span className="text-xs text-gray-400 uppercase tracking-widest font-mono">
              — {press.heading}
            </span>
          </div>
        )}

        <div className="text-center pt-10">
          <Link
            href="/collections/all"
            className="px-10 py-4 bg-[#4e342e] text-white text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#3e2a25] transition-colors"
          >
            Explore The Collection
          </Link>
        </div>
      </div>
    </main>
  );
}

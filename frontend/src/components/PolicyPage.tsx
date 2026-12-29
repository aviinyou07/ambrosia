import React from 'react';
import type { Metadata } from 'next';
import { fetchStorefrontData } from '@/lib/apis';

interface PolicySectionBlock {
  title: string;
  body: string;
}

export async function getPolicyMetadata(sectionKey: string, fallbackTitle: string): Promise<Metadata> {
  const storefront = await fetchStorefrontData();
  const section = storefront?.sections?.[sectionKey];
  const heading = typeof section?.data?.heading === 'string' && section.data.heading.trim()
    ? section.data.heading.trim()
    : section?.title || fallbackTitle;
  const firstBody = Array.isArray(section?.data?.sections) && typeof section.data.sections[0]?.body === 'string'
    ? section.data.sections[0].body.slice(0, 155)
    : undefined;

  return {
    title: heading,
    ...(firstBody ? { description: firstBody } : {}),
  };
}

export default async function PolicyPage({ sectionKey }: { sectionKey: string }) {
  const storefront = await fetchStorefrontData();
  const section = storefront?.sections?.[sectionKey];
  const data = section?.data || {};
  const eyebrow = typeof data.eyebrow === 'string' ? data.eyebrow : '';
  const heading = typeof data.heading === 'string' ? data.heading : section?.title || '';
  const blocks: PolicySectionBlock[] = Array.isArray(data.sections) ? data.sections : [];

  if (!section?.is_active || !heading) {
    return (
      <main className="min-h-screen bg-white pt-16 pb-24">
        <div className="w-full max-w-[900px] mx-auto px-4 md:px-8 text-center">
          <p className="text-sm text-gray-500 font-light">
            Policy information has not been published yet.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-white pt-16 pb-24">
      <div className="w-full max-w-[900px] mx-auto px-4 md:px-8">
        <div className="text-center mb-16">
          {eyebrow && (
            <span className="text-[10px] font-semibold text-gray-400 tracking-[0.2em] uppercase mb-2 block">
              {eyebrow}
            </span>
          )}
          <h1 className="text-[32px] md:text-[38px] font-serif text-gray-900 mb-4 tracking-wide uppercase">
            {heading}
          </h1>
          <div className="w-16 h-[2px] bg-[#4e342e] mx-auto" />
        </div>

        <div className="prose prose-neutral max-w-none text-xs md:text-sm text-gray-600 font-light space-y-8 leading-relaxed">
          {blocks.map((block, idx) => (
            <section key={idx}>
              <h2 className="font-serif text-lg text-gray-900 mb-2">{block.title}</h2>
              <p className="whitespace-pre-line">{block.body}</p>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

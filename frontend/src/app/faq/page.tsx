import React from 'react';
import FAQ from '@/components/FAQ';
import { fetchFaqs } from '@/lib/apis';

export const dynamic = 'force-dynamic';

export default async function FAQPage() {
  const faqs = await fetchFaqs();

  return (
    <main className="min-h-screen bg-white pt-10">
      <FAQ faqs={faqs} showEmptyState />
    </main>
  );
}

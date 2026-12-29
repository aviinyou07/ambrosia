import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ProductGallery from '@/components/ProductGallery';
import ProductInfo from '@/components/ProductInfo';
import ProductReviews from '@/components/ProductReviews';
import RelatedProducts from '@/components/RelatedProducts';
import { fetchNormalizedProductBySlug } from '@/lib/apis';

export const dynamic = 'force-dynamic';

interface ProductDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await fetchNormalizedProductBySlug(slug);
  if (!product) {
    return { title: 'Product Not Found' };
  }
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
  const canonicalUrl = siteUrl ? `${siteUrl}/products/${product.slug}` : undefined;

  return {
    title: product.title,
    description: product.description || `${product.title} — handcrafted ethnic wear by Ambrosia Vastra.`,
    ...(canonicalUrl ? { alternates: { canonical: canonicalUrl } } : {}),
    openGraph: {
      title: product.title,
      description: product.description,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      images: product.images[0] ? [product.images[0]] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: product.title,
      description: product.description,
      ...(product.images[0] ? { images: [product.images[0]] } : {}),
    },
  };
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug || '';
  const product = await fetchNormalizedProductBySlug(slug);

  if (!product) {
    notFound();
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: product.images,
    description: product.description || product.title,
    ...(product.variants?.[0]?.sku ? { sku: product.variants[0].sku } : {}),
    brand: { '@type': 'Brand', name: 'Ambrosia Vastra' },
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: product.price,
      availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      ...(siteUrl ? { url: `${siteUrl}/products/${product.slug}` } : {}),
    },
  };

  return (
    <main className="min-h-screen bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />

      <div className="w-full max-w-[1500px] mx-auto px-4 md:px-8 py-6">
        <nav className="text-[11px] text-gray-500 tracking-[0.1em] uppercase flex items-center gap-2 flex-wrap">
          <Link href="/" className="hover:text-[#4e342e] transition-colors">Home</Link>
          <span>/</span>
          {product.categorySlug ? (
            <Link
              href={`/collections/${product.categorySlug}`}
              className="hover:text-[#4e342e] transition-colors"
            >
              {product.categoryName || product.categorySlug}
            </Link>
          ) : (
            <Link href="/collections/all" className="hover:text-[#4e342e] transition-colors">
              Collections
            </Link>
          )}
          <span>/</span>
          <span className="text-gray-900 font-medium truncate max-w-[280px] sm:max-w-none">
            {product.title}
          </span>
        </nav>
      </div>

      <div className="w-full max-w-[1500px] mx-auto px-4 md:px-8 pb-16 md:pb-24">
        <div className="flex flex-col md:flex-row gap-10 md:gap-16 items-start">
          <div className="w-full md:w-3/5">
            <ProductGallery images={product.images} productTitle={product.title} />
          </div>

          <div className="w-full md:w-2/5">
            <ProductInfo product={product} />
          </div>
        </div>
      </div>

      <ProductReviews productId={product.id} />

      <RelatedProducts
        categorySlug={product.categorySlug || 'all'}
        currentProductId={product.id}
      />
    </main>
  );
}

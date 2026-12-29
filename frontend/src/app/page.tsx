import Hero from '@/components/Hero';
import EverydayEssentials from '@/components/EverydayEssentials';
import CollectionList from '@/components/CollectionList';
import ProductGrid from '@/components/ProductGrid';
import ShopByPrice from '@/components/ShopByPrice';
import FeaturedCategories from '@/components/FeaturedCategories';
import CustomerTestimonials from '@/components/CustomerTestimonials';
import InfluencerPicks from '@/components/InfluencerPicks';
import AsSeenInVogue from '@/components/AsSeenInVogue';
import WatchAndBuy from '@/components/WatchAndBuy';
import FAQ from '@/components/FAQ';
import {
  fetchNormalizedCategories,
  fetchNormalizedProducts,
  fetchStorefrontData,
} from '@/lib/apis';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [storefront, categories, featuredProducts, highlightProducts] = await Promise.all([
    fetchStorefrontData(),
    fetchNormalizedCategories(),
    fetchNormalizedProducts({ placement: 'featured_grid', limit: 4 }),
    fetchNormalizedProducts({ placement: 'highlights', limit: 5 }),
  ]);

  const sections = storefront?.sections || {};
  const faqs = storefront?.faqs || [];

  return (
    <main>
      <Hero section={sections.hero} />
      <EverydayEssentials section={sections.everyday_essentials} />
      <CollectionList categories={categories} />
      <ProductGrid products={featuredProducts} />
      <ShopByPrice section={sections.shop_by_price} />
      <FeaturedCategories section={sections.featured_banners} />
      <CustomerTestimonials section={sections.testimonials} />
      <InfluencerPicks section={sections.influencer_picks} />
      <AsSeenInVogue section={sections.press_feature} />
      <FAQ faqs={faqs} />
      <WatchAndBuy products={highlightProducts} />
    </main>
  );
}

import type { MetadataRoute } from "next";
import { fetchBlogPosts, fetchNormalizedCategories, fetchNormalizedProducts, type Product } from "@/lib/apis";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  if (!baseUrl) {
    return [];
  }

  const staticRoutes = [
    "",
    "/about",
    "/contact",
    "/faq",
    "/blogs",
    "/shipping-policy",
    "/cancellation-refund-policy",
    "/returns-policy",
    "/terms-and-conditions",
    "/terms",
    "/privacy-policy",
    "/privacy",
    "/order-tracking",
    "/returns/raise",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
  }));

  const [categories, blogs] = await Promise.all([
    fetchNormalizedCategories(),
    fetchBlogPosts(),
  ]);

  // Paginate across backend's 250-item cap so large catalogs stay indexed
  const allProducts: Product[] = [];
  for (let offset = 0; offset < 2000; offset += 200) {
    const batch = await fetchNormalizedProducts({ limit: 200, offset });
    allProducts.push(...batch);
    if (batch.length < 200) break;
  }

  const categoryRoutes = categories.map((cat) => ({
    url: `${baseUrl}/collections/${cat.slug}`,
    lastModified: new Date(),
  }));

  const blogRoutes = blogs.map((post) => ({
    url: `${baseUrl}/blogs/${post.slug}`,
    lastModified: new Date(post.published_at || Date.now()),
  }));

  const productRoutes = allProducts.map((product) => ({
    url: `${baseUrl}/products/${product.slug}`,
    lastModified: new Date(),
  }));

  return [...staticRoutes, ...categoryRoutes, ...blogRoutes, ...productRoutes];
}

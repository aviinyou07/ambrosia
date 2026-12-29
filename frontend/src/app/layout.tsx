import type { Metadata } from "next";
import { Playfair_Display } from "next/font/google";
import "./globals.css";
import AnnouncementBar from "@/components/AnnouncementBar";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import { fetchNormalizedCategories, fetchStorefrontData } from "@/lib/apis";

export const dynamic = "force-dynamic";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const storefront = await fetchStorefrontData();
  const brand = storefront?.sections?.brand?.data || {};
  const hero = storefront?.sections?.hero?.data || {};
  const brandTitle = typeof brand.name === "string" && brand.name ? brand.name : "";
  const tagline = typeof brand.tagline === "string" && brand.tagline ? brand.tagline : "";
  const titleText = [brandTitle, tagline].filter(Boolean).join(" — ") || "Storefront";
  const description = typeof brand.description === "string" ? brand.description : "";
  const ogImage = typeof hero.image_url === "string" && hero.image_url.trim() ? hero.image_url.trim() : "";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  return {
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    title: {
      default: titleText,
      template: brandTitle ? `%s | ${brandTitle}` : "%s",
    },
    description,
    openGraph: {
      title: titleText,
      description,
      ...(siteUrl ? { url: siteUrl } : {}),
      ...(brandTitle ? { siteName: brandTitle } : {}),
      type: "website",
      ...(ogImage ? { images: [ogImage] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: titleText,
      description,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [storefront, categories] = await Promise.all([
    fetchStorefrontData(),
    fetchNormalizedCategories(),
  ]);

  const sections = storefront?.sections || {};

  return (
    <html lang="en">
      <body className={`${playfair.variable} antialiased`}>
        <AuthProvider>
          <CartProvider>
            <AnnouncementBar announcement={sections.announcement} brand={sections.brand} />
            <Navbar
              categories={categories}
              brand={sections.brand}
              popularSearches={sections.popular_searches}
              navigation={sections.navigation}
            />
            {children}
            <Footer brand={sections.brand} contactInfo={sections.contact_info} />
            <CartDrawer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

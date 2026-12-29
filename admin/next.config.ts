import type { NextConfig } from "next";

const parseHost = (rawUrl?: string) => {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    return {
      protocol: u.protocol.replace(":", "") as "http" | "https",
      hostname: u.hostname,
      ...(u.port ? { port: u.port } : {}),
    };
  } catch {
    return null;
  }
};

const storageHost = parseHost(process.env.NEXT_PUBLIC_R2_PUBLIC_URL);
const apiHost = parseHost(process.env.NEXT_PUBLIC_API_URL);
const storefrontHost = parseHost(process.env.NEXT_PUBLIC_STOREFRONT_URL);

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      ...(storageHost ? [{ ...storageHost, pathname: "/**" }] : []),
      ...(apiHost ? [{ ...apiHost, pathname: "/uploads/**" }] : []),
      ...(storefrontHost ? [{ ...storefrontHost, pathname: "/**" }] : []),
      {
        protocol: "https",
        hostname: "**.r2.dev",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;

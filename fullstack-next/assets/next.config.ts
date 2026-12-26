import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Default public-site design (.env: SITE_TEMPLATE). The live design is picked in the CMS and switched per request —
 * every design ships in the build (src/templates/index.tsx).
 */
const TEMPLATES = ["minimal", "playful"] as const;
const siteTemplate = (process.env.SITE_TEMPLATE ?? "minimal").toLowerCase();
if (!TEMPLATES.includes(siteTemplate as (typeof TEMPLATES)[number])) {
  throw new Error(`SITE_TEMPLATE must be one of ${TEMPLATES.join(", ")} (got "${siteTemplate}")`);
}

/** Public pages and the CMS run only same-origin script files (no inline JS anywhere); dev needs eval for React refresh. */
function csp(scriptSrc: string) {
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets a production build run next to `next dev` without sharing .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  serverExternalPackages: ["mariadb", "@aws-sdk/client-s3"],
  turbopack: {
    resolveAlias: {
      "@template": "./src/templates/index.tsx",
    },
  },
  env: { SITE_TEMPLATE: siteTemplate },
  experimental: {
    inlineCss: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 480, 640, 828, 1080, 1440, 1920],
    imageSizes: [64, 96, 128, 192, 256, 384],
    minimumCacheTTL: 31536000,
    localPatterns: [{ pathname: "/media/**" }],
  },
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/admin", destination: "/admin/index.html" },
        { source: "/admin/:path((?!assets/).*)", destination: "/admin/index.html" },
      ],
      // URLs no route claims render the zero-JS pages/404 instead of the App Router not-found (React + inline scripts)
      fallback: [{ source: "/:path*", destination: "/page-not-found" }],
    };
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: csp("'self'") },
        ],
      },
      {
        // content-hashed client bundle (scripts/build-client.mjs)
        source: "/js/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/admin/assets/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;

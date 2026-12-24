import type { NextConfig } from "next";

// Only our own storage may go through the image optimizer.
const storageUrl = process.env.SUPABASE_URL?.replace(/\/+$/, "");
const menuImagePrefix = storageUrl?.startsWith("https://")
  ? `${storageUrl}/storage/v1/object/public/`
  : undefined;

const nextConfig: NextConfig = {
  // CLAUDE.md already carries these instructions; keep `next dev` from writing
  // a second copy into the repository.
  agentRules: false,
  env: menuImagePrefix
    ? { NEXT_PUBLIC_MENU_IMAGE_PREFIX: menuImagePrefix }
    : undefined,
  images: {
    remotePatterns: menuImagePrefix ? [new URL(`${menuImagePrefix}**`)] : [],
    // Uploads get a new name every time, so a resized copy never goes stale.
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Photos on a phone look the same at 60 and are a good deal smaller.
    qualities: [60],
    // No 256: phones with an ordinary screen would get a blurry menu photo.
    imageSizes: [48, 64, 96, 128, 192, 384],
  },
  // Build tools and database engines the app never uses. Without this they are
  // uploaded to Cloudflare too and the Worker hits its size limit.
  outputFileTracingExcludes: {
    "/**": [
      "node_modules/prisma/**",
      "node_modules/@prisma/dev/**",
      "node_modules/@prisma/engines/**",
      "node_modules/@prisma/client/runtime/*.wasm-base64.*",
      "node_modules/@electric-sql/**",
      "node_modules/wrangler/**",
      "node_modules/miniflare/**",
      "node_modules/workerd/**",
    ],
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "exceljs", "@base-ui/react"],
  },
};

export default nextConfig;

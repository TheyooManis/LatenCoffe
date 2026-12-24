import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

const config = {
  // Every page with data is rendered per request, so the only cached pages are
  // the ones built ahead of time. Those can come straight from the static files.
  ...defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache }),
  // bun.lock is still in the repository; without this Bun would be used.
  buildCommand: "npm run build",
};

export default config;
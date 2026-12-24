import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

const config = {
  // Every page with data is rendered per request, so the only cached pages are
  // the ones built ahead of time. Those can come straight from the static files.
  ...defineCloudflareConfig({
    incrementalCache: staticAssetsIncrementalCache,
    // Sends those pages without starting the whole app first.
    enableCacheInterception: true,
  }),
  // Said outright, so the adapter does not guess the package manager.
  buildCommand: "npm run build",
};

export default config;
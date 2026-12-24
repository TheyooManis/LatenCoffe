import openNext from "./.open-next/worker.js";

const ONE_YEAR = "public, max-age=31536000, immutable";

/**
 * Entry point on Cloudflare: the app itself, plus a cache for resized photos.
 *
 * The adapter resizes a photo again on every request and tells the phone not to
 * keep it. Uploads always get a new name, so a resized copy can never go stale.
 */
const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== "GET" || url.pathname !== "/_next/image") {
      return openNext.fetch(request, env, ctx);
    }

    // The format sent back depends on what the browser accepts.
    const isWebp = request.headers.get("accept")?.includes("image/webp");
    url.searchParams.set("format", isWebp ? "webp" : "original");
    const key = url.toString();

    const cached = await caches.default.match(key);
    if (cached) return cached;

    const response = await openNext.fetch(request, env, ctx);
    if (response.status !== 200) return response;

    // Read it whole first, so a phone that leaves halfway cannot spoil the copy.
    const photo = new Response(await response.arrayBuffer(), response);
    photo.headers.set("Cache-Control", ONE_YEAR);
    ctx.waitUntil(caches.default.put(key, photo.clone()));
    return photo;
  },
};

export default worker;
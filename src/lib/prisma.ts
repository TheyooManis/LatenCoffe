import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/lib/generated/prisma/client";

function createClient() {
  const connectionString =
    process.env.DIRECT_DATABASE_URL ?? process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "Set DIRECT_DATABASE_URL (or DATABASE_URL) to a Postgres connection string.",
    );
  }

  // A Worker may hold six connections open per request; stay below that.
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, max: 5 }),
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const clientByRequest = new WeakMap<object, PrismaClient>();

/**
 * On Cloudflare a socket belongs to the request that opened it, so every request
 * gets its own client. On Node (`next dev`, `next start`) one client is shared.
 */
function currentClient() {
  let request: object | undefined;
  try {
    request = getCloudflareContext().ctx;
  } catch {
    // Not running on Cloudflare.
  }
  if (!request) return (globalForPrisma.prisma ??= createClient());

  let client = clientByRequest.get(request);
  if (!client) {
    client = createClient();
    clientByRequest.set(request, client);
  }
  return client;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = currentClient();
    const value = Reflect.get(client, property, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
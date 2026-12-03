import { createHash } from "crypto";

type MemoryEntry = { value: string; expiresAt: number };

const memory = new Map<string, MemoryEntry>();

export type CacheStore = {
  driver: "upstash" | "ioredis" | "memory";
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  incr(key: string, ttlSeconds: number): Promise<number>;
  setNx(key: string, value: string, ttlSeconds: number): Promise<boolean>;
};

function memoryStore(): CacheStore {
  return {
    driver: "memory",
    async get(key) {
      const entry = memory.get(key);
      if (!entry) return null;
      if (entry.expiresAt < Date.now()) {
        memory.delete(key);
        return null;
      }
      return entry.value;
    },
    async set(key, value, ttlSeconds) {
      memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    },
    async del(key) {
      for (const existing of memory.keys()) {
        if (existing === key || existing.startsWith(`${key}:`) || existing.startsWith(key)) {
          memory.delete(existing);
        }
      }
    },
    async incr(key, ttlSeconds) {
      const current = Number((await this.get(key)) ?? "0");
      const next = current + 1;
      await this.set(key, String(next), ttlSeconds);
      return next;
    },
    async setNx(key, value, ttlSeconds) {
      if (await this.get(key)) return false;
      await this.set(key, value, ttlSeconds);
      return true;
    },
  };
}

async function upstashStore(): Promise<CacheStore> {
  const { Redis } = await import("@upstash/redis");
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
  return {
    driver: "upstash",
    async get(key) {
      const value = await redis.get<string>(key);
      return value == null ? null : String(value);
    },
    async set(key, value, ttlSeconds) {
      await redis.set(key, value, { ex: ttlSeconds });
    },
    async del(prefix) {
      let cursor = 0;
      do {
        const [next, keys] = await redis.scan(cursor, { match: `${prefix}*`, count: 100 });
        cursor = Number(next);
        if (keys.length) await redis.del(...keys);
      } while (cursor !== 0);
    },
    async incr(key, ttlSeconds) {
      const value = await redis.incr(key);
      if (value === 1) await redis.expire(key, ttlSeconds);
      return value;
    },
    async setNx(key, value, ttlSeconds) {
      const result = await redis.set(key, value, { ex: ttlSeconds, nx: true });
      return result === "OK";
    },
  };
}

async function ioredisStore(): Promise<CacheStore> {
  const { default: Redis } = await import("ioredis");
  const globalForRedis = globalThis as typeof globalThis & { __smartstockRedis?: InstanceType<typeof Redis> };
  if (!globalForRedis.__smartstockRedis) {
    globalForRedis.__smartstockRedis = new Redis(process.env.REDIS_URL!, {
      maxRetriesPerRequest: 2,
      enableReadyCheck: true,
      lazyConnect: false,
    });
  }
  const redis = globalForRedis.__smartstockRedis;
  return {
    driver: "ioredis",
    async get(key) {
      return redis.get(key);
    },
    async set(key, value, ttlSeconds) {
      await redis.set(key, value, "EX", ttlSeconds);
    },
    async del(key) {
      const keys = await redis.keys(`${key}*`);
      if (keys.length) await redis.del(...keys);
    },
    async incr(key, ttlSeconds) {
      const value = await redis.incr(key);
      if (value === 1) await redis.expire(key, ttlSeconds);
      return value;
    },
    async setNx(key, value, ttlSeconds) {
      const result = await redis.set(key, value, "EX", ttlSeconds, "NX");
      return result === "OK";
    },
  };
}

let storePromise: Promise<CacheStore> | null = null;

export function cacheDriverName() {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) return "upstash" as const;
  if (process.env.REDIS_URL) return "ioredis" as const;
  return "memory" as const;
}

export async function cacheStore() {
  if (!storePromise) {
    const driver = cacheDriverName();
    storePromise = driver === "upstash" ? upstashStore() : driver === "ioredis" ? ioredisStore() : Promise.resolve(memoryStore());
  }
  return storePromise;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (process.env.NODE_ENV === "production" && cacheDriverName() === "memory") return null;
  const raw = await (await cacheStore()).get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  if (process.env.NODE_ENV === "production" && cacheDriverName() === "memory") return;
  await (await cacheStore()).set(key, JSON.stringify(value), ttlSeconds);
}

export async function cacheDel(prefix: string) {
  await (await cacheStore()).del(prefix);
}

export function orgCachePrefix(organizationId: string, area: string) {
  return `org:${organizationId}:${area}`;
}

export async function invalidateOrg(organizationId: string, areas: string[]) {
  await Promise.all(areas.map((area) => cacheDel(orgCachePrefix(organizationId, area))));
}

export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const store = await cacheStore();
  if (store.driver === "memory" && process.env.NODE_ENV === "production" && process.env.ALLOW_MEMORY_RATE_LIMIT !== "true") {
    return { ok: false as const, remaining: 0, degraded: true };
  }
  const count = await store.incr(`rl:${key}`, windowSeconds);
  return { ok: count <= limit, remaining: Math.max(0, limit - count), degraded: store.driver === "memory" };
}

export async function claimIdempotency(organizationId: string, key?: string) {
  if (!key) return true;
  const store = await cacheStore();
  return store.setNx(`idemlock:${organizationId}:${key}`, "1", 60 * 60 * 24);
}

export async function getIdempotent<T>(organizationId: string, key?: string) {
  if (!key) return null;
  return cacheGet<T>(`idem:${organizationId}:${key}`);
}

export async function setIdempotent(organizationId: string, key: string | undefined, value: unknown) {
  if (!key) return;
  await cacheSet(`idem:${organizationId}:${key}`, value, 60 * 60 * 24);
}

export function clientKey(ip: string, email?: string) {
  return createHash("sha256").update(`${ip}:${email ?? ""}`).digest("hex");
}

export function resetCacheForTests() {
  memory.clear();
  storePromise = null;
}

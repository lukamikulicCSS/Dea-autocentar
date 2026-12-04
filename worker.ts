/**
 * Ulaz Workera: koristi OpenNext fetch handler (cijela Next.js aplikacija) i dodaje:
 *  1. keš smanjenih fotografija vozila (/_next/image) u Cloudflareu — vidi cachedImage(),
 *  2. dnevni cron koji briše istekle podatke iz upita (rokovi u lib/legal.ts).
 *     Cron poziva postojeću rutu /api/cron/ciscenje-podataka, pa logika ostaje na jednom mjestu.
 *
 * Datoteka je izuzeta iz tsc/ESLint provjere (tsconfig.json, eslint.config.mjs) jer
 * uvozi .open-next/worker.js koji nastaje tek pri Cloudflare buildu.
 */
// @ts-ignore — nastaje pri buildu (npm run preview / deploy)
import { default as handler } from "./.open-next/worker.js";

type Env = { CRON_SECRET?: string } & Record<string, unknown>;
type Ctx = { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void };

/**
 * Keš smanjenih fotografija vozila.
 *
 * Bez ovoga OpenNext za svaki prikaz fotografije ponovno preuzima ORIGINAL iz Supabase
 * Storagea (do 2400 px) i ponovno ga smanjuje — i za sličicu od 88 px. To troši Supabase
 * „Cached Egress” (Free plan: 5 GB mjesečno).
 *
 * Fotografije vozila spremaju se pod nepromjenjivim putanjama (UUID), pa je gotov rezultat
 * za istu adresu i širinu uvijek isti: sprema se u Cloudflare keš na godinu dana, a
 * preglednik ga dobiva s oznakom „immutable”. Kvaliteta je ista — keš čuva točno ono što
 * bi Next.js ionako vratio. Keš vrijedi po Cloudflareovom podatkovnom centru, pa se svaka
 * veličina iz Supabasea preuzme otprilike jednom po centru, a ne kod svakog prikaza.
 */
const IMAGE_PATH = "/_next/image";
const VEHICLE_IMAGES = "/storage/v1/object/public/vehicle-images/";
const ONE_YEAR = 31536000;

async function cachedImage(request: Request, env: Env, ctx: Ctx): Promise<Response> {
  const url = new URL(request.url);
  const src = url.searchParams.get("url") ?? "";
  const w = url.searchParams.get("w") ?? "";
  const q = url.searchParams.get("q") ?? "";

  // Samo fotografije vozila iz Supabasea; sve ostalo ide uobičajenim putem
  if (!src.includes(VEHICLE_IMAGES) || !/^\d{1,4}$/.test(w) || !/^\d{1,3}$/.test(q)) {
    return handler.fetch(request, env, ctx);
  }

  // Ključ samo s parametrima koji određuju rezultat (izlaz je uvijek WebP)
  const key = new Request(`${url.origin}${IMAGE_PATH}?url=${encodeURIComponent(src)}&w=${w}&q=${q}`, { method: "GET" });
  // @ts-ignore — Cloudflare Workers Cache API
  const cache: Cache = caches.default;

  const hit = await cache.match(key);
  if (hit) {
    const res = new Response(hit.body, hit);
    res.headers.set("X-Image-Cache", "HIT");
    return res;
  }

  const fresh: Response = await handler.fetch(request, env, ctx);
  const type = fresh.headers.get("content-type") ?? "";
  if (fresh.status !== 200 || !type.startsWith("image/")) return fresh;

  const res = new Response(fresh.body, fresh);
  res.headers.set("Cache-Control", `public, max-age=${ONE_YEAR}, immutable`);
  // Ista slika za sve preglednike (samo WebP) i bez kolačića — inače je keš ne bi spremio
  res.headers.delete("Vary");
  res.headers.delete("Set-Cookie");
  ctx.waitUntil(cache.put(key, res.clone()).catch(() => {}));
  res.headers.set("X-Image-Cache", "MISS");
  return res;
}

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    if (request.method === "GET" && new URL(request.url).pathname === IMAGE_PATH) {
      try {
        return await cachedImage(request, env, ctx);
      } catch (e) {
        // Keš nikad ne smije srušiti prikaz fotografije
        console.error("[slike] Keš nije uspio:", e);
        return handler.fetch(request, env, ctx);
      }
    }
    return handler.fetch(request, env, ctx);
  },

  async scheduled(_event: unknown, env: Env, ctx: Ctx) {
    if (!env.CRON_SECRET) {
      console.error("[čišćenje] CRON_SECRET nije postavljen — brisanje preskočeno");
      return;
    }
    const request = new Request("https://autocentardea.ba/api/cron/ciscenje-podataka", {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    });
    const response: Response = await handler.fetch(request, env, ctx);
    if (!response.ok) console.error("[čišćenje] Neuspjeh:", response.status, await response.text());
  },
};

// Durable Objects koje koristi keš (open-next.config.ts)
// @ts-ignore — nastaje pri buildu
export { DOQueueHandler, DOShardedTagCache } from "./.open-next/worker.js";

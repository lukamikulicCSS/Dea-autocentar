/**
 * Ulaz Workera: koristi OpenNext fetch handler (cijela Next.js aplikacija) i dodaje:
 *  1. fotografije vozila iz Cloudflare R2 + smanjivanje i keš u Cloudflareu — vidi vehicleImage(),
 *  2. dnevni cron koji briše istekle podatke iz upita (rokovi u lib/legal.ts).
 *     Cron poziva postojeću rutu /api/cron/ciscenje-podataka, pa logika ostaje na jednom mjestu.
 *
 * Datoteka je izuzeta iz tsc/ESLint provjere (tsconfig.json, eslint.config.mjs) jer
 * uvozi .open-next/worker.js koji nastaje tek pri Cloudflare buildu.
 */
// @ts-ignore — nastaje pri buildu (npm run preview / deploy)
import { default as handler } from "./.open-next/worker.js";
import { IMAGE_QUALITY, IMAGE_WIDTHS, variantKey } from "./lib/image-variants";

type Env = { CRON_SECRET?: string } & Record<string, unknown>;
type Ctx = { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void };

/**
 * Fotografije vozila — originali su u Cloudflare R2 (VEHICLE_IMAGES_BUCKET), ne u Supabaseu.
 *
 *  - /slike/<putanja>                         → original iz R2,
 *  - /_next/image?url=/slike/<putanja>&w=&q=  → smanjena WebP verzija. Napravi se jednom
 *    (Cloudflare Images) i trajno spremi u R2, pa se svaka kopija plaća samo jednom.
 *
 * R2 nema naplatu prometa, a rezultat se kešira u Cloudflareu na godinu dana (putanje su
 * nepromjenjive — UUID). Supabase se koristi samo jednom po fotografiji: ako datoteke još
 * nema u R2, Next.js ruta app/slike/[...path]/route.ts preuzme je iz starog Supabase
 * bucketa i spremi u R2.
 */
const IMAGE_PATH = "/_next/image";
const IMAGE_PREFIX = "/slike/";
const LEGACY_SUPABASE_PREFIX = "/storage/v1/object/public/vehicle-images/";
const STORAGE_PATH_RE = /^vehicles\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.webp$/;
const IMMUTABLE = "public, max-age=31536000, immutable";
// Širine iz ranije verzije stranice (otvorene kartice, spremljene poveznice): šalje se prva
// veća dopuštena širina, pa se slika prikaže, a ne nastaje dodatna transformacija.
const OLD_WIDTHS = new Set([88, 160, 256, 384, 828, 1080, 1600]);

type R2ObjectLike = { body: ReadableStream<Uint8Array>; httpEtag: string };
type R2BucketLike = {
  get(key: string): Promise<R2ObjectLike | null>;
  put(key: string, value: ArrayBuffer, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
};
type ImagesBinding = {
  input(stream: ReadableStream<Uint8Array>): {
    transform(options: { width?: number; fit?: "scale-down" }): ReturnType<ImagesBinding["input"]>;
    output(options: { format: "image/webp"; quality?: number }): Promise<{ response(): Response }>;
  };
};

/** Putanja u bucketu iz /slike/… adrese ili stare Supabase adrese; null ako nije fotografija vozila. */
function storageKey(src: string): string | null {
  let path: string;
  try {
    path = new URL(src, "https://x").pathname;
  } catch {
    return null;
  }
  let rest: string | null = null;
  if (path.startsWith(IMAGE_PREFIX)) rest = path.slice(IMAGE_PREFIX.length);
  else if (path.startsWith(LEGACY_SUPABASE_PREFIX)) rest = path.slice(LEGACY_SUPABASE_PREFIX.length);
  if (rest === null) return null;
  try {
    rest = decodeURIComponent(rest);
  } catch {
    return null;
  }
  return STORAGE_PATH_RE.test(rest) ? rest : null;
}

/** Original iz R2; ako ga još nema, Next.js ruta ga prebaci iz Supabasea (jednom). */
async function original(key: string, origin: string, env: Env, ctx: Ctx): Promise<Response> {
  const bucket = env.VEHICLE_IMAGES_BUCKET as R2BucketLike | undefined;
  const stored = bucket ? await bucket.get(key) : null;
  if (stored) {
    return new Response(stored.body, {
      headers: { "Content-Type": "image/webp", "Cache-Control": IMMUTABLE, ETag: stored.httpEtag },
    });
  }
  return handler.fetch(new Request(`${origin}${IMAGE_PREFIX}${key}`), env, ctx);
}

function finish(res: Response, cacheKey: Request, ctx: Ctx, cache: Cache): Response {
  if (res.status !== 200) return res;
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", IMMUTABLE);
  out.headers.set("X-Content-Type-Options", "nosniff");
  out.headers.delete("Vary");
  out.headers.delete("Set-Cookie");
  ctx.waitUntil(cache.put(cacheKey, out.clone()).catch(() => {}));
  out.headers.set("X-Image-Cache", "MISS");
  return out;
}

async function vehicleImage(request: Request, env: Env, ctx: Ctx): Promise<Response | null> {
  const url = new URL(request.url);
  // @ts-ignore — Cloudflare Workers Cache API
  const cache: Cache = caches.default;

  // 1) Original: /slike/vehicles/<id>/<id>.webp
  if (url.pathname.startsWith(IMAGE_PREFIX)) {
    const key = storageKey(url.pathname);
    if (!key) return new Response("Not found", { status: 404 });
    const cacheKey = new Request(`${url.origin}${IMAGE_PREFIX}${key}`, { method: "GET" });
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
    return finish(await original(key, url.origin, env, ctx), cacheKey, ctx, cache);
  }

  // 2) Smanjena verzija: /_next/image?url=/slike/…&w=…&q=…
  const key = storageKey(url.searchParams.get("url") ?? "");
  if (!key) return null; // nije fotografija vozila (logo, statične slike…) → Next.js
  const requested = Number(url.searchParams.get("w"));
  const w = OLD_WIDTHS.has(requested) ? IMAGE_WIDTHS.find((x) => x >= requested)! : requested;
  const q = Number(url.searchParams.get("q"));
  // Druge vrijednosti se odbijaju, da nitko ne može puniti keš i trošiti transformacije
  if (!IMAGE_WIDTHS.includes(w) || q !== IMAGE_QUALITY) return new Response("Bad request", { status: 400 });

  const cacheKey = new Request(`${url.origin}${IMAGE_PATH}?url=${encodeURIComponent(IMAGE_PREFIX + key)}&w=${w}&q=${q}`, {
    method: "GET",
  });
  const hit = await cache.match(cacheKey);
  if (hit) {
    const res = new Response(hit.body, hit);
    res.headers.set("X-Image-Cache", "HIT");
    return res;
  }

  // Kopija koja je već jednom napravljena: iz R2, bez nove (naplative) transformacije
  const bucket = env.VEHICLE_IMAGES_BUCKET as R2BucketLike | undefined;
  const copyKey = variantKey(key, w);
  const copy = bucket ? await bucket.get(copyKey) : null;
  if (copy) {
    const res = finish(new Response(copy.body, { headers: { "Content-Type": "image/webp" } }), cacheKey, ctx, cache);
    res.headers.set("X-Image-Cache", "R2");
    return res;
  }

  const src = await original(key, url.origin, env, ctx);
  if (src.status !== 200) return new Response("Not found", { status: 404 });
  const bytes = await src.arrayBuffer();

  let data: ArrayBuffer;
  try {
    const images = env.IMAGES as ImagesBinding | undefined;
    if (!images) throw new Error("IMAGES binding nije podešen");
    const result = await images
      .input(new Blob([bytes]).stream())
      .transform({ width: w, fit: "scale-down" })
      .output({ format: "image/webp", quality: q });
    const resized = result.response();
    if (!resized.ok) throw new Error(`Cloudflare Images: ${resized.status}`);
    data = await resized.arrayBuffer();
  } catch (e) {
    // Smanjivanje trenutno ne radi: bolje veća slika nego nikakva. Ne sprema se, pa se kasnije pokuša ponovno.
    console.error("[slike] Smanjivanje nije uspjelo, šaljem original:", key, w, e);
    return new Response(bytes, {
      headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=60", "X-Image-Cache": "ORIGINAL" },
    });
  }

  if (bucket) {
    ctx.waitUntil(
      bucket
        .put(copyKey, data, { httpMetadata: { contentType: "image/webp", cacheControl: IMMUTABLE } })
        .catch((e) => console.error("[slike] Kopija nije spremljena u R2:", copyKey, e)),
    );
  }
  return finish(new Response(data, { headers: { "Content-Type": "image/webp" } }), cacheKey, ctx, cache);
}

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (request.method === "GET" && (pathname === IMAGE_PATH || pathname.startsWith(IMAGE_PREFIX))) {
      try {
        const res = await vehicleImage(request, env, ctx);
        if (res) return res;
      } catch (e) {
        // Greška u obradi nikad ne smije srušiti stranicu
        console.error("[slike] Obrada nije uspjela:", e);
        return new Response("Image error", { status: 502 });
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

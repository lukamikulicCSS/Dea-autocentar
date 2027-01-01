import { IMMUTABLE, vehicleImagesBucket } from "@/lib/image-storage";
import { isVehicleStoragePath, legacySupabaseImageUrl } from "@/lib/images";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function imageResponse(body: BodyInit, etag?: string) {
  const headers = new Headers({
    "Content-Type": "image/webp",
    "Cache-Control": IMMUTABLE,
    "X-Content-Type-Options": "nosniff",
  });
  if (etag) headers.set("ETag", etag);
  return new Response(body, { status: 200, headers });
}

/**
 * Original fotografije vozila iz Cloudflare R2.
 *
 * Na produkciji ovu putanju obično poslužuje izravno worker.ts (brže, bez Next.js-a);
 * ovamo dolazi kad datoteke još nema u R2 i u lokalnom razvoju.
 *
 * Jednokratno prebacivanje: fotografija koja još nije u R2 preuzima se JEDNOM iz starog
 * Supabase bucketa i sprema u R2. Svaki sljedeći prikaz više ne troši Supabase promet.
 */
export async function GET(_request: Request, ctx: RouteContext<"/slike/[...path]">) {
  const { path } = await ctx.params;
  const key = path.map(decodeURIComponent).join("/");
  if (!isVehicleStoragePath(key)) return new Response("Not found", { status: 404 });

  const bucket = await vehicleImagesBucket();
  const stored = await bucket.get(key);
  if (stored) return imageResponse(stored.body, stored.httpEtag);

  const legacy = await fetch(legacySupabaseImageUrl(key));
  const type = legacy.headers.get("content-type") ?? "";
  if (!legacy.ok || !type.startsWith("image/")) return new Response("Not found", { status: 404 });

  const data = new Uint8Array(await legacy.arrayBuffer());
  try {
    await bucket.put(key, data, { httpMetadata: { contentType: "image/webp", cacheControl: IMMUTABLE } });
  } catch (e) {
    console.error("[slike] Prebacivanje u R2 nije uspjelo:", key, e);
  }
  return imageResponse(data);
}

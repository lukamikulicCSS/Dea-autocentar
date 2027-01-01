import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allImageKeys } from "@/lib/image-variants";
import { VEHICLE_BUCKET } from "@/lib/images";

/** Minimalni opis R2 bindinga koji koristimo (bez ovisnosti o generiranim tipovima). */
export type R2ObjectLike = {
  body: ReadableStream<Uint8Array>;
  size: number;
  httpEtag: string;
};
export type R2BucketLike = {
  get(key: string): Promise<R2ObjectLike | null>;
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream<Uint8Array>,
    options?: { httpMetadata?: { contentType?: string; cacheControl?: string } },
  ): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
};

export const IMMUTABLE = "public, max-age=31536000, immutable";

/** R2 bucket s fotografijama vozila (wrangler.jsonc → r2_buckets → VEHICLE_IMAGES_BUCKET). */
export async function vehicleImagesBucket(): Promise<R2BucketLike> {
  const { env } = await getCloudflareContext({ async: true });
  const bucket = (env as unknown as { VEHICLE_IMAGES_BUCKET?: R2BucketLike }).VEHICLE_IMAGES_BUCKET;
  if (!bucket) throw new Error("VEHICLE_IMAGES_BUCKET binding nije podešen (wrangler.jsonc → r2_buckets).");
  return bucket;
}

export async function putVehicleImage(storagePath: string, data: Uint8Array): Promise<void> {
  const bucket = await vehicleImagesBucket();
  await bucket.put(storagePath, data, { httpMetadata: { contentType: "image/webp", cacheControl: IMMUTABLE } });
}

/**
 * Briše fotografije iz R2 (original i sve smanjene kopije) i iz starog Supabase bucketa
 * (fotografije prenesene prije prelaska na R2 mogu još postojati ondje).
 * Greške se samo zapisuju u log.
 */
export async function removeVehicleImages(supabase: SupabaseClient, paths: string[]): Promise<void> {
  if (!paths.length) return;
  try {
    const bucket = await vehicleImagesBucket();
    await bucket.delete(paths.flatMap(allImageKeys));
  } catch (e) {
    console.error("[slike] Datoteke nisu obrisane iz R2:", paths.length, e);
  }
  const { error } = await supabase.storage.from(VEHICLE_BUCKET).remove(paths);
  if (error) console.error("[slike] Datoteke nisu obrisane iz Supabase storagea:", paths.length);
}

/**
 * Smanjene kopije fotografija vozila. Koriste ih worker.ts (posluživanje) i
 * lib/image-storage.ts (brisanje), zato je popis na jednom mjestu.
 *
 * VAŽNO: širine moraju odgovarati next.config.ts → images (imageSizes + deviceSizes).
 * Širina koja nije na popisu vraća grešku 400, pa se slika ne bi prikazala.
 */
export const IMAGE_WIDTHS = [320, 640, 1280, 1920];
export const IMAGE_QUALITY = 75;

/** Gdje je smanjena kopija spremljena u R2: kopije/w640-q75/vehicles/<uuid>/<uuid>.webp */
export function variantKey(storagePath: string, width: number): string {
  return `kopije/w${width}-q${IMAGE_QUALITY}/${storagePath}`;
}

/** Sve datoteke jedne fotografije u R2: original + smanjene kopije. */
export function allImageKeys(storagePath: string): string[] {
  return [storagePath, ...IMAGE_WIDTHS.map((w) => variantKey(storagePath, w))];
}

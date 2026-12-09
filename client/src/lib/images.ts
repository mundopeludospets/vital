export function parseProductImages(raw?: string | null): string[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
}

/**
 * Anexa ?w=<ancho> a imágenes locales en /uploads/ para servir miniaturas ligeras en WebP/JPEG.
 */
export function optimizeImageUrl(
  url?: string | null,
  width = 480,
  fallback = "/logo.png"
): string {
  const clean = (url || "").trim();
  if (!clean) return fallback;
  if (clean.startsWith("/uploads/") && !clean.includes("?")) {
    return `${clean}?w=${width}`;
  }
  return clean;
}

export function getPrimaryProductImage(
  raw?: string | null,
  fallback = "/logo.png",
  width?: number
): string {
  const imgs = parseProductImages(raw);
  const first = imgs[0] || fallback;
  if (width && first !== fallback) {
    return optimizeImageUrl(first, width, fallback);
  }
  return first;
}

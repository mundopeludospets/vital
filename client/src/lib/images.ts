export function parseProductImages(raw?: string | null): string[] {
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
}

export function getPrimaryProductImage(raw?: string | null, fallback = "/logo.png"): string {
  const imgs = parseProductImages(raw);
  return imgs[0] || fallback;
}

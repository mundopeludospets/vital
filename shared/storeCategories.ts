export type StorefrontCategoryOption = {
  value: string;
  slug: string;
  label: string;
  eyebrow: string;
  description: string;
  tint: string;
  iconColor: string;
};

export const VITALIA_STORE_CATEGORIES: StorefrontCategoryOption[] = [
  {
    value: "kefir_leche",
    slug: "kefir-de-leche",
    label: "Kéfir de Leche",
    eyebrow: "Probióticos vivos y cremosos",
    description: "Kéfir artesanal fermentado 24h en leche seleccionada para fortalecer tu microbiota diaria.",
    tint: "#E4F7EE",
    iconColor: "#005E31",
  },
  {
    value: "kefir_agua",
    slug: "kefir-de-agua",
    label: "Kéfir de Agua",
    eyebrow: "Hidratación probiótica ligera",
    description: "Bebida efervescente 100% libre de lácteos con cultivos de tíbicos y sabores naturales.",
    tint: "#EBF5FB",
    iconColor: "#0369A1",
  },
  {
    value: "kombucha",
    slug: "kombucha",
    label: "Kombucha",
    eyebrow: "Té fermentado antioxidante",
    description: "Infusiones orgánicas de té verde y frutos rojos fermentadas con SCOBY vivo.",
    tint: "#FDF2E9",
    iconColor: "#C93E00",
  },
  {
    value: "quesos_derivados",
    slug: "quesos-y-derivados",
    label: "Quesos y Derivados",
    eyebrow: "Lácteos funcionales y suero",
    description: "Quesos probióticos untables, labneh artesanal y suero rico en electrolitos.",
    tint: "#FEF9C3",
    iconColor: "#A16207",
  },
  {
    value: "cultivos_nodulos",
    slug: "cultivos-y-nodulos",
    label: "Cultivos y Nódulos",
    eyebrow: "Prepara en casa",
    description: "Nódulos vivos de kéfir de leche o agua y cepas iniciadoras listas para activar.",
    tint: "#F3E8FF",
    iconColor: "#7E22CE",
  },
  {
    value: "packs",
    slug: "packs",
    label: "Packs y Planes",
    eyebrow: "Ahorro semanal y mensual",
    description: "Combos familiares, planes semanales y tratamientos digestivos con descuento especial.",
    tint: "#E8F8F5",
    iconColor: "#003D20",
  },
];

export const LEGACY_STORE_CATEGORY_LABELS: Record<string, string> = {
  proteinas: "Proteínas",
  vitaminas_minerales: "Vitaminas y Minerales",
  bienestar_natural: "Bienestar Natural",
};

export const STOREFRONT_CATEGORY_LABELS: Record<string, string> = {
  ...LEGACY_STORE_CATEGORY_LABELS,
  ...Object.fromEntries(VITALIA_STORE_CATEGORIES.map((c) => [c.value, c.label])),
};

export function resolveStoreCategoryKey(slugOrKey: string): string {
  const normalized = slugOrKey.trim().toLowerCase();
  const bySlug = VITALIA_STORE_CATEGORIES.find((c) => c.slug === normalized || c.value === normalized);
  if (bySlug) return bySlug.value;
  if (normalized === "vitaminas-y-minerales") return "vitaminas_minerales";
  if (normalized === "bienestar-natural") return "bienestar_natural";
  return normalized.replace(/-/g, "_");
}

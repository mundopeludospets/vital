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

export type StoreSubcategoryOption = {
  value: string;
  label: string;
};

export const STOREFRONT_SUBCATEGORIES_BY_CATEGORY: Record<string, StoreSubcategoryOption[]> = {
  proteinas: [
    { value: "proteina_vegetal", label: "Proteína Vegetal Aislada" },
    { value: "colageno", label: "Colágeno Marino Bioactivo" },
    { value: "caseina", label: "Caseína Micelar Noche" },
    { value: "aisladas", label: "Aisladas de Alta Pureza" },
  ],
  vitaminas_minerales: [
    { value: "magnesio", label: "Magnesio (Citrato / Glicinato)" },
    { value: "vitamina_d3", label: "Vitamina D3 + K2" },
    { value: "multivitaminico", label: "Multivitamínico Esencial" },
    { value: "zinc", label: "Zinc Quelado + Cobre" },
  ],
  bienestar_natural: [
    { value: "sueno_relajacion", label: "Sueño Profundo y Relajación" },
    { value: "digestion", label: "Salud Digestiva y Probióticos" },
    { value: "inmunidad", label: "Inmunidad y Defensas" },
    { value: "adaptogenos", label: "Adaptógenos y Nootrópicos" },
  ],
  packs: [
    { value: "pack_energia", label: "Pack Vitalidad & Energía" },
    { value: "pack_inmunidad", label: "Pack Inmunidad Blindada" },
    { value: "pack_digestivo", label: "Pack Digestivo / Gástrico" },
    { value: "pack_sueno_estres", label: "Pack Sueño y Control del Estrés" },
    { value: "pack_belleza", label: "Pack Belleza Celular & Piel" },
    { value: "cura_30_dias", label: "Cura Intensiva de 30 Días" },
    { value: "cura_90_dias", label: "Tratamiento de 90 Días" },
  ],
};

export const POPULAR_STORE_TAGS = [
  { id: "apto_vegano", label: "Apto Vegano" },
  { id: "sin_gluten", label: "Sin Gluten" },
  { id: "organico", label: "Orgánico" },
  { id: "mas_vendido", label: "Más Vendido" },
  { id: "inmunidad", label: "Inmunidad" },
  { id: "energia", label: "Energía" },
  { id: "enfoque", label: "Enfoque / Memoria" },
  { id: "digestion", label: "Salud Digestiva" },
  { id: "combo", label: "Combo / Pack" },
  { id: "nuevo", label: "Nuevo Lanzamiento" },
] as const;

export type PackComponentItem = {
  productId: number;
  quantity: number;
};

/**
 * Parsea de forma segura el campo JSON de componentes de un Pack/Tratamiento.
 */
export function parsePackItems(raw?: string | null): PackComponentItem[] {
  if (!raw || typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item: any) => ({
        productId: Number(item?.productId || 0),
        quantity: Math.max(1, Math.round(Number(item?.quantity || 1))),
      }))
      .filter((item) => Number.isFinite(item.productId) && item.productId > 0);
  } catch {
    return [];
  }
}

/**
 * Calcula cuántos packs completos pueden armarse con el stock actual de sus componentes.
 */
export function computePackStock(
  packItems: PackComponentItem[],
  stockByProductId: Record<number, number>
): number {
  if (packItems.length === 0) return 0;
  let minPacks = Infinity;
  for (const item of packItems) {
    const available = Math.max(0, Number(stockByProductId[item.productId] || 0));
    const possible = Math.floor(available / Math.max(1, item.quantity));
    if (possible < minPacks) minPacks = possible;
  }
  return Number.isFinite(minPacks) ? Math.max(0, minPacks) : 0;
}

/**
 * Detecta si el nombre del producto sugiere que es un Pack, Combo o Tratamiento.
 */
export function detectPackFromName(name: string): {
  isPackLikely: boolean;
  suggestedSubcategory: string;
} {
  const lower = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const isPackLikely = /\b(pack|combo|kit|tratamiento|cura|duo|trio)\b/.test(lower);
  if (!isPackLikely) {
    return { isPackLikely: false, suggestedSubcategory: "" };
  }

  if (/\b90\s*dias|\b3\s*meses/.test(lower)) {
    return { isPackLikely: true, suggestedSubcategory: "cura_90_dias" };
  }
  if (/\b30\s*dias|\b1\s*mes/.test(lower)) {
    return { isPackLikely: true, suggestedSubcategory: "cura_30_dias" };
  }
  if (/gastri|digest|estom|flora|microbiota|colon/.test(lower)) {
    return { isPackLikely: true, suggestedSubcategory: "pack_digestivo" };
  }
  if (/sueno|dormir|estres|ansiedad|relaj|calma/.test(lower)) {
    return { isPackLikely: true, suggestedSubcategory: "pack_sueno_estres" };
  }
  if (/inmun|defens/.test(lower)) {
    return { isPackLikely: true, suggestedSubcategory: "pack_inmunidad" };
  }
  if (/belleza|piel|colagen/.test(lower)) {
    return { isPackLikely: true, suggestedSubcategory: "pack_belleza" };
  }
  return { isPackLikely: true, suggestedSubcategory: "pack_energia" };
}

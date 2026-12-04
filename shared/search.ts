import {
  analyzeStoreQuery,
  evaluateClinicalProductMatch,
  normalizeClinicalText,
} from "./recommendations";

export type SearchableProduct = {
  id?: number;
  name?: string | null;
  code?: string | null;
  description?: string | null;
  benefits?: string | null;
  nutritionalInfo?: string | null;
  storefrontCategory?: string | null;
  storefrontSubcategory?: string | null;
  tags?: string | null;
  symptoms?: string | null;
};

/**
 * Normaliza texto para búsquedas insensibles a mayúsculas y tildes/diacríticos.
 */
export function normalizeSearchText(value: string): string {
  return normalizeClinicalText(value);
}

/**
 * Calcula un puntaje de relevancia combinando coincidencia textual exacta/por prefijo
 * y afinidad clínica por síntomas o necesidades (ej. "gastritis", "insomnio", "estrés").
 */
export function scoreProductSearchMatch(
  product: SearchableProduct,
  rawQuery: string,
  componentProducts: SearchableProduct[] = []
): number {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) return 0;

  const tokens = normQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;

  let textScore = 0;
  const normName = normalizeSearchText(product.name || "");
  const nameWords = normName.split(/[^a-z0-9]+/).filter(Boolean);

  if (normName.startsWith(normQuery)) {
    textScore = 100;
  } else if (nameWords.some((word) => word.startsWith(normQuery))) {
    textScore = 80;
  } else if (
    tokens.every((token) => nameWords.some((word) => word.startsWith(token)))
  ) {
    textScore = 70;
  } else if (normName.includes(normQuery)) {
    textScore = 55;
  } else if (tokens.every((token) => normName.includes(token))) {
    textScore = 45;
  } else {
    const normCategory = normalizeSearchText(
      [
        product.storefrontCategory,
        product.storefrontSubcategory,
        product.tags,
        product.symptoms,
        product.code,
      ]
        .filter(Boolean)
        .join(" ")
    );

    if (normQuery.length < 2) {
      const catWords = normCategory.split(/[^a-z0-9]+/).filter(Boolean);
      textScore = catWords.some((w) => w.startsWith(normQuery)) ? 30 : 0;
    } else {
      const metaCombined = `${normName} ${normCategory}`;
      if (tokens.every((token) => metaCombined.includes(token))) {
        textScore = 30;
      } else {
        const componentText = componentProducts
          .map((c) => `${c.name || ""} ${c.benefits || ""} ${c.symptoms || ""}`)
          .join(" ");
        const normFull = normalizeSearchText(
          [metaCombined, product.benefits, product.description, componentText]
            .filter(Boolean)
            .join(" ")
        );
        if (tokens.every((token) => normFull.includes(token))) {
          textScore = 15;
        }
      }
    }
  }

  // Capa semántica por síntoma o necesidad de salud (ej. "gastritis", "dormir", "memoria")
  const analysis = analyzeStoreQuery(rawQuery);
  const clinical = evaluateClinicalProductMatch(
    product,
    analysis,
    componentProducts
  );

  // Si hubo coincidencia por nombre directo, suma afinidad clínica como desempate;
  // si no apareció literal en el texto (ej. "gastritis"), usa el puntaje clínico ponderado.
  if (textScore > 0) {
    return textScore + Math.round(clinical.score * 0.4);
  }
  return clinical.score;
}

/**
 * Devuelve una explicación breve del motivo de recomendación para mostrar en la UI.
 */
export function explainProductSearchMatch(
  product: SearchableProduct,
  rawQuery: string,
  componentProducts: SearchableProduct[] = []
): string | null {
  const analysis = analyzeStoreQuery(rawQuery);
  if (!analysis.isHealthQuery) return null;
  return evaluateClinicalProductMatch(product, analysis, componentProducts).reason;
}

/**
 * Encuentra rangos [start, end] sobre `text` original correspondientes a los tokens de `query`
 * para resaltar coincidencias sin perder tildes ni mayúsculas.
 */
export function findHighlightRanges(
  text: string,
  rawQuery: string
): Array<[number, number]> {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery || !text) return [];

  const tokens = Array.from(new Set(normQuery.split(/\s+/).filter(Boolean))).sort(
    (a, b) => b.length - a.length
  );
  if (tokens.length === 0) return [];

  const chars = Array.from(text);
  const charNorms: string[] = [];
  const charStarts: number[] = [];

  let offset = 0;
  for (const ch of chars) {
    const normCh = ch
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    charStarts.push(offset);
    charNorms.push(normCh.length === 1 ? normCh : normCh.charAt(0) || " ");
    offset += ch.length;
  }

  const normStr = charNorms.join("");
  const rawRanges: Array<[number, number]> = [];

  for (const token of tokens) {
    let searchFrom = 0;
    while (searchFrom < normStr.length) {
      const idx = normStr.indexOf(token, searchFrom);
      if (idx === -1) break;
      const start = charStarts[idx];
      const endCharIdx = idx + token.length;
      const end =
        endCharIdx < charStarts.length ? charStarts[endCharIdx] : text.length;
      rawRanges.push([start, end]);
      searchFrom = idx + token.length;
    }
  }

  if (rawRanges.length === 0) return [];

  rawRanges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [rawRanges[0]];
  for (let i = 1; i < rawRanges.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = rawRanges[i];
    if (curr[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], curr[1]);
    } else {
      merged.push(curr);
    }
  }

  return merged;
}

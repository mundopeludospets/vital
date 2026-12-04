export type SearchableProduct = {
  name?: string | null;
  code?: string | null;
  description?: string | null;
  benefits?: string | null;
  storefrontCategory?: string | null;
  storefrontSubcategory?: string | null;
  tags?: string | null;
};

/**
 * Normaliza texto para búsquedas insensibles a mayúsculas y tildes/diacríticos.
 */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

/**
 * Calcula un puntaje de relevancia (>= 0) para ordenar resultados tipo Google.
 * Retorna 0 cuando el producto no coincide con la consulta.
 */
export function scoreProductSearchMatch(
  product: SearchableProduct,
  rawQuery: string
): number {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) return 0;

  const tokens = normQuery.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;

  const normName = normalizeSearchText(product.name || "");
  const nameWords = normName.split(/[^a-z0-9]+/).filter(Boolean);

  if (normName.startsWith(normQuery)) {
    return 100;
  }

  if (nameWords.some((word) => word.startsWith(normQuery))) {
    return 80;
  }

  const allTokensMatchWordPrefix = tokens.every((token) =>
    nameWords.some((word) => word.startsWith(token))
  );
  if (allTokensMatchWordPrefix) {
    return 70;
  }

  if (normName.includes(normQuery)) {
    return 55;
  }

  const allTokensInName = tokens.every((token) => normName.includes(token));
  if (allTokensInName) {
    return 45;
  }

  const normCategory = normalizeSearchText(
    [
      product.storefrontCategory,
      product.storefrontSubcategory,
      product.tags,
      product.code,
    ]
      .filter(Boolean)
      .join(" ")
  );

  // Para consultas de 1 solo carácter evitamos ruido en descripciones largas
  if (normQuery.length < 2) {
    const catWords = normCategory.split(/[^a-z0-9]+/).filter(Boolean);
    return catWords.some((w) => w.startsWith(normQuery)) ? 30 : 0;
  }

  const metaCombined = `${normName} ${normCategory}`;
  if (tokens.every((token) => metaCombined.includes(token))) {
    return 30;
  }

  const normFull = normalizeSearchText(
    [metaCombined, product.benefits, product.description]
      .filter(Boolean)
      .join(" ")
  );

  if (tokens.every((token) => normFull.includes(token))) {
    return 15;
  }

  return 0;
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

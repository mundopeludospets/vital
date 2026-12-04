import { describe, expect, it } from "vitest";
import {
  explainProductSearchMatch,
  findHighlightRanges,
  normalizeSearchText,
  scoreProductSearchMatch,
} from "../../shared/search";
import {
  analyzeStoreQuery,
  suggestSymptomsForProduct,
} from "../../shared/recommendations";
import {
  computePackStock,
  detectPackFromName,
  parsePackItems,
} from "../../shared/storeCategories";

describe("storefront Google-style search, symptoms & packs", () => {
  const aloe = {
    id: 5,
    name: "Aloe vera 1 litro",
    storefrontCategory: "bienestar_natural",
    description: "Aloe vera natural para bienestar digestivo",
    benefits: "Alivia acidez estomacal, protege mucosa gástrica",
    symptoms: "gastritis,digestion",
  };

  const kefirAgua = {
    id: 6,
    name: "Kefir de agua sabor piña",
    storefrontCategory: "bienestar_natural",
    description: "Bebida probiótica refrescante sin lácteos",
    benefits: "Equilibrio microbiota intestinal y bienestar digestivo",
    symptoms: "gastritis,digestion,inmunidad",
  };

  const kefirLeche = {
    id: 2,
    name: "Kefir de leche sabor frutilla",
    storefrontCategory: "bienestar_natural",
    description: "Bebida láctea fermentada probiótica",
    benefits: "Microbiota intestinal",
  };

  const ashwagandha = {
    id: 7,
    name: "Ashwagandha KSM-66® 600 mg – Organic India (60 cápsulas)",
    storefrontCategory: "bienestar_natural",
    storefrontSubcategory: "adaptogenos",
    description: "Calma mental y manejo del estrés y cortisol",
    symptoms: "estres_ansiedad,sueno_descanso,energia_fatiga",
  };

  const magnesio = {
    id: 8,
    name: "NeuroRelax Glicinato de Magnesio + Complejo B (60 cápsulas)",
    storefrontCategory: "vitaminas_minerales",
    storefrontSubcategory: "magnesio",
    benefits: "Mejora el sueño, relajación muscular y memoria",
    symptoms: "sueno_descanso,estres_ansiedad,energia_fatiga",
  };

  const melena = {
    id: 9,
    name: "Hongo Melena de León – Bio Chemicals (90 cápsulas de 500 mg)",
    storefrontCategory: "bienestar_natural",
    storefrontSubcategory: "adaptogenos",
    description: "Extracto de Melena de León con beta-glucanos y polisacáridos",
    symptoms: "memoria_enfoque,inmunidad,gastritis",
  };

  const sampleProducts = [aloe, kefirAgua, kefirLeche, ashwagandha, magnesio, melena];

  it("normalizes accents and case consistently", () => {
    expect(normalizeSearchText("Hongo Melena de León")).toBe("hongo melena de leon");
    expect(normalizeSearchText("Piña")).toBe("pina");
  });

  it('ranks "Hongo Melena de León" first for query "me"', () => {
    const ranked = sampleProducts
      .map((p) => ({ name: p.name, score: scoreProductSearchMatch(p, "me") }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    expect(ranked[0]?.name).toContain("Melena de León");
    expect(ranked[0]?.score).toBeGreaterThan(ranked[1]?.score ?? 0);
  });

  it('matches symptom query "gastritis" prioritizing Aloe Vera and Kéfir de Agua', () => {
    const analysis = analyzeStoreQuery("gastritis");
    expect(analysis.isHealthQuery).toBe(true);
    expect(analysis.matchedIntents[0]?.id).toBe("gastritis");

    const ranked = sampleProducts
      .map((p) => ({
        name: p.name,
        score: scoreProductSearchMatch(p, "gastritis"),
        reason: explainProductSearchMatch(p, "gastritis"),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    expect(ranked[0]?.name).toBe("Aloe vera 1 litro");
    expect(ranked[0]?.reason).toBeTruthy();
    const waterIdx = ranked.findIndex((r) => r.name.includes("agua"));
    const milkIdx = ranked.findIndex((r) => r.name.includes("leche"));
    expect(waterIdx).toBeGreaterThanOrEqual(0);
    if (milkIdx >= 0) {
      expect(waterIdx).toBeLessThan(milkIdx);
    }
  });

  it("handles multi-intent natural query 'gastritis y no puedo dormir'", () => {
    const analysis = analyzeStoreQuery("gastritis y no puedo dormir");
    const ids = analysis.matchedIntents.map((m) => m.id);
    expect(ids).toContain("gastritis");
    expect(ids).toContain("sueno_descanso");

    expect(scoreProductSearchMatch(aloe, "gastritis y no puedo dormir")).toBeGreaterThan(0);
    expect(scoreProductSearchMatch(magnesio, "gastritis y no puedo dormir")).toBeGreaterThan(0);
  });

  it("propagates component matches to Pack products and computes pack stock", () => {
    const packDigestivo = {
      id: 99,
      name: "Pack Bienestar Gástrico",
      storefrontCategory: "packs",
      storefrontSubcategory: "pack_digestivo",
      tags: "combo",
    };

    const score = scoreProductSearchMatch(packDigestivo, "gastritis", [aloe, kefirAgua]);
    expect(score).toBeGreaterThan(100);
    expect(explainProductSearchMatch(packDigestivo, "gastritis", [aloe, kefirAgua])).toContain("Pack");

    const parsed = parsePackItems(JSON.stringify([{ productId: 5, quantity: 1 }, { productId: 6, quantity: 2 }]));
    expect(computePackStock(parsed, { 5: 10, 6: 7 })).toBe(3);
  });

  it("detects Pack/Treatment names and suggests symptoms automatically", () => {
    const det = detectPackFromName("Pack Tratamiento 30 días Gastritis");
    expect(det.isPackLikely).toBe(true);
    expect(det.suggestedSubcategory).toBe("cura_30_dias");

    const suggested = suggestSymptomsForProduct(magnesio);
    expect(suggested).toContain("sueno_descanso");
  });

  it("computes accurate highlight ranges without breaking accents", () => {
    const title = "Hongo Melena de León";
    const ranges = findHighlightRanges(title, "me leon");
    const highlighted = ranges.map(([s, e]) => title.slice(s, e));
    expect(highlighted).toEqual(["Me", "León"]);
  });
});

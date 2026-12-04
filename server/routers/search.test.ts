import { describe, expect, it } from "vitest";
import {
  findHighlightRanges,
  normalizeSearchText,
  scoreProductSearchMatch,
} from "../../shared/search";

describe("storefront Google-style search helpers", () => {
  const sampleProducts = [
    {
      id: 6,
      name: "Kefir de agua sabor piña",
      storefrontCategory: "bienestar_natural",
      description: "Bebida probiótica refrescante",
    },
    {
      id: 7,
      name: "Ashwagandha KSM-66® 600 mg – Organic India (60 cápsulas)",
      storefrontCategory: "bienestar_natural",
      storefrontSubcategory: "adaptogenos",
      description: "Calma mental y manejo del estrés",
    },
    {
      id: 8,
      name: "NeuroRelax Glicinato de Magnesio + Complejo B (60 cápsulas)",
      storefrontCategory: "vitaminas_minerales",
      storefrontSubcategory: "magnesio",
      benefits: "Apoya la función cerebral y memoria",
    },
    {
      id: 9,
      name: "Hongo Melena de León – Bio Chemicals (90 cápsulas de 500 mg)",
      storefrontCategory: "bienestar_natural",
      storefrontSubcategory: "adaptogenos",
      description: "Extracto de Melena de León con beta-glucanos",
    },
  ];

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

  it("matches multi-word and accentless queries like 'melena leon' and 'magne'", () => {
    expect(scoreProductSearchMatch(sampleProducts[3], "melena leon")).toBeGreaterThan(0);
    expect(scoreProductSearchMatch(sampleProducts[2], "magne")).toBeGreaterThan(0);
    expect(scoreProductSearchMatch(sampleProducts[0], "pina")).toBeGreaterThan(0);
  });

  it("computes accurate highlight ranges without breaking accents", () => {
    const title = "Hongo Melena de León";
    const ranges = findHighlightRanges(title, "me leon");
    const highlighted = ranges.map(([s, e]) => title.slice(s, e));
    expect(highlighted).toEqual(["Me", "León"]);
  });
});

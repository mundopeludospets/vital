export type SymptomId =
  | "gastritis"
  | "digestion"
  | "sueno_descanso"
  | "estres_ansiedad"
  | "memoria_enfoque"
  | "energia_fatiga"
  | "inmunidad";

export type HealthSymptomDefinition = {
  id: SymptomId;
  label: string;
  shortLabel: string;
  queryTriggers: string[];
  activeKeywords: Array<{ term: string; weight: number; reason: string }>;
  cautionKeywords?: Array<{ term: string; penalty: number }>;
  advisoryNote: string;
};

/**
 * Normaliza texto a minúsculas sin tildes para análisis clínico y búsqueda.
 */
export function normalizeClinicalText(value: string): string {
  return (value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export const HEALTH_SYMPTOMS: HealthSymptomDefinition[] = [
  {
    id: "gastritis",
    label: "Gastritis / Acidez / Reflujo",
    shortLabel: "Gastritis y Mucosa Gástrica",
    queryTriggers: [
      "gastritis",
      "acidez",
      "ardor",
      "reflujo",
      "ulcera",
      "ulceras",
      "estomago",
      "gastrico",
      "gastrica",
      "mucosa",
      "helicobacter",
      "agruras",
    ],
    activeKeywords: [
      { term: "aloe vera", weight: 70, reason: "Protector de mucosa gástrica" },
      { term: "mucosa", weight: 55, reason: "Calma y protege la mucosa" },
      { term: "acidez", weight: 55, reason: "Alivio de acidez estomacal" },
      { term: "ulcera", weight: 50, reason: "Apoyo regenerador gástrico" },
      { term: "kefir de agua", weight: 48, reason: "Probiótico ligero sin lácteos" },
      { term: "melena de leon", weight: 40, reason: "Apoyo eje intestino-cerebro y mucosa" },
      { term: "hericium", weight: 40, reason: "Apoyo regenerador de mucosa" },
      { term: "probiotico", weight: 25, reason: "Equilibrio de flora intestinal" },
      { term: "microbiota", weight: 22, reason: "Bienestar digestivo" },
      { term: "glicinato de magnesio", weight: 18, reason: "Magnesio suave con el estómago" },
    ],
    cautionKeywords: [
      { term: "kefir de leche", penalty: 18 },
      { term: "kefir leche", penalty: 18 },
      { term: "lacteo", penalty: 10 },
    ],
    advisoryNote:
      "Orientación nutricional: en gastritis o acidez se priorizan protectores de mucosa (como Aloe Vera) y probióticos sin lácteos (Kéfir de Agua). En dolor agudo, úlcera activa o toma de medicación consulta con tu médico.",
  },
  {
    id: "digestion",
    label: "Digestión / Microbiota / Colon",
    shortLabel: "Salud Digestiva y Microbiota",
    queryTriggers: [
      "digestion",
      "digestivo",
      "digestiva",
      "colon",
      "hinchazon",
      "gases",
      "estrenimiento",
      "microbiota",
      "flora",
      "probiotico",
      "probioticos",
      "intestino",
      "intestinal",
      "diarrea",
    ],
    activeKeywords: [
      { term: "kefir de agua", weight: 65, reason: "Probiótico vivo ligero" },
      { term: "kefir", weight: 58, reason: "Probióticos vivos para microbiota" },
      { term: "aloe vera", weight: 58, reason: "Regula la digestión y desinflama" },
      { term: "microbiota", weight: 45, reason: "Equilibrio de flora intestinal" },
      { term: "probiotico", weight: 45, reason: "Cultivos vivos digestivos" },
      { term: "melena de leon", weight: 28, reason: "Apoyo eje intestino-cerebro" },
    ],
    advisoryNote:
      "Orientación nutricional: los probióticos vivos y extractos mucilaginosos ayudan a equilibrar la microbiota y el tránsito intestinal.",
  },
  {
    id: "sueno_descanso",
    label: "Sueño / Insomnio / Relajación",
    shortLabel: "Sueño Reparador y Relajación",
    queryTriggers: [
      "sueno",
      "insomnio",
      "dormir",
      "descanso",
      "despertar",
      "nocturno",
      "noche",
      "relajacion",
      "relajar",
    ],
    activeKeywords: [
      { term: "glicinato de magnesio", weight: 70, reason: "Magnesio quelado + glicina para el sueño" },
      { term: "neurorelax", weight: 68, reason: "Fórmula nocturna relajante" },
      { term: "glicina", weight: 50, reason: "Favorece descanso profundo" },
      { term: "ashwagandha", weight: 55, reason: "Reduce cortisol y calma mental" },
      { term: "relajacion", weight: 40, reason: "Apoyo relajación neuromuscular" },
      { term: "sueno", weight: 40, reason: "Mejora la calidad del sueño" },
    ],
    advisoryNote:
      "Orientación nutricional: el Glicinato de Magnesio por la noche junto con adaptógenos reguladores de cortisol favorece un descanso profundo.",
  },
  {
    id: "estres_ansiedad",
    label: "Estrés / Ansiedad / Cortisol",
    shortLabel: "Control de Estrés y Ansiedad",
    queryTriggers: [
      "estres",
      "ansiedad",
      "nervios",
      "nervioso",
      "cortisol",
      "calma",
      "tension",
      "depresion",
      "agobio",
    ],
    activeKeywords: [
      { term: "ashwagandha", weight: 72, reason: "Adaptógeno clínico contra estrés y cortisol" },
      { term: "ksm-66", weight: 65, reason: "Extracto estandarizado 5% withanólidos" },
      { term: "glicinato de magnesio", weight: 62, reason: "Calma el sistema nervioso" },
      { term: "neurorelax", weight: 60, reason: "Relajación y reducción de estrés" },
      { term: "melena de leon", weight: 38, reason: "Salud nerviosa y bienestar mental" },
    ],
    advisoryNote:
      "Orientación fitoterapéutica: los adaptógenos (Ashwagandha KSM-66) y el magnesio quelado ayudan a modular el estrés diario. Si tomas ansiolíticos o medicación tiroidea consulta a tu médico.",
  },
  {
    id: "memoria_enfoque",
    label: "Memoria / Concentración / Enfoque",
    shortLabel: "Función Cerebral y Enfoque",
    queryTriggers: [
      "memoria",
      "concentracion",
      "enfoque",
      "cerebro",
      "cerebral",
      "cognitivo",
      "cognitiva",
      "estudio",
      "estudiar",
      "nootropico",
      "mente",
      "mental",
      "niebla",
    ],
    activeKeywords: [
      { term: "melena de leon", weight: 75, reason: "Nootrópico natural para memoria y enfoque" },
      { term: "hericium", weight: 65, reason: "Apoyo neurocognitivo" },
      { term: "neurorelax", weight: 52, reason: "Magnesio + B1/B6/B12 para memoria" },
      { term: "ashwagandha", weight: 42, reason: "Concentración y claridad mental" },
    ],
    advisoryNote:
      "Orientación nutricional: el extracto de Melena de León con beta-glucanos y las vitaminas neurotrópicas del Complejo B respaldan la memoria y atención.",
  },
  {
    id: "energia_fatiga",
    label: "Energía / Fatiga / Músculos",
    shortLabel: "Energía Celular y Músculos",
    queryTriggers: [
      "energia",
      "fatiga",
      "cansancio",
      "cansado",
      "agotamiento",
      "rendimiento",
      "calambre",
      "calambres",
      "musculo",
      "muscular",
      "fuerza",
      "vitalidad",
    ],
    activeKeywords: [
      { term: "complejo b", weight: 65, reason: "Complejo B para energía y menos fatiga" },
      { term: "glicinato de magnesio", weight: 62, reason: "Función muscular y energética" },
      { term: "ashwagandha", weight: 60, reason: "Rendimiento diario y masa muscular" },
      { term: "kefir", weight: 28, reason: "Hidratación y vitalidad diaria" },
    ],
    advisoryNote:
      "Orientación nutricional: el Complejo B (B1, B6, B12), el Magnesio biodisponible y la Ashwagandha apoyan el metabolismo energético y reducen la fatiga.",
  },
  {
    id: "inmunidad",
    label: "Inmunidad / Defensas",
    shortLabel: "Refuerzo Inmunológico",
    queryTriggers: [
      "inmunidad",
      "inmune",
      "inmunologico",
      "defensas",
      "resfrio",
      "gripe",
      "virus",
      "bacterias",
    ],
    activeKeywords: [
      { term: "beta-glucanos", weight: 70, reason: "Beta-glucanos inmunomoduladores" },
      { term: "melena de leon", weight: 68, reason: "300 mg polisacáridos + beta-glucanos" },
      { term: "kefir", weight: 48, reason: "Probióticos que fortalecen defensas" },
      { term: "ashwagandha", weight: 42, reason: "Resiliencia inmune y adaptógena" },
      { term: "aloe vera", weight: 32, reason: "Polisacáridos de apoyo inmune" },
    ],
    advisoryNote:
      "Orientación nutricional: el 70% de la inmunidad reside en el intestino; combinar beta-glucanos y probióticos vivos fortalece las defensas naturales.",
  },
];

export type ClinicalProductCandidate = {
  id?: number;
  name?: string | null;
  description?: string | null;
  benefits?: string | null;
  nutritionalInfo?: string | null;
  tags?: string | null;
  symptoms?: string | null;
  storefrontCategory?: string | null;
  storefrontSubcategory?: string | null;
};

export type QueryIntentAnalysis = {
  matchedIntents: HealthSymptomDefinition[];
  isHealthQuery: boolean;
  primaryGuidance: string | null;
  whatsappTopic: string | null;
};

/**
 * Analiza una consulta del usuario para detectar uno o varios síntomas/objetivos de salud.
 */
export function analyzeStoreQuery(rawQuery: string): QueryIntentAnalysis {
  const norm = normalizeClinicalText(rawQuery);
  if (!norm || norm.length < 3) {
    return {
      matchedIntents: [],
      isHealthQuery: false,
      primaryGuidance: null,
      whatsappTopic: null,
    };
  }

  const words = norm.split(/[^a-z0-9]+/).filter(Boolean);
  const matched: HealthSymptomDefinition[] = [];

  for (const def of HEALTH_SYMPTOMS) {
    const hits = def.queryTriggers.some((trigger) => {
      if (trigger.includes(" ")) {
        return norm.includes(trigger);
      }
      return words.some(
        (w) =>
          w === trigger ||
          (w.length >= 4 && trigger.startsWith(w)) ||
          (trigger.length >= 5 && w.startsWith(trigger))
      );
    });
    if (hits) {
      matched.push(def);
    }
  }

  return {
    matchedIntents: matched,
    isHealthQuery: matched.length > 0,
    primaryGuidance: matched[0]?.advisoryNote || null,
    whatsappTopic:
      matched.length > 0 ? matched.map((m) => m.shortLabel).join(" + ") : null,
  };
}

/**
 * Evalúa afinidad clínica entre un producto y los síntomas/intenciones detectados.
 */
export function evaluateClinicalProductMatch(
  product: ClinicalProductCandidate,
  analysis: QueryIntentAnalysis,
  componentProducts: ClinicalProductCandidate[] = []
): { score: number; reason: string | null } {
  if (!analysis.isHealthQuery || analysis.matchedIntents.length === 0) {
    return { score: 0, reason: null };
  }

  const productSymptoms = normalizeClinicalText(product.symptoms || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const fullText = normalizeClinicalText(
    [
      product.name,
      product.description,
      product.benefits,
      product.nutritionalInfo,
      product.tags,
      product.storefrontSubcategory,
    ]
      .filter(Boolean)
      .join(" ")
  );

  let totalScore = 0;
  let bestReason: string | null = null;
  let bestReasonWeight = 0;

  for (const intent of analysis.matchedIntents) {
    let intentScore = 0;

    // 1. Etiqueta clínica explícita guardada en BD (máxima prioridad)
    if (productSymptoms.includes(intent.id)) {
      intentScore += 90;
      if (90 > bestReasonWeight) {
        bestReasonWeight = 90;
        bestReason = `Indicado para ${intent.shortLabel.toLowerCase()}`;
      }
    }

    // 2. Coincidencia por principios activos / palabras clave clínicas
    for (const kw of intent.activeKeywords) {
      if (fullText.includes(kw.term)) {
        intentScore += kw.weight;
        if (kw.weight >= bestReasonWeight) {
          bestReasonWeight = kw.weight;
          bestReason = kw.reason;
        }
      }
    }

    // 3. Coincidencia heredada desde los componentes de un Pack/Tratamiento
    if (componentProducts.length > 0) {
      let componentHits = 0;
      for (const comp of componentProducts) {
        const compRes = evaluateClinicalProductMatch(comp, {
          ...analysis,
          matchedIntents: [intent],
        });
        if (compRes.score > 0) {
          componentHits += 1;
          intentScore += Math.round(compRes.score * 0.65);
        }
      }
      if (componentHits > 0 && product.storefrontCategory === "packs") {
        // Bonus de Pack cuando combina activos relevantes para el síntoma
        intentScore += 20;
        if (85 > bestReasonWeight) {
          bestReasonWeight = 85;
          bestReason = `Pack con ${componentHits} ${componentHits === 1 ? "producto afín" : "productos afines"}`;
        }
      }
    }

    // 4. Penalizaciones suaves clínicas (ej. lácteos en gastritis aguda)
    if (intent.cautionKeywords && intentScore > 0) {
      for (const caution of intent.cautionKeywords) {
        if (fullText.includes(caution.term)) {
          intentScore = Math.max(10, intentScore - caution.penalty);
        }
      }
    }

    totalScore += intentScore;
  }

  return { score: totalScore, reason: totalScore > 0 ? bestReason : null };
}

/**
 * Sugiere automáticamente IDs de síntomas clínicos a partir del nombre, beneficios y descripción de un producto.
 */
export function suggestSymptomsForProduct(
  product: ClinicalProductCandidate
): SymptomId[] {
  const fullText = normalizeClinicalText(
    [product.name, product.description, product.benefits, product.tags]
      .filter(Boolean)
      .join(" ")
  );
  if (!fullText) return [];

  const suggested: SymptomId[] = [];
  for (const def of HEALTH_SYMPTOMS) {
    const hasCaution = (def.cautionKeywords || []).some((c) =>
      fullText.includes(c.term)
    );
    if (hasCaution) continue;

    const matchCount = def.activeKeywords.reduce(
      (acc, kw) => (fullText.includes(kw.term) ? acc + kw.weight : acc),
      0
    );
    const triggerHit = def.queryTriggers.some((t) => fullText.includes(t));
    if (matchCount >= 35 || triggerHit) {
      suggested.push(def.id);
    }
  }
  return suggested;
}

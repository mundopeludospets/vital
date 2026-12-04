import React, { useMemo, useState } from "react";
import {
  Globe,
  Sparkles,
  Tag,
  PackagePlus,
  Trash2,
  Wand2,
  Stethoscope,
  Percent,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { trpc } from "@/lib/trpc";
import { formatCurrency } from "@/lib/currency";
import {
  POPULAR_STORE_TAGS,
  STOREFRONT_SUBCATEGORIES_BY_CATEGORY,
  PackComponentItem,
  computePackStock,
  detectPackFromName,
} from "@shared/storeCategories";
import {
  HEALTH_SYMPTOMS,
  SymptomId,
  suggestSymptomsForProduct,
} from "@shared/recommendations";

export type StorefrontFormValues = {
  storefrontCategory: string;
  storefrontSubcategory: string;
  description: string;
  benefits: string;
  nutritionalInfo: string;
  isFeatured: number;
  tags: string[];
  symptoms: string[];
  packItems: PackComponentItem[];
};

interface ProductStorefrontSectionProps extends StorefrontFormValues {
  productId?: number;
  productName: string;
  idPrefix?: string;
  onChange: (patch: Partial<StorefrontFormValues>) => void;
  onApplyPackPricing?: (salePriceBs: string, discountPriceBs: string) => void;
}

const STOREFRONT_CATEGORY_OPTIONS = [
  { value: "none", label: "No mostrar en Tienda Online (Solo Inventario Interno)" },
  { value: "proteinas", label: "Proteínas" },
  { value: "vitaminas_minerales", label: "Vitaminas y Minerales" },
  { value: "bienestar_natural", label: "Bienestar Natural" },
  { value: "packs", label: "Packs y Tratamientos" },
];

export function ProductStorefrontSection({
  productId,
  productName,
  idPrefix = "add",
  storefrontCategory,
  storefrontSubcategory,
  description,
  benefits,
  nutritionalInfo,
  isFeatured,
  tags,
  symptoms,
  packItems,
  onChange,
  onApplyPackPricing,
}: ProductStorefrontSectionProps) {
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>("");
  const [customSubcategoryMode, setCustomSubcategoryMode] = useState(false);

  const { data: inventoryProducts } = trpc.inventory.getProductsWithStock.useQuery(
    undefined,
    { enabled: storefrontCategory === "packs" }
  );

  const packDetection = useMemo(
    () => detectPackFromName(productName),
    [productName]
  );

  const subcategoryOptions = useMemo(
    () => STOREFRONT_SUBCATEGORIES_BY_CATEGORY[storefrontCategory] || [],
    [storefrontCategory]
  );

  const isKnownSubcategory = subcategoryOptions.some(
    (opt) => opt.value === storefrontSubcategory
  );

  const availableComponents = useMemo(() => {
    const list = (inventoryProducts || []) as any[];
    return list.filter(
      (p) =>
        p.category === "finished_product" &&
        p.status === "active" &&
        p.id !== productId &&
        p.storefrontCategory !== "packs"
    );
  }, [inventoryProducts, productId]);

  const componentMap = useMemo(
    () => new Map<number, any>(availableComponents.map((p: any) => [p.id, p])),
    [availableComponents]
  );

  const stockMap = useMemo(() => {
    const map: Record<number, number> = {};
    for (const p of availableComponents) {
      map[p.id] = Number(p.availableStock ?? p.stock ?? 0);
    }
    return map;
  }, [availableComponents]);

  const packSummary = useMemo(() => {
    let regularTotalCents = 0;
    const componentDetails = packItems
      .map((item) => {
        const comp = componentMap.get(item.productId);
        if (!comp) return null;
        const unitCents =
          Number(comp.discountPrice || 0) > 0 &&
          Number(comp.discountPrice) < Number(comp.salePrice || 0)
            ? Number(comp.discountPrice)
            : Number(comp.salePrice || 0);
        regularTotalCents += unitCents * item.quantity;
        return { item, comp, unitCents };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const buildableStock = computePackStock(packItems, stockMap);
    return { regularTotalCents, componentDetails, buildableStock };
  }, [packItems, componentMap, stockMap]);

  const toggleTag = (tagId: string) => {
    const exists = tags.includes(tagId);
    onChange({
      tags: exists ? tags.filter((t) => t !== tagId) : [...tags, tagId],
    });
  };

  const toggleSymptom = (symptomId: string) => {
    const exists = symptoms.includes(symptomId);
    onChange({
      symptoms: exists
        ? symptoms.filter((s) => s !== symptomId)
        : [...symptoms, symptomId],
    });
  };

  const handleAddPackComponent = () => {
    const pid = Number(selectedCandidateId);
    if (!pid) return;
    const existing = packItems.find((i) => i.productId === pid);
    const updated = existing
      ? packItems.map((i) =>
          i.productId === pid ? { ...i, quantity: i.quantity + 1 } : i
        )
      : [...packItems, { productId: pid, quantity: 1 }];
    onChange({ packItems: updated });
    setSelectedCandidateId("");
  };

  const handleUpdateComponentQty = (pid: number, delta: number) => {
    const updated = packItems
      .map((i) =>
        i.productId === pid ? { ...i, quantity: i.quantity + delta } : i
      )
      .filter((i) => i.quantity > 0);
    onChange({ packItems: updated });
  };

  const handleApplySmartPackDetection = () => {
    const nextTags = tags.includes("combo") ? tags : [...tags, "combo"];
    onChange({
      storefrontCategory: "packs",
      storefrontSubcategory:
        packDetection.suggestedSubcategory || storefrontSubcategory || "pack_energia",
      tags: nextTags,
    });
  };

  const handleAutoFillPackContent = () => {
    if (packSummary.componentDetails.length === 0) return;
    const bulletLines = packSummary.componentDetails.map(
      ({ item, comp }) => `- **${item.quantity}× ${comp.name}**`
    );

    const mergedTags = new Set<string>([...tags, "combo"]);
    const mergedSymptoms = new Set<string>(symptoms);

    for (const { comp } of packSummary.componentDetails) {
      if (comp.symptoms) {
        String(comp.symptoms)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .forEach((s) => mergedSymptoms.add(s));
      }
      const detected = suggestSymptomsForProduct(comp);
      detected.forEach((s) => mergedSymptoms.add(s));
    }

    const regularStr =
      packSummary.regularTotalCents > 0
        ? formatCurrency(packSummary.regularTotalCents)
        : null;

    onChange({
      tags: Array.from(mergedTags),
      symptoms: Array.from(mergedSymptoms),
      description:
        `**${productName || "Pack Especial Vitalia"}**\n\nTratamiento sinérgico formulado con productos complementarios seleccionados:\n\n${bulletLines.join("\n")}` +
        (regularStr ? `\n\nValor individual combinado: ${regularStr}.` : ""),
      nutritionalInfo: `**Contenido del Pack / Tratamiento:**\n\n${bulletLines.join("\n")}\n\nConsulta las fichas individuales de cada suplemento para dosis detallada.`,
      benefits: `**Sinergia del Tratamiento:**\n\nCombina la acción complementaria de ${packSummary.componentDetails.length} suplementos para potenciar resultados con ahorro especial respecto a la compra por separado.`,
    });
  };

  const handleAutoDetectSymptoms = () => {
    const detected = new Set<SymptomId>(
      suggestSymptomsForProduct({
        name: productName,
        description,
        benefits,
        tags: tags.join(","),
      })
    );
    for (const { comp } of packSummary.componentDetails) {
      suggestSymptomsForProduct(comp).forEach((s) => detected.add(s));
    }
    const merged = Array.from(new Set([...symptoms, ...Array.from(detected)]));
    onChange({ symptoms: merged });
  };

  return (
    <div className="border border-[#004B24]/20 rounded-2xl p-5 bg-[#F5F9F6] dark:bg-slate-900/60 space-y-4 animate-in fade-in duration-200">
      <div className="flex items-center gap-2 pb-2 border-b border-[#004B24]/10">
        <Globe className="h-5 w-5 text-[#004B24]" />
        <div>
          <Label className="text-base font-extrabold text-[#031B03] dark:text-white block">
            Visibilidad, Packs y Orientación Inteligente en Tienda
          </Label>
          <p className="text-xs text-muted-foreground">
            Configura categoría, componentes si es un Pack/Tratamiento y los síntomas que atiende.
          </p>
        </div>
      </div>

      {/* Sugerencia inteligente cuando el nombre indica Pack o Tratamiento */}
      {packDetection.isPackLikely && storefrontCategory !== "packs" && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Wand2 size={15} className="text-amber-700 shrink-0" />
            <span>
              Detectamos que el nombre corresponde a un <strong>Pack o Tratamiento</strong>.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleApplySmartPackDetection}
            className="border-amber-500 bg-white hover:bg-amber-100 text-amber-900 text-xs font-bold h-8 shrink-0"
          >
            Activar modo Pack
          </Button>
        </div>
      )}

      {/* Categoría y Subcategoría dinámica */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label
            htmlFor={`${idPrefix}-storefrontCategory`}
            className="text-xs font-bold text-slate-700"
          >
            Categoría en Tienda Online
          </Label>
          <Select
            value={storefrontCategory}
            onValueChange={(value) => {
              const nextTags =
                value === "packs" && !tags.includes("combo")
                  ? [...tags, "combo"]
                  : tags;
              const nextSubs = STOREFRONT_SUBCATEGORIES_BY_CATEGORY[value] || [];
              const keepSub = nextSubs.some(
                (s) => s.value === storefrontSubcategory
              );
              setCustomSubcategoryMode(false);
              onChange({
                storefrontCategory: value,
                storefrontSubcategory: keepSub ? storefrontSubcategory : "",
                tags: nextTags,
              });
            }}
          >
            <SelectTrigger
              id={`${idPrefix}-storefrontCategory`}
              className="h-11 rounded-xl bg-white border-[#004B24]/20"
            >
              <SelectValue placeholder="Seleccionar categoría web" />
            </SelectTrigger>
            <SelectContent>
              {STOREFRONT_CATEGORY_OPTIONS.map((cat) => (
                <SelectItem key={cat.value} value={cat.value}>
                  {cat.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label
            htmlFor={`${idPrefix}-storefrontSubcategory`}
            className="text-xs font-bold text-slate-700"
          >
            Subcategoría / Especialidad
          </Label>
          {subcategoryOptions.length > 0 && !customSubcategoryMode ? (
            <Select
              value={isKnownSubcategory ? storefrontSubcategory : "__custom__"}
              onValueChange={(val) => {
                if (val === "__custom__") {
                  setCustomSubcategoryMode(true);
                } else {
                  onChange({ storefrontSubcategory: val });
                }
              }}
            >
              <SelectTrigger
                id={`${idPrefix}-storefrontSubcategory`}
                className="h-11 rounded-xl bg-white border-[#004B24]/20"
              >
                <SelectValue placeholder="Elegir subcategoría..." />
              </SelectTrigger>
              <SelectContent>
                {subcategoryOptions.map((sub) => (
                  <SelectItem key={sub.value} value={sub.value}>
                    {sub.label}
                  </SelectItem>
                ))}
                <SelectItem value="__custom__">
                  Otra (escribir manualmente)...
                </SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <div className="flex gap-2">
              <Input
                id={`${idPrefix}-storefrontSubcategory`}
                placeholder="Ej: adaptogenos, magnesio, pack_digestivo"
                value={storefrontSubcategory}
                className="h-11 rounded-xl bg-white border-[#004B24]/20"
                onChange={(e) =>
                  onChange({ storefrontSubcategory: e.target.value })
                }
              />
              {subcategoryOptions.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCustomSubcategoryMode(false)}
                  className="h-11 text-xs shrink-0"
                >
                  Lista
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* CONSTRUCTOR DE PACKS Y TRATAMIENTOS */}
      {storefrontCategory === "packs" && (
        <div className="rounded-2xl bg-white border border-[#004B24]/20 p-4 space-y-3 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PackagePlus size={16} className="text-[#004B24]" />
              <span className="text-xs font-extrabold text-[#031B03] uppercase tracking-wide">
                Constructor de Productos del Pack / Tratamiento
              </span>
            </div>
            {packSummary.componentDetails.length > 0 && (
              <span className="text-[11px] font-bold text-[#004B24] bg-[#EAF6EE] px-2.5 py-0.5 rounded-full">
                Stock armable: {packSummary.buildableStock} packs
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Select
              value={selectedCandidateId}
              onValueChange={setSelectedCandidateId}
            >
              <SelectTrigger className="h-10 rounded-xl bg-[#F5F9F6] border-[#004B24]/20 flex-1">
                <SelectValue placeholder="Seleccionar producto para incluir en el pack..." />
              </SelectTrigger>
              <SelectContent>
                {availableComponents.map((p: any) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.name} — {formatCurrency(Number(p.salePrice || 0))} (Stock:{" "}
                    {Number(p.availableStock ?? p.stock ?? 0)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              onClick={handleAddPackComponent}
              disabled={!selectedCandidateId}
              className="bg-[#004B24] hover:bg-[#031B03] text-white text-xs font-bold h-10 rounded-xl shrink-0"
            >
              + Agregar al Pack
            </Button>
          </div>

          {packSummary.componentDetails.length > 0 ? (
            <div className="space-y-2">
              <ul className="divide-y divide-[#004B24]/10 border border-[#004B24]/10 rounded-xl overflow-hidden">
                {packSummary.componentDetails.map(({ item, comp, unitCents }) => (
                  <li
                    key={item.productId}
                    className="px-3 py-2 flex items-center justify-between gap-2 text-xs bg-[#F5F9F6]/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#031B03] truncate">
                        {comp.name}
                      </p>
                      <p className="text-[11px] text-[#031B03]/60">
                        {formatCurrency(unitCents)} c/u · Stock:{" "}
                        {stockMap[item.productId] ?? 0}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleUpdateComponentQty(item.productId, -1)}
                        className="w-6 h-6 rounded-md border border-[#004B24]/20 bg-white font-bold text-[#004B24]"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-extrabold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateComponentQty(item.productId, 1)}
                        className="w-6 h-6 rounded-md border border-[#004B24]/20 bg-white font-bold text-[#004B24]"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            packItems: packItems.filter(
                              (i) => i.productId !== item.productId
                            ),
                          })
                        }
                        aria-label="Quitar del pack"
                        className="p-1 text-red-500 hover:bg-red-50 rounded-md ml-1"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-xs text-[#031B03]">
                  Suma individual:{" "}
                  <strong className="text-[#004B24]">
                    {formatCurrency(packSummary.regularTotalCents)}
                  </strong>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {onApplyPackPricing && packSummary.regularTotalCents > 0 && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const reg = (packSummary.regularTotalCents / 100).toFixed(2);
                          const disc = (
                            Math.round(packSummary.regularTotalCents * 0.9) / 100
                          ).toFixed(2);
                          onApplyPackPricing(reg, disc);
                        }}
                        className="h-7 text-[11px] font-bold border-[#004B24]/25 text-[#004B24]"
                      >
                        <Percent size={11} className="mr-1" />
                        Aplicar 10% ahorro
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const reg = (packSummary.regularTotalCents / 100).toFixed(2);
                          const disc = (
                            Math.round(packSummary.regularTotalCents * 0.85) / 100
                          ).toFixed(2);
                          onApplyPackPricing(reg, disc);
                        }}
                        className="h-7 text-[11px] font-bold border-[#004B24]/25 text-[#004B24]"
                      >
                        <Percent size={11} className="mr-1" />
                        Aplicar 15% ahorro
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAutoFillPackContent}
                    className="h-7 text-[11px] font-bold bg-[#EAF6EE] border-[#108A11]/30 text-[#004B24]"
                  >
                    <Wand2 size={11} className="mr-1" />
                    Autocompletar ficha y síntomas
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[#031B03]/60">
              Agrega 2 o más productos arriba para calcular automáticamente el valor total, el ahorro y el stock disponible del pack.
            </p>
          )}
        </div>
      )}

      {/* Checkbox de Destacado */}
      <div className="flex flex-wrap items-center gap-6 pt-1">
        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#031B03]">
          <Checkbox
            checked={isFeatured === 1}
            onCheckedChange={(checked) =>
              onChange({ isFeatured: checked ? 1 : 0 })
            }
          />
          <span className="flex items-center gap-1">
            <Sparkles size={14} className="text-[#FF7006]" />
            Producto Destacado (Aparece en "Los Más Elegidos" y Mega Menú)
          </span>
        </label>
      </div>

      {/* Etiquetas / Tags */}
      <div className="space-y-2 pt-1">
        <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
          <Tag size={13} className="text-[#004B24]" />
          Filtros y Etiquetas del Producto (Tags):
        </Label>
        <div className="flex flex-wrap gap-2">
          {POPULAR_STORE_TAGS.map((tag) => {
            const isSelected = tags.includes(tag.id);
            return (
              <button
                type="button"
                key={tag.id}
                onClick={() => toggleTag(tag.id)}
                className={`text-xs font-bold px-3 py-1.5 rounded-full transition-all border ${
                  isSelected
                    ? "bg-[#004B24] text-white border-[#004B24] shadow-xs"
                    : "bg-white text-[#031B03]/80 border-[#004B24]/20 hover:bg-[#EAF6EE]"
                }`}
              >
                {tag.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selector de Síntomas y Necesidades */}
      <div className="space-y-2 pt-2 border-t border-[#004B24]/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Stethoscope size={13} className="text-[#004B24]" />
            Síntomas y Necesidades que atiende (para búsqueda inteligente):
          </Label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleAutoDetectSymptoms}
            className="h-7 text-[11px] font-bold text-[#004B24] hover:bg-[#EAF6EE]"
          >
            <Wand2 size={11} className="mr-1" />
            Detectar automáticamente
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {HEALTH_SYMPTOMS.map((sym) => {
            const isSelected = symptoms.includes(sym.id);
            return (
              <button
                type="button"
                key={sym.id}
                onClick={() => toggleSymptom(sym.id)}
                className={`text-xs font-bold px-3 py-1.5 rounded-full transition-all border ${
                  isSelected
                    ? "bg-[#108A11] text-white border-[#108A11] shadow-xs"
                    : "bg-white text-[#031B03]/80 border-[#004B24]/20 hover:bg-[#EAF6EE]"
                }`}
              >
                {sym.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Campos de texto para las Pestañas de la Ficha del Producto */}
      <div className="space-y-3 pt-3 border-t border-[#004B24]/10">
        <div className="space-y-1.5">
          <Label
            htmlFor={`${idPrefix}-description`}
            className="text-xs font-bold text-slate-700"
          >
            Descripción y Acción (Pestaña 1)
          </Label>
          <Textarea
            id={`${idPrefix}-description`}
            rows={2}
            placeholder="Ej: Fórmula natural desarrollada para máxima absorción y biodisponibilidad..."
            value={description}
            className="bg-white border-[#004B24]/20 rounded-xl text-xs"
            onChange={(e) => onChange({ description: e.target.value })}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label
              htmlFor={`${idPrefix}-benefits`}
              className="text-xs font-bold text-slate-700"
            >
              Beneficios Clínicos (Pestaña 2)
            </Label>
            <Textarea
              id={`${idPrefix}-benefits`}
              rows={2}
              placeholder="Ej: Refuerza el sistema inmunológico, protege mucosa gástrica..."
              value={benefits}
              className="bg-white border-[#004B24]/20 rounded-xl text-xs"
              onChange={(e) => onChange({ benefits: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              htmlFor={`${idPrefix}-nutritionalInfo`}
              className="text-xs font-bold text-slate-700"
            >
              Información Nutricional (Pestaña 3)
            </Label>
            <Textarea
              id={`${idPrefix}-nutritionalInfo`}
              rows={2}
              placeholder="Ej: Por cápsula: extracto estandarizado..."
              value={nutritionalInfo}
              className="bg-white border-[#004B24]/20 rounded-xl text-xs"
              onChange={(e) => onChange({ nutritionalInfo: e.target.value })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

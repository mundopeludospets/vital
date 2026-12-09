import React, { useState, useMemo } from "react";
import { useRoute, useLocation, useSearch, Link } from "wouter";
import { motion } from "framer-motion";
import { Filter, SlidersHorizontal, Tag, Sparkles, X, ChevronRight, Check, Stethoscope, Phone } from "lucide-react";
import { StoreLayout } from "@/components/store/StoreLayout";
import { ProductCard } from "@/components/store/ProductCard";
import { LeafIcon } from "@/components/store/LeafIcon";
import { trpc } from "@/lib/trpc";
import { useFavorites } from "@/contexts/FavoritesContext";
import { analyzeStoreQuery } from "@shared/recommendations";
import { POPULAR_STORE_TAGS } from "@shared/storeCategories";

const CATEGORY_NAMES: Record<string, string> = {
  proteinas: "Proteínas",
  "vitaminas-y-minerales": "Vitaminas y Minerales",
  "bienestar-natural": "Bienestar Natural",
  packs: "Packs y Tratamientos",
};

export function StoreCatalog() {
  const [, params] = useRoute("/categoria/:slug");
  const [, setLocation] = useLocation();
  const { favoriteIds } = useFavorites();

  const searchString = useSearch();
  // Obtener query params de la URL actual de forma reactiva
  const searchParams = new URLSearchParams(searchString);
  const searchQ = searchParams.get("q") || "";
  const subParam = searchParams.get("sub") || "";
  const tagParam = searchParams.get("tag") || "";
  const onlyFavorites = searchParams.get("favorites") === "true" || window.location.pathname === "/favoritos";
  const isOffersRoute = window.location.pathname === "/ofertas";
  const isNewRoute = window.location.pathname === "/lo-mas-nuevo";

  // Robustamente detectar slug de categoría desde la URL actual
  const categoryMatch = window.location.pathname.match(/^\/categoria\/([^\/?#]+)/);
  const categorySlug = params?.slug || (categoryMatch ? categoryMatch[1] : undefined);

  const [selectedTag, setSelectedTag] = useState<string>(tagParam);
  const [sortBy, setSortBy] = useState<string>("featured");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Mantener selectedTag sincronizado si cambia la URL
  React.useEffect(() => {
    setSelectedTag(tagParam);
  }, [tagParam]);

  // Queries desde tRPC
  const { data, isLoading } = trpc.store.listProducts.useQuery({
    category: categorySlug,
    subcategory: subParam || undefined,
    tag: selectedTag || undefined,
    search: searchQ || undefined,
    onlyDiscounted: isOffersRoute ? true : undefined,
    onlyNew: isNewRoute ? true : undefined,
    limit: 50,
  });

  const { data: settings } = trpc.store.getSettings.useQuery();
  const whatsappPhone = settings?.whatsappPhone || "59170000000";
  const queryAnalysis = useMemo(() => analyzeStoreQuery(searchQ), [searchQ]);

  const title = useMemo(() => {
    if (isNewRoute) return "Lo Más Nuevo en Suplementos";
    if (isOffersRoute) return "Ofertas y Descuentos Exclusivos";
    if (onlyFavorites) return "Mis Productos Favoritos";
    if (queryAnalysis.isHealthQuery) {
      return `Recomendados para: ${queryAnalysis.whatsappTopic}`;
    }
    if (searchQ) return `Resultados para "${searchQ}"`;
    if (categorySlug && CATEGORY_NAMES[categorySlug]) return CATEGORY_NAMES[categorySlug];
    return "Catálogo Completo de Suplementos";
  }, [categorySlug, searchQ, onlyFavorites, isOffersRoute, isNewRoute, queryAnalysis]);

  // Filtrado local para favoritos si aplica
  const displayedProducts = useMemo(() => {
    let prods = data?.products || [];
    if (onlyFavorites) {
      prods = prods.filter((p) => favoriteIds.includes(p.id));
    }

    const effectivePrice = (p: any) =>
      (p.discountPrice || 0) > 0 && p.discountPrice < p.salePrice ? p.discountPrice : p.salePrice;

    if (sortBy === "price_asc") {
      return [...prods].sort((a, b) => effectivePrice(a) - effectivePrice(b));
    }
    if (sortBy === "price_desc") {
      return [...prods].sort((a, b) => effectivePrice(b) - effectivePrice(a));
    }
    return prods;
  }, [data, onlyFavorites, favoriteIds, sortBy]);

  const availableTags = [
    { id: "", label: "Todos" },
    ...POPULAR_STORE_TAGS.filter((t) =>
      ["apto_vegano", "sin_gluten", "organico", "mas_vendido", "inmunidad", "energia", "enfoque", "combo"].includes(t.id)
    ),
  ];

  return (
    <StoreLayout>
      <div className="bg-[#F5F9F6] min-h-screen py-8 font-['Manrope']">
        <div className="max-w-7xl mx-auto px-4">
          {/* Breadcrumb de navegación */}
          <nav className="flex items-center gap-1.5 text-xs text-[#031B03]/60 mb-6">
            <Link href="/" className="hover:text-[#004B24] transition-colors">
              Inicio
            </Link>
            <ChevronRight size={12} />
            <Link href="/catalogo" className="hover:text-[#004B24] transition-colors">
              Tienda
            </Link>
            {categorySlug && (
              <>
                <ChevronRight size={12} />
                <span className="font-bold text-[#004B24]">
                  {CATEGORY_NAMES[categorySlug] || categorySlug}
                </span>
              </>
            )}
          </nav>

          {/* Header del Catálogo */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#004B24]/10 mb-8 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#004B24] uppercase tracking-wider mb-1">
                  <LeafIcon size={16} color="#004B24" />
                  <span>Vitalia Nutrición Activa</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#031B03] tracking-tight">
                  {title}
                </h1>
                <p className="text-xs sm:text-sm text-[#031B03]/60 mt-1">
                  Mostrando {displayedProducts.length} {displayedProducts.length === 1 ? "suplemento" : "suplementos"} con disponibilidad inmediata.
                </p>
              </div>

              {/* Selector de ordenamiento */}
              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-xs text-[#031B03]/70 font-semibold whitespace-nowrap">Ordenar por:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="text-xs font-bold text-[#004B24] bg-[#EAF6EE] border border-[#004B24]/20 rounded-xl px-3 py-2 outline-none cursor-pointer"
                >
                  <option value="featured">Destacados</option>
                  <option value="price_asc">Menor precio</option>
                  <option value="price_desc">Mayor precio</option>
                </select>
              </div>
            </div>

            {/* Píldoras de Filtros rápidos por Tags */}
            <div className="flex flex-wrap items-center gap-2 pt-6 mt-6 border-t border-[#004B24]/10">
              <span className="text-xs font-bold text-[#031B03]/70 mr-1 flex items-center gap-1">
                <Filter size={13} />
                Filtrar:
              </span>
              {availableTags.map((tag) => {
                const isActive = selectedTag === tag.id;
                return (
                  <button
                    key={tag.id}
                    onClick={() => {
                      const nextTag = isActive && tag.id !== "" ? "" : tag.id;
                      setSelectedTag(nextTag);
                      const currentParams = new URLSearchParams(window.location.search);
                      if (nextTag) {
                        currentParams.set("tag", nextTag);
                      } else {
                        currentParams.delete("tag");
                      }
                      const newSearch = currentParams.toString();
                      const newUrl = `${window.location.pathname}${newSearch ? `?${newSearch}` : ""}`;
                      window.history.pushState({}, "", newUrl);
                    }}
                    className={`text-xs font-bold px-3 py-1.5 rounded-full transition-all flex items-center gap-1.5 ${
                      isActive
                        ? "bg-[#004B24] text-white shadow-xs"
                        : "bg-[#F5F9F6] hover:bg-[#EAF6EE] text-[#031B03]/80 border border-[#004B24]/15"
                    }`}
                  >
                    {isActive && tag.id !== "" && <Check size={12} />}
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Banner inteligente cuando se busca por síntoma/necesidad */}
          {queryAnalysis.isHealthQuery && queryAnalysis.primaryGuidance && (
            <div className="bg-[#EAF6EE] border border-[#108A11]/25 rounded-2xl p-4 sm:p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-white text-[#004B24] flex items-center justify-center shrink-0 shadow-xs">
                  <Stethoscope size={18} />
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-extrabold text-[#004B24] uppercase tracking-wider">
                    Análisis Nutricional para «{searchQ}»
                  </p>
                  <p className="text-xs text-[#031B03]/80 leading-relaxed">
                    {queryAnalysis.primaryGuidance}
                  </p>
                </div>
              </div>
              <a
                href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
                  `¡Hola Vitalia! Busqué "${searchQ}" en su catálogo y me gustaría recibir orientación para elegir el mejor producto o pack.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center justify-center gap-1.5 bg-[#004B24] hover:bg-[#031B03] text-white text-xs font-bold px-4 py-2.5 rounded-full transition-colors"
              >
                <Phone size={13} />
                <span>Asesoría por WhatsApp</span>
              </a>
            </div>
          )}

          {/* Grilla de Productos */}
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="h-88 rounded-2xl bg-white animate-pulse border border-[#004B24]/10" />
              ))}
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-[#004B24]/10 space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-full bg-[#EAF6EE] text-[#004B24] flex items-center justify-center mx-auto">
                <LeafIcon size={32} color="#004B24" />
              </div>
              <h3 className="font-extrabold text-lg text-[#031B03]">No se encontraron productos</h3>
              <p className="text-xs text-[#031B03]/65 leading-relaxed">
                Prueba cambiando o limpiando los filtros seleccionados para ver más suplementos disponibles.
              </p>
              <button
                onClick={() => {
                  setSelectedTag("");
                  setLocation("/catalogo");
                }}
                className="bg-[#004B24] text-white text-xs font-bold py-2.5 px-5 rounded-full hover:bg-[#031B03] transition-colors"
              >
                Limpiar todos los filtros
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
              {displayedProducts.map((prod, idx) => (
                <ProductCard key={prod.id} product={prod as any} priority={idx < 4} />
              ))}
            </div>
          )}
        </div>
      </div>
    </StoreLayout>
  );
}

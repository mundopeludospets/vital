import React, { useState, useMemo, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { Search, X, ArrowUpRight, Sparkles, Stethoscope, Phone, Package } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatCurrency } from "@/lib/currency";
import { getPrimaryProductImage } from "@/lib/images";
import { STOREFRONT_CATEGORY_LABELS } from "@shared/storeCategories";
import {
  explainProductSearchMatch,
  findHighlightRanges,
  scoreProductSearchMatch,
} from "@shared/search";
import { analyzeStoreQuery } from "@shared/recommendations";

interface StoreSearchBarProps {
  variant?: "desktop" | "mobile";
  placeholder?: string;
}

function HighlightedTitle({ text, query }: { text: string; query: string }) {
  const ranges = findHighlightRanges(text, query);
  if (ranges.length === 0) return <>{text}</>;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  ranges.forEach(([start, end], idx) => {
    if (start > cursor) {
      nodes.push(<span key={`t-${idx}`}>{text.slice(cursor, start)}</span>);
    }
    nodes.push(
      <mark
        key={`m-${idx}`}
        className="bg-[#EAF6EE] text-[#004B24] font-extrabold rounded px-0.5"
      >
        {text.slice(start, end)}
      </mark>
    );
    cursor = end;
  });

  if (cursor < text.length) {
    nodes.push(<span key="tail">{text.slice(cursor)}</span>);
  }

  return <>{nodes}</>;
}

export function StoreSearchBar({
  variant = "desktop",
  placeholder,
}: StoreSearchBarProps) {
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data } = trpc.store.listProducts.useQuery(
    { limit: 100 },
    { staleTime: 60_000 }
  );
  const { data: settings } = trpc.store.getSettings.useQuery();
  const whatsappPhone = settings?.whatsappPhone || "59170000000";

  const allProducts = data?.products || [];
  const trimmedQuery = searchQuery.trim();
  const queryAnalysis = useMemo(
    () => analyzeStoreQuery(trimmedQuery),
    [trimmedQuery]
  );

  const { suggestions, totalMatches } = useMemo(() => {
    if (!trimmedQuery) {
      const popular = [...allProducts]
        .sort((a: any, b: any) => (b.isFeatured || 0) - (a.isFeatured || 0))
        .slice(0, 5);
      return { suggestions: popular, totalMatches: allProducts.length };
    }

    const ranked = allProducts
      .map((product: any) => ({
        product,
        score: scoreProductSearchMatch(
          product,
          trimmedQuery,
          product.packComponents || []
        ),
      }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.product.isFeatured || 0) - (a.product.isFeatured || 0);
      });

    return {
      suggestions: ranked.slice(0, 6).map((entry) => entry.product),
      totalMatches: ranked.length,
    };
  }, [allProducts, trimmedQuery]);

  // Cerrar dropdown al hacer clic o tocar fuera del buscador
  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, []);

  // Resetear selección con teclado cuando cambian los resultados
  useEffect(() => {
    setActiveIndex(-1);
  }, [trimmedQuery]);

  const navigateToSearch = (term: string) => {
    const clean = term.trim();
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    if (clean) {
      setLocation(`/catalogo?q=${encodeURIComponent(clean)}`);
    } else {
      setLocation("/catalogo");
    }
  };

  const navigateToProduct = (productId: number) => {
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    setLocation(`/producto/${productId}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isOpen && activeIndex >= 0 && activeIndex < suggestions.length) {
      navigateToProduct(suggestions[activeIndex].id);
      return;
    }
    if (trimmedQuery) {
      navigateToSearch(trimmedQuery);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setIsOpen(true);
      return;
    }

    if (e.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    }
  };

  const isDesktop = variant === "desktop";
  const showDropdown = isOpen && (trimmedQuery.length > 0 || suggestions.length > 0);

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} className="relative w-full" role="search">
        <input
          ref={inputRef}
          type="text"
          value={searchQuery}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            placeholder ||
            (isDesktop
              ? "Buscar suplementos, melena de león, magnesio, kéfir..."
              : "Buscar suplementos...")
          }
          aria-label="Buscar productos"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          autoComplete="off"
          className={
            isDesktop
              ? "w-full bg-[#F5F9F6] hover:bg-white text-sm text-[#031B03] placeholder-[#031B03]/50 pl-11 pr-28 py-2.5 rounded-full border border-[#004B24]/20 focus:border-[#004B24] focus:ring-2 focus:ring-[#004B24]/20 focus:bg-white transition-all outline-none"
              : "w-full bg-[#F5F9F6] text-xs text-[#031B03] placeholder-[#031B03]/50 pl-9 pr-24 py-2 rounded-full border border-[#004B24]/20 focus:border-[#004B24] focus:bg-white transition-all outline-none"
          }
        />

        <Search
          size={isDesktop ? 18 : 16}
          className={
            isDesktop
              ? "absolute left-4 top-1/2 -translate-y-1/2 text-[#108A11] pointer-events-none"
              : "absolute left-3.5 top-1/2 -translate-y-1/2 text-[#108A11] pointer-events-none"
          }
        />

        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveIndex(-1);
              setIsOpen(true);
              inputRef.current?.focus();
            }}
            aria-label="Limpiar búsqueda"
            className={
              isDesktop
                ? "absolute right-20 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#031B03]/45 hover:text-[#031B03] hover:bg-[#004B24]/10 transition-colors"
                : "absolute right-16 top-1/2 -translate-y-1/2 p-1 rounded-full text-[#031B03]/45 hover:text-[#031B03]"
            }
          >
            <X size={14} />
          </button>
        )}

        <button
          type="submit"
          className={
            isDesktop
              ? "absolute right-1.5 top-1/2 -translate-y-1/2 bg-[#004B24] hover:bg-[#031B03] text-white text-xs font-bold px-4 py-1.5 rounded-full transition-colors"
              : "absolute right-1 top-1/2 -translate-y-1/2 bg-[#004B24] text-white text-[11px] font-bold px-3 py-1 rounded-full"
          }
        >
          Buscar
        </button>
      </form>

      {/* Dropdown de autocompletado estilo Google */}
      {showDropdown && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white rounded-2xl shadow-2xl border border-[#004B24]/15 overflow-hidden max-h-[70vh] overflow-y-auto"
        >
          {/* Encabezado contextual */}
          <div className="px-4 py-2 bg-[#F5F9F6] border-b border-[#004B24]/10 flex items-center justify-between gap-2 text-[11px] font-bold text-[#004B24]/90 uppercase tracking-wider">
            <span className="flex items-center gap-1.5 min-w-0 truncate">
              {queryAnalysis.isHealthQuery ? (
                <>
                  <Stethoscope size={13} className="text-[#108A11] shrink-0" />
                  <span className="truncate">
                    Orientación: {queryAnalysis.whatsappTopic} ({totalMatches})
                  </span>
                </>
              ) : trimmedQuery ? (
                <>
                  <Search size={12} className="text-[#108A11] shrink-0" />
                  <span>Sugerencias ({totalMatches})</span>
                </>
              ) : (
                <>
                  <Sparkles size={12} className="text-[#108A11] shrink-0" />
                  <span>Productos disponibles</span>
                </>
              )}
            </span>
            {trimmedQuery && (
              <span className="text-[10px] font-semibold normal-case text-[#031B03]/55 shrink-0">
                Enter para ver todos
              </span>
            )}
          </div>

          {queryAnalysis.isHealthQuery && queryAnalysis.primaryGuidance && (
            <div className="px-4 py-2 bg-[#EAF6EE]/60 border-b border-[#004B24]/10 flex items-center justify-between gap-3 text-[11px] text-[#031B03]/80">
              <p className="leading-snug flex-1">{queryAnalysis.primaryGuidance}</p>
              <a
                href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
                  `¡Hola Vitalia! Busqué "${trimmedQuery}" en la tienda y quisiera asesoría sobre qué suplemento o pack elegir.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                onMouseDown={(e) => e.stopPropagation()}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#004B24] text-white text-[10px] font-bold hover:bg-[#031B03]"
              >
                <Phone size={10} />
                Asesoría
              </a>
            </div>
          )}

          {suggestions.length > 0 ? (
            <ul className="divide-y divide-[#004B24]/5">
              {suggestions.map((product: any, idx: number) => {
                const isSelected = idx === activeIndex;
                const hasDiscount =
                  (product.discountPrice || 0) > 0 &&
                  product.discountPrice < product.salePrice;
                const effectivePrice = hasDiscount
                  ? product.discountPrice
                  : product.salePrice || 0;
                const categoryLabel =
                  STOREFRONT_CATEGORY_LABELS[product.storefrontCategory] ||
                  "Suplemento";
                const presentation =
                  product.presentationQuantity && product.presentationUnit
                    ? `${product.presentationQuantity} ${product.presentationUnit}`
                    : product.unit || "";
                const reasonBadge = queryAnalysis.isHealthQuery
                  ? explainProductSearchMatch(
                      product,
                      trimmedQuery,
                      product.packComponents || []
                    )
                  : null;
                const isPack = product.storefrontCategory === "packs";

                return (
                  <li key={product.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseDown={(e) => {
                        // Evita que el blur cierre antes del click
                        e.preventDefault();
                        navigateToProduct(product.id);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center gap-3 transition-colors ${
                        isSelected
                          ? "bg-[#EAF6EE]"
                          : "hover:bg-[#F5F9F6]"
                      }`}
                    >
                      <div className="w-11 h-11 rounded-xl bg-[#F5F9F6] border border-[#004B24]/10 overflow-hidden shrink-0 flex items-center justify-center p-1">
                        <img
                          src={getPrimaryProductImage(product.imageUrl, "/logo.png", 160)}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-contain"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-[#031B03] truncate">
                          <HighlightedTitle
                            text={product.name}
                            query={trimmedQuery}
                          />
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#031B03]/60">
                          {isPack && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-[#FF7006] bg-[#FFF3EC] px-1.5 py-0.5 rounded-full">
                              <Package size={9} />
                              Pack
                            </span>
                          )}
                          <span className="text-[#004B24] font-semibold truncate">
                            {categoryLabel}
                          </span>
                          {reasonBadge ? (
                            <span className="text-[10px] font-bold text-[#004B24] bg-[#EAF6EE] px-2 py-0.5 rounded-full truncate">
                              {reasonBadge}
                            </span>
                          ) : (
                            presentation && (
                              <>
                                <span>•</span>
                                <span className="truncate">{presentation}</span>
                              </>
                            )
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right flex items-center gap-2">
                        <div>
                          {effectivePrice > 0 ? (
                            <span className="text-xs sm:text-sm font-extrabold text-[#004B24]">
                              {formatCurrency(effectivePrice)}
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold text-[#031B03]/55">
                              Consultar
                            </span>
                          )}
                          {hasDiscount && (
                            <span className="block text-[10px] line-through text-[#031B03]/40">
                              {formatCurrency(product.salePrice)}
                            </span>
                          )}
                        </div>
                        <ArrowUpRight
                          size={14}
                          className="text-[#004B24]/45 hidden sm:block"
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-5 text-center">
              <p className="text-xs sm:text-sm font-semibold text-[#031B03]/75">
                No encontramos productos para «{trimmedQuery}»
              </p>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  navigateToSearch("");
                }}
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#004B24] hover:underline"
              >
                Explorar todo el catálogo →
              </button>
            </div>
          )}

          {trimmedQuery && suggestions.length > 0 && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                navigateToSearch(trimmedQuery);
              }}
              className="w-full px-4 py-2.5 bg-[#EAF6EE]/60 hover:bg-[#EAF6EE] border-t border-[#004B24]/10 text-xs font-extrabold text-[#004B24] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Search size={13} />
              <span>
                Ver todos los resultados para «{trimmedQuery}» ({totalMatches})
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

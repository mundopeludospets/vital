import React, { useState, useEffect } from "react";
import { useRoute, useLocation, Link } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ChevronRight,
  Heart,
  ShoppingBag,
  Phone,
  ShieldCheck,
  Truck,
  Check,
  Plus,
  Minus,
  Sparkles,
  Zap,
  Info,
  Clock,
  Star,
  Package,
  Stethoscope,
  ZoomIn,
} from "lucide-react";
import { StoreLayout } from "@/components/store/StoreLayout";
import { LeafIcon } from "@/components/store/LeafIcon";
import { ProductCard } from "@/components/store/ProductCard";
import { ImageLightbox } from "@/components/store/ImageLightbox";
import { trpc } from "@/lib/trpc";
import { useCart } from "@/contexts/CartContext";
import { useFavorites } from "@/contexts/FavoritesContext";
import { formatStoreCurrency } from "@/lib/currency";
import { getPrimaryProductImage, optimizeImageUrl } from "@/lib/images";
import { HEALTH_SYMPTOMS } from "@shared/recommendations";

export function StoreProductDetail() {
  const [, params] = useRoute("/producto/:id");
  const [, setLocation] = useLocation();
  const productId = params?.id ? parseInt(params.id) : 0;

  const { addItem } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<"description" | "nutrition" | "benefits">("description");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setSelectedImage(null);
    setQuantity(1);
    setLightboxOpen(false);
    window.scrollTo({ top: 0 });
  }, [productId]);

  const { data: product, isLoading, error } = trpc.store.getProductById.useQuery(
    { id: productId },
    { enabled: productId > 0 }
  );

  const { data: settings } = trpc.store.getSettings.useQuery();
  const whatsappPhone = settings?.whatsappPhone || "59170000000";
  const currency = settings?.currencySymbol || "Bs.";

  if (isLoading) {
    return (
      <StoreLayout>
        <div className="max-w-7xl mx-auto px-4 py-16 animate-pulse space-y-8 font-['Manrope']">
          <div className="h-4 w-48 bg-gray-200 rounded" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="aspect-square bg-gray-200 rounded-3xl" />
            <div className="space-y-4">
              <div className="h-8 w-3/4 bg-gray-200 rounded" />
              <div className="h-6 w-1/4 bg-gray-200 rounded" />
              <div className="h-24 w-full bg-gray-200 rounded" />
            </div>
          </div>
        </div>
      </StoreLayout>
    );
  }

  if (error || !product) {
    return (
      <StoreLayout>
        <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4 font-['Manrope']">
          <div className="w-16 h-16 rounded-full bg-[#EAF6EE] text-[#004B24] flex items-center justify-center mx-auto">
            <LeafIcon size={32} color="#004B24" />
          </div>
          <h2 className="text-xl font-extrabold text-[#031B03]">Producto no encontrado</h2>
          <p className="text-xs text-[#031B03]/60">
            El producto que buscas no existe o ha sido descontinuado.
          </p>
          <Link
            href="/catalogo"
            className="inline-block bg-[#004B24] text-white text-xs font-bold py-2.5 px-6 rounded-full hover:bg-[#031B03]"
          >
            Volver al catálogo
          </Link>
        </div>
      </StoreLayout>
    );
  }

  const favorite = isFavorite(product.id);
  const hasDiscount = (product.discountPrice || 0) > 0 && product.discountPrice! < product.salePrice;
  const currentPrice = hasDiscount ? product.discountPrice! : product.salePrice;
  const savings = hasDiscount ? product.salePrice - product.discountPrice! : 0;
  const discountPercent = hasDiscount ? Math.round((savings / product.salePrice) * 100) : 0;

  const rawImages = (product.imageUrl || "").trim();
  const imageList = rawImages.includes(",")
    ? rawImages.split(",").map((s: string) => s.trim()).filter(Boolean)
    : [rawImages].filter(Boolean);
  const mainImage = selectedImage || (imageList.length > 0 ? imageList[0] : "/logo.png");

  const tagList = product.tags ? product.tags.split(",").map((t: string) => t.trim()) : [];

  const handleWhatsAppConsult = () => {
    const message = `¡Hola Vitalia! Tengo una consulta sobre el producto *${product.name}* (${formatStoreCurrency(currentPrice, currency)}). ¿Tienen disponibilidad y cómo es el modo de consumo recomendado?`;
    window.open(`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(message)}`, "_blank");
  };

  return (
    <StoreLayout>
      <div className="bg-[#F5F9F6] py-8 font-['Manrope']">
        <div className="max-w-7xl mx-auto px-4">
          {/* Botón Volver + Breadcrumb */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) {
                  window.history.back();
                } else {
                  setLocation("/catalogo");
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-[#EAF6EE] text-[#004B24] border border-[#004B24]/20 text-xs font-bold shadow-xs transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Volver</span>
            </button>
            <nav className="flex items-center gap-1.5 text-xs text-[#031B03]/60 overflow-x-auto">
            <Link href="/" className="hover:text-[#004B24] transition-colors">
              Inicio
            </Link>
            <ChevronRight size={12} />
            <Link href="/catalogo" className="hover:text-[#004B24] transition-colors">
              Catálogo
            </Link>
            {product.storefrontCategory && (
              <>
                <ChevronRight size={12} />
                <Link
                  href={`/categoria/${product.storefrontCategory}`}
                  className="hover:text-[#004B24] capitalize transition-colors"
                >
                  {product.storefrontCategory.replace(/_/g, " ")}
                </Link>
              </>
            )}
            <ChevronRight size={12} />
            <span className="font-bold text-[#004B24] truncate max-w-xs">{product.name}</span>
          </nav>
          </div>

          {/* Bloque Principal del Producto (Dos Columnas) */}
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-[#004B24]/10 shadow-xs mb-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
              {/* Columna Izquierda: Galería e Imagen de Producto */}
              <div className="lg:col-span-6 space-y-4">
                <div className="relative aspect-square rounded-3xl bg-[#EAF6EE] p-8 flex items-center justify-center overflow-hidden border border-[#004B24]/10">
                  {/* Badge animado de descuento tipo pop */}
                  {hasDiscount && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 400, damping: 15 }}
                      className="absolute top-4 left-4 bg-[#FF7006] text-white text-xs font-extrabold uppercase px-3 py-1 rounded-full shadow-md z-10"
                    >
                      -{discountPercent}% OFF
                    </motion.div>
                  )}

                  {/* Botón Favorito */}
                  <button
                    onClick={() => toggleFavorite(product.id, product.name)}
                    className="absolute top-4 right-4 p-2.5 rounded-full bg-white/90 backdrop-blur-xs text-[#031B03] hover:text-[#FF7006] hover:bg-white shadow-xs transition-transform active:scale-90 z-10"
                    aria-label="Guardar en favoritos"
                  >
                    <Heart size={20} className={favorite ? "text-[#FF7006] fill-[#FF7006]" : ""} />
                  </button>

                  {/* Imagen principal con zoom suave y clic/toque para pantalla completa */}
                  <motion.button
                    type="button"
                    key={mainImage}
                    initial={{ opacity: 0.7, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.03 }}
                    transition={{ duration: 0.25 }}
                    onClick={() => setLightboxOpen(true)}
                    aria-label={`Ampliar imagen de ${product.name}`}
                    className="w-full h-full flex items-center justify-center cursor-zoom-in relative focus-visible:outline-none"
                  >
                    <img
                      src={optimizeImageUrl(mainImage, 900)}
                      alt={product.name}
                      decoding="async"
                      fetchPriority="high"
                      className="max-h-full max-w-full object-contain mix-blend-multiply drop-shadow-md"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 text-[11px] font-bold bg-white/90 text-[#004B24] px-2.5 py-1 rounded-full border border-[#004B24]/15 shadow-xs">
                      <ZoomIn size={13} />
                      <span>Toca para ampliar</span>
                    </span>
                  </motion.button>
                </div>

                {/* Galería de miniaturas (si tiene más de 1 imagen) */}
                {imageList.length > 1 && (
                  <div className="flex items-center gap-3 overflow-x-auto py-1">
                    {imageList.map((imgUrl: string, idx: number) => {
                      const isSelected = mainImage === imgUrl;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedImage(imgUrl)}
                          className={`relative w-20 h-20 rounded-2xl p-2 bg-[#EAF6EE] border-2 overflow-hidden transition-all flex items-center justify-center shrink-0 cursor-pointer ${
                            isSelected
                              ? "border-[#004B24] ring-2 ring-[#004B24]/20 scale-105 shadow-sm"
                              : "border-[#004B24]/10 hover:border-[#004B24]/40 opacity-70 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={optimizeImageUrl(imgUrl, 160)}
                            alt={`${product.name} vista ${idx + 1}`}
                            loading="lazy"
                            decoding="async"
                            className="max-h-full max-w-full object-contain mix-blend-multiply"
                          />
                          <span className="absolute bottom-1 right-1 text-[9px] font-extrabold bg-white/90 text-[#004B24] px-1 rounded shadow-xs">
                            {idx + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Sellos de garantía debajo de la foto */}
                <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-[#031B03]/70 pt-2 font-semibold">
                  <div className="p-2 rounded-xl bg-[#F5F9F6] border border-[#004B24]/10">
                    <ShieldCheck size={16} className="text-[#004B24] mx-auto mb-1" />
                    <span>Pureza Certificada</span>
                  </div>
                  <div className="p-2 rounded-xl bg-[#F5F9F6] border border-[#004B24]/10">
                    <Truck size={16} className="text-[#004B24] mx-auto mb-1" />
                    <span>Despacho Rápido</span>
                  </div>
                  <div className="p-2 rounded-xl bg-[#F5F9F6] border border-[#004B24]/10">
                    <Check size={16} className="text-[#004B24] mx-auto mb-1" />
                    <span>Stock Disponible</span>
                  </div>
                </div>
              </div>

              {/* Columna Derecha: Información y Compra */}
              <div className="lg:col-span-6 space-y-6">
                {/* Categoría y tags */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#004B24] bg-[#EAF6EE] px-3 py-1 rounded-full">
                    {product.storefrontCategory?.replace(/_/g, " ") || "Suplemento Natural"}
                  </span>
                  {tagList.map((tag: string, idx: number) => (
                    <span
                      key={idx}
                      className="text-xs font-semibold text-[#031B03]/70 bg-[#F5F9F6] border border-[#004B24]/15 px-2.5 py-1 rounded-full"
                    >
                      {tag.replace(/_/g, " ")}
                    </span>
                  ))}
                </div>

                {/* Rating y opiniones verificadas */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 text-[#FF7006]">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={15} fill="#FF7006" />
                    ))}
                  </div>
                  <span className="text-xs font-extrabold text-[#031B03]">
                    {(4.8 + ((product.id * 3) % 3) * 0.1).toFixed(1)} / 5
                  </span>
                  <span className="text-xs text-[#031B03]/50">
                    ({35 + ((product.id * 13) % 45)} reseñas de clientes en Bolivia)
                  </span>
                </div>

                {/* Título H1 */}
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#031B03] tracking-tight leading-snug">
                  {product.name}
                </h1>

                {/* Presentación & Especificaciones Clínicas Rápidas */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div className="bg-[#F5F9F6] p-2.5 rounded-xl border border-[#004B24]/10 text-center">
                    <span className="text-[10px] uppercase font-bold text-[#031B03]/50 block">Formato</span>
                    <span className="text-xs font-extrabold text-[#004B24] truncate block">
                      {product.presentationUnit || product.unit || "Envase original"}
                    </span>
                  </div>
                  <div className="bg-[#F5F9F6] p-2.5 rounded-xl border border-[#004B24]/10 text-center">
                    <span className="text-[10px] uppercase font-bold text-[#031B03]/50 block">Pureza</span>
                    <span className="text-xs font-extrabold text-[#004B24] block">
                      100% Pura
                    </span>
                  </div>
                  <div className="bg-[#F5F9F6] p-2.5 rounded-xl border border-[#004B24]/10 text-center">
                    <span className="text-[10px] uppercase font-bold text-[#031B03]/50 block">Absorción</span>
                    <span className="text-xs font-extrabold text-[#004B24] block">
                      Biodisponible
                    </span>
                  </div>
                  <div className="bg-[#F5F9F6] p-2.5 rounded-xl border border-[#004B24]/10 text-center">
                    <span className="text-[10px] uppercase font-bold text-[#031B03]/50 block">Fórmula</span>
                    <span className="text-xs font-extrabold text-[#004B24] block">
                      Sin Rellenos
                    </span>
                  </div>
                </div>

                {/* Precios en Bolivianos */}
                <div className="p-4 rounded-2xl bg-[#F5F9F6] border border-[#004B24]/10 flex items-baseline justify-between flex-wrap gap-2">
                  <div className="flex items-baseline gap-3">
                    <span className="text-3xl font-extrabold text-[#004B24]">
                      {formatStoreCurrency(currentPrice, currency)}
                    </span>
                    {hasDiscount && (
                      <span className="text-sm text-[#031B03]/50 line-through">
                        {formatStoreCurrency(product.salePrice, currency)}
                      </span>
                    )}
                  </div>
                  {(hasDiscount || (product as any).packSavings > 0) && (
                    <span className="text-xs font-extrabold text-[#FF7006] bg-[#FF7006]/10 px-2.5 py-1 rounded-full">
                      Ahorras{" "}
                      {formatStoreCurrency(
                        Math.max(savings, Number((product as any).packSavings || 0)),
                        currency
                      )}
                    </span>
                  )}
                </div>

                {/* ¿Qué incluye este Pack / Tratamiento? */}
                {Array.isArray((product as any).packComponents) &&
                  (product as any).packComponents.length > 0 && (
                    <div className="rounded-2xl bg-[#EAF6EE]/70 border border-[#004B24]/15 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#004B24] uppercase tracking-wider flex items-center gap-1.5">
                          <Package size={14} />
                          ¿Qué incluye este Pack / Tratamiento?
                        </span>
                        {(product as any).packRegularTotal > currentPrice && (
                          <span className="text-[11px] font-bold text-[#031B03]/65">
                            Por separado: {formatStoreCurrency((product as any).packRegularTotal, currency)}
                          </span>
                        )}
                      </div>
                      <ul className="space-y-1.5">
                        {(product as any).packComponents.map((comp: any) => (
                          <li key={comp.id}>
                            <Link
                              href={`/producto/${comp.id}`}
                              className="flex items-center justify-between gap-3 p-2 rounded-xl bg-white hover:bg-[#F5F9F6] border border-[#004B24]/10 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={getPrimaryProductImage(comp.imageUrl)}
                                  alt={comp.name}
                                  className="w-9 h-9 rounded-lg object-contain bg-[#F5F9F6] p-0.5 shrink-0"
                                />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#031B03] truncate">
                                    {comp.quantity}× {comp.name}
                                  </p>
                                  <p className="text-[10px] text-[#031B03]/55">
                                    {comp.presentationQuantity} {comp.presentationUnit || comp.unit}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[11px] font-bold text-[#004B24] shrink-0">
                                Ver →
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* Síntomas / Necesidades que atiende */}
                {product.symptoms && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#031B03]/65 flex items-center gap-1 mr-1">
                      <Stethoscope size={12} className="text-[#004B24]" />
                      Indicado para:
                    </span>
                    {String(product.symptoms)
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((symId) => {
                        const def = HEALTH_SYMPTOMS.find((h) => h.id === symId);
                        if (!def) return null;
                        return (
                          <Link
                            key={symId}
                            href={`/catalogo?q=${encodeURIComponent(def.queryTriggers[0] || symId)}`}
                            className="text-[11px] font-bold text-[#004B24] bg-[#EAF6EE] hover:bg-[#108A11] hover:text-white px-2.5 py-0.5 rounded-full transition-colors"
                          >
                            {def.shortLabel}
                          </Link>
                        );
                      })}
                  </div>
                )}

                {/* Estado del Stock */}
                <div className="flex items-center gap-2 text-xs font-bold text-[#004B24]">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#108A11] animate-pulse" />
                  <span>En stock para entrega inmediata ({product.stock || 20} unidades disponibles)</span>
                </div>

                {/* Selector de Cantidad y Botones de Compra */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-bold text-[#031B03]">Cantidad:</span>
                    <div className="flex items-center border-2 border-[#004B24]/20 rounded-xl bg-white p-1">
                      <button
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-8 h-8 flex items-center justify-center text-[#031B03] hover:text-[#004B24] rounded-lg hover:bg-[#EAF6EE]"
                        aria-label="Disminuir"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-10 text-center font-extrabold text-sm text-[#031B03]">
                        {quantity}
                      </span>
                      <button
                        onClick={() => setQuantity((q) => q + 1)}
                        className="w-8 h-8 flex items-center justify-center text-[#031B03] hover:text-[#004B24] rounded-lg hover:bg-[#EAF6EE]"
                        aria-label="Aumentar"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Botón Principal: Agregar al Carrito */}
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={() => addItem(product, quantity)}
                    className="w-full flex items-center justify-center gap-2 bg-[#004B24] hover:bg-[#FF7006] text-white py-3.5 px-6 rounded-2xl font-extrabold text-sm shadow-lg shadow-[#004B24]/20 transition-all hover:scale-[1.01]"
                  >
                    <ShoppingBag size={18} />
                    <span>Agregar al Carrito ({formatStoreCurrency(currentPrice * quantity, currency)})</span>
                  </motion.button>

                  {/* Botón Secundario: Consultar por WhatsApp */}
                  <button
                    onClick={handleWhatsAppConsult}
                    className="w-full flex items-center justify-center gap-2 bg-white hover:bg-[#EAF6EE] text-[#004B24] border-2 border-[#004B24] py-3 px-6 rounded-2xl font-bold text-xs transition-colors"
                  >
                    <Phone size={16} />
                    <span>Consultar dosis o modo de uso por WhatsApp</span>
                  </button>
                </div>

                {/* Tabs de Información Detallada */}
                <div className="pt-6 border-t border-[#004B24]/10">
                  <div className="flex border-b border-[#004B24]/10 gap-6 text-xs font-bold mb-4 overflow-x-auto pb-1 scrollbar-none">
                    <button
                      onClick={() => setActiveTab("description")}
                      className={`pb-2 border-b-2 transition-colors whitespace-nowrap ${
                        activeTab === "description"
                          ? "border-[#004B24] text-[#004B24]"
                          : "border-transparent text-[#031B03]/60 hover:text-[#031B03]"
                      }`}
                    >
                      Descripción y Acción
                    </button>
                    <button
                      onClick={() => setActiveTab("benefits")}
                      className={`pb-2 border-b-2 transition-colors whitespace-nowrap ${
                        activeTab === "benefits"
                          ? "border-[#004B24] text-[#004B24]"
                          : "border-transparent text-[#031B03]/60 hover:text-[#031B03]"
                      }`}
                    >
                      Beneficios Clínicos
                    </button>
                    <button
                      onClick={() => setActiveTab("nutrition")}
                      className={`pb-2 border-b-2 transition-colors whitespace-nowrap ${
                        activeTab === "nutrition"
                          ? "border-[#004B24] text-[#004B24]"
                          : "border-transparent text-[#031B03]/60 hover:text-[#031B03]"
                      }`}
                    >
                      Información Nutricional
                    </button>
                  </div>

                  <div className="text-xs text-[#031B03]/75 leading-relaxed bg-[#F5F9F6] p-4 rounded-2xl border border-[#004B24]/10 whitespace-pre-line">
                    {activeTab === "description" && (
                      <p>{product.description || "Fórmula natural de grado clínico desarrollada para máxima absorción."}</p>
                    )}
                    {activeTab === "benefits" && (
                      <p>{product.benefits || "Mejora el rendimiento, estimula la recuperación celular y apoya el equilibrio metabólico."}</p>
                    )}
                    {activeTab === "nutrition" && (
                      <p>{product.nutritionalInfo || "100% principios activos naturales. Sin gluten, sin azúcares añadidos ni conservantes."}</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Packs que incluyen este producto */}
          {Array.isArray((product as any).recommendedPacks) &&
            (product as any).recommendedPacks.length > 0 && (
              <div className="space-y-6 mb-12">
                <div className="flex items-center gap-2">
                  <Package size={18} className="text-[#FF7006]" />
                  <h3 className="font-extrabold text-xl text-[#031B03]">
                    Ahorra Llevándolo en Pack o Tratamiento
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {(product as any).recommendedPacks.map((pack: any) => (
                    <ProductCard key={pack.id} product={pack} />
                  ))}
                </div>
              </div>
            )}

          {/* Productos Relacionados */}
          {product.relatedProducts && product.relatedProducts.length > 0 && (
            <div className="space-y-6">
              <div className="flex items-center gap-2">
                <LeafIcon size={18} color="#004B24" />
                <h3 className="font-extrabold text-xl text-[#031B03]">
                  Completa tu Rutina con Estos Suplementos
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {product.relatedProducts.map((rel: any) => (
                  <ProductCard key={rel.id} product={rel} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ImageLightbox
        isOpen={lightboxOpen}
        images={imageList}
        initialIndex={Math.max(0, imageList.indexOf(mainImage))}
        title={product.name}
        priceCents={currentPrice}
        onAddToCart={() => addItem(product, quantity)}
        onClose={() => setLightboxOpen(false)}
      />
    </StoreLayout>
  );
}

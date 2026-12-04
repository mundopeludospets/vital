import React, { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence, useInView } from "framer-motion";
import {
  ArrowRight,
  ShoppingCart,
  Star,
  Flame,
  Zap,
  Sparkles,
  Activity,
  Layers,
  ChevronLeft,
  ChevronRight,
  Clock,
  Truck,
  ShieldCheck,
  Heart,
  MessageCircle,
  Phone,
  Tag,
} from "lucide-react";
import { StoreLayout } from "@/components/store/StoreLayout";
import { LeafIcon } from "@/components/store/LeafIcon";
import { ProductCard } from "@/components/store/ProductCard";
import { trpc } from "@/lib/trpc";
import { useCart } from "@/contexts/CartContext";
import { useFavorites } from "@/contexts/FavoritesContext";

// ─── HERO SLIDES (4 BANNER SLIDES CON FOTOGRAFÍA CLARA Y NATURAL) ───────────
const HERO_SLIDES = [
  {
    id: 1,
    eyebrow: "Nutrición Celular Pura",
    headline: "Hasta 30% OFF en\nSuplementos Vitalia",
    sub: "Fórmulas puras sin rellenos: Magnesio bioactivo, Proteínas y Adaptógenos con envío exprés en Bolivia.",
    cta: "Comprar Ahora",
    ctaHref: "/catalogo",
    badge: "🔥 Oferta Relámpago",
    image: "https://images.unsplash.com/photo-1577401239170-897942555fb3?w=1400&auto=format&fit=crop&q=85",
    accentColor: "#FF7006",
  },
  {
    id: 2,
    eyebrow: "Salud Mental & Sueño Profundo",
    headline: "Ashwagandha KSM-66®\n& Citrato de Magnesio",
    sub: "Reduce el cortisol, alivia la tensión muscular y despierta con energía renovada cada mañana.",
    cta: "Ver Bienestar",
    ctaHref: "/categoria/bienestar-natural",
    badge: "⭐ Más Vendido",
    image: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=1400&auto=format&fit=crop&q=85",
    accentColor: "#108A11",
  },
  {
    id: 3,
    eyebrow: "Rendimiento Deportivo & Fuerza",
    headline: "Proteína Aislada Vegetal\n25g Proteína Limpia",
    sub: "100% aislada de arveja y arroz germinado. Digestión ligera, sin azúcar añadida ni inflamación.",
    cta: "Explorar Proteínas",
    ctaHref: "/categoria/proteinas",
    badge: "💪 Rendimiento Limpio",
    image: "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=1400&auto=format&fit=crop&q=85",
    accentColor: "#FF7006",
  },
  {
    id: 4,
    eyebrow: "Combos & Tratamientos de 90 Días",
    headline: "Packs de Salud:\nEnergía, Enfoque y Longevidad",
    sub: "Combina micronutrientes sinérgicos con descuento especial por pack y asesoría personalizada por WhatsApp.",
    cta: "Ver Packs",
    ctaHref: "/categoria/packs",
    badge: "🚀 Envío Inmediato",
    image: "https://images.unsplash.com/photo-1505751172876-fa1923c5c528?w=1400&auto=format&fit=crop&q=85",
    accentColor: "#108A11",
  },
];

// ─── CATEGORY PILLS ───────────────────────────────────────────────────────────
const CATEGORY_ICONS: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  proteinas: {
    icon: <Zap size={22} />,
    color: "#004B24",
    bg: "#EAF6EE",
  },
  "vitaminas-y-minerales": {
    icon: <Sparkles size={22} />,
    color: "#FF7006",
    bg: "#FFF3EC",
  },
  "bienestar-natural": {
    icon: <Activity size={22} />,
    color: "#108A11",
    bg: "#EAF6EE",
  },
  packs: {
    icon: <Layers size={22} />,
    color: "#031B03",
    bg: "#EAF6EE",
  },
};

// ─── COUNTDOWN HOOK ───────────────────────────────────────────────────────────
function useCountdown(hours = 5) {
  const endRef = useRef(Date.now() + hours * 3600 * 1000);
  const [left, setLeft] = useState(hours * 3600);

  useEffect(() => {
    const id = setInterval(() => {
      const diff = Math.max(0, Math.floor((endRef.current - Date.now()) / 1000));
      setLeft(diff);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const hh = String(Math.floor(left / 3600)).padStart(2, "0");
  const mm = String(Math.floor((left % 3600) / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return { hh, mm, ss };
}

// ─── ANIMATED COUNTER ─────────────────────────────────────────────────────────
function CounterCell({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <AnimatePresence mode="popLayout">
        <motion.span
          key={value}
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 20, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="font-extrabold text-2xl sm:text-3xl text-white leading-none tabular-nums"
        >
          {value}
        </motion.span>
      </AnimatePresence>
      <span className="text-[10px] font-bold text-white/60 uppercase tracking-wider mt-0.5">{label}</span>
    </div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export function StoreHome() {
  const { addItem } = useCart();
  const { isFavorite, toggleFavorite } = useFavorites();

  // Hero slider state
  const [heroIndex, setHeroIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Featured products carousel scroll state
  const featScrollRef = useRef<HTMLDivElement>(null);
  const [featActiveDot, setFeatActiveDot] = useState(0);
  const [canFeatPrev, setCanFeatPrev] = useState(false);
  const [canFeatNext, setCanFeatNext] = useState(false);

  // Countdown
  const { hh, mm, ss } = useCountdown(5);

  // tRPC queries
  const { data: categories } = trpc.store.listCategories.useQuery();
  const { data: featuredData, isLoading: loadingFeatured } = trpc.store.listProducts.useQuery({
    isFeatured: true,
    limit: 8,
  });
  const { data: discountedData, isLoading: loadingDiscounted } = trpc.store.listProducts.useQuery({
    onlyDiscounted: true,
    limit: 8,
  });
  const { data: newestData, isLoading: loadingNewest } = trpc.store.listProducts.useQuery({
    onlyNew: true,
    limit: 8,
  });
  const { data: settings } = trpc.store.getSettings.useQuery();

  const whatsappPhone = settings?.whatsappPhone || "59170000000";
  const currency = settings?.currencySymbol || "Bs.";

  const featuredProducts = featuredData?.products ?? [];
  const discountedProducts = discountedData?.products ?? [];
  const newestProducts = newestData?.products ?? [];

  // Carrusel Flash Sale Scroll Ref & Controls
  const flashScrollRef = useRef<HTMLDivElement>(null);
  const scrollFlash = (direction: "left" | "right") => {
    if (flashScrollRef.current) {
      const scrollAmount = direction === "left" ? -320 : 320;
      flashScrollRef.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  // ─ Hero auto-advance (Rotación automática garantizada cada 4s) ────────
  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [isPaused]);

  const goHero = (idx: number) => {
    setHeroIndex(idx);
  };
  const prevHero = () => setHeroIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  const nextHero = () => setHeroIndex((prev) => (prev + 1) % HERO_SLIDES.length);

  // ─ Featured carousel navigation ─────────────────────────────────────
  const updateFeatScrollState = () => {
    const el = featScrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanFeatPrev(el.scrollLeft > 8);
    setCanFeatNext(el.scrollLeft < maxScroll - 8);

    if (featuredProducts.length > 0 && maxScroll > 0) {
      const ratio = el.scrollLeft / maxScroll;
      setFeatActiveDot(Math.round(ratio * Math.max(0, featuredProducts.length - 1)));
    } else {
      setFeatActiveDot(0);
    }
  };

  useEffect(() => {
    updateFeatScrollState();
    window.addEventListener("resize", updateFeatScrollState);
    return () => window.removeEventListener("resize", updateFeatScrollState);
  }, [featuredProducts.length]);

  const scrollFeaturedBy = (direction: "left" | "right") => {
    const el = featScrollRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction === "left" ? -step : step, behavior: "smooth" });
  };

  const scrollFeaturedToIndex = (idx: number) => {
    const el = featScrollRef.current;
    if (!el) return;
    const card = el.children[idx] as HTMLElement | undefined;
    if (card) {
      el.scrollTo({ left: card.offsetLeft, behavior: "smooth" });
    }
  };

  const slide = HERO_SLIDES[heroIndex];

  // Ref for trust bar in-view
  const trustRef = useRef<HTMLDivElement>(null);
  const trustVisible = useInView(trustRef, { once: true, margin: "-60px" });

  return (
    <StoreLayout>
      {/* ================================================================ */}
      {/* 1. HERO SLIDER AUTO-SCROLL (4 SLIDES CON DISEÑO GRÁFICO PROFESIONAL) */}
      {/* ================================================================ */}
      <section className="py-4 md:py-6 bg-[#F5F9F6]">
        <div className="max-w-7xl mx-auto px-4">
          <div
            className="relative overflow-hidden rounded-3xl shadow-xl select-none bg-[#031B03]"
            style={{ minHeight: "420px" }}
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            {/* Carrusel Deslizable Continuo (Track Horizontal) */}
            <div
              className="flex w-full transition-transform duration-700 ease-in-out"
              style={{
                transform: `translateX(-${heroIndex * 100}%)`,
              }}
            >
              {HERO_SLIDES.map((s) => (
                <div
                  key={s.id}
                  className="w-full flex-shrink-0 relative min-h-[420px] sm:min-h-[460px] flex items-center px-6 pt-10 pb-16 md:px-16 md:py-12 overflow-hidden"
                >
                  {/* Imagen de fondo del banner de suplementos (Nítida y con colores naturales) */}
                  <img
                    src={s.image}
                    alt={s.headline}
                    className="absolute inset-0 w-full h-full object-cover object-center"
                    loading="eager"
                  />

                  {/* Scrim lateral sutil SOLO en el lado izquierdo para legibilidad del texto */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#031B03]/90 via-[#031B03]/60 to-transparent" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent md:hidden" />

                  <div className="relative z-10 max-w-xl space-y-4">
                    {/* Badge de Categoría/Promo */}
                    <span
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold px-3.5 py-1.5 rounded-full text-white shadow-md"
                      style={{ backgroundColor: s.accentColor }}
                    >
                      {s.badge}
                    </span>

                    {/* Eyebrow */}
                    <p className="text-xs font-extrabold text-white/75 uppercase tracking-widest flex items-center gap-1.5">
                      <LeafIcon size={14} color="#108A11" />
                      <span>{s.eyebrow}</span>
                    </p>

                    {/* Headline */}
                    <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-extrabold text-white leading-[1.12] tracking-tight whitespace-pre-line drop-shadow-sm">
                      {s.headline}
                    </h1>

                    {/* Subtítulo / Valor del producto */}
                    <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-md font-medium drop-shadow-xs">
                      {s.sub}
                    </p>

                    {/* Botones de Acción Comercial */}
                    <div className="flex flex-wrap gap-3 pt-2">
                      <Link
                        href={s.ctaHref}
                        className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold px-6 py-3.5 rounded-full text-white shadow-xl transition-all hover:scale-[1.03] active:scale-[0.97]"
                        style={{ backgroundColor: s.accentColor }}
                      >
                        <ShoppingCart size={16} />
                        {s.cta}
                      </Link>
                      <Link
                        href="/catalogo"
                        className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold px-5 py-3.5 rounded-full bg-white/15 backdrop-blur-md border border-white/30 text-white hover:bg-white/25 transition-all"
                      >
                        Ver catálogo
                        <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Flechas de navegación laterales (solo tablet/escritorio para no tapar contenido en móvil) */}
            <button
              onClick={prevHero}
              className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 backdrop-blur-md text-white items-center justify-center hover:bg-black/60 transition-colors border border-white/20"
              aria-label="Anterior slide"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={nextHero}
              className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 backdrop-blur-md text-white items-center justify-center hover:bg-black/60 transition-colors border border-white/20"
              aria-label="Siguiente slide"
            >
              <ChevronRight size={20} />
            </button>

            {/* Barra inferior de indicadores (en móvil incluye controles compactos sin cubrir la imagen) */}
            <div className="absolute bottom-3.5 left-0 right-0 px-5 z-20 flex items-center justify-between md:justify-center">
              <div className="flex gap-2">
                {HERO_SLIDES.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => goHero(i)}
                    className={`transition-all rounded-full ${
                      i === heroIndex
                        ? "w-8 h-2.5 bg-[#FF7006] shadow-sm"
                        : "w-2.5 h-2.5 bg-white/40 hover:bg-white/70"
                    }`}
                    aria-label={`Ir al slide ${i + 1}`}
                  />
                ))}
              </div>
              <div className="flex md:hidden items-center gap-2">
                <button
                  onClick={prevHero}
                  className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center border border-white/20 active:scale-95"
                  aria-label="Anterior slide"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  onClick={nextHero}
                  className="w-8 h-8 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center border border-white/20 active:scale-95"
                  aria-label="Siguiente slide"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 2. BARRA DE CONFIANZA                                             */}
      {/* ================================================================ */}
      <div ref={trustRef} className="bg-white border-y border-[#004B24]/10 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={trustVisible ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5, staggerChildren: 0.1 }}
          className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-2 md:grid-cols-4 gap-4"
        >
          {[
            { icon: <Truck size={18} />, label: "Envíos 24-48h", sub: "Todo Bolivia" },
            { icon: <ShieldCheck size={18} />, label: "Fórmulas Limpias", sub: "Sin rellenos" },
            { icon: <MessageCircle size={18} />, label: "WhatsApp Directo", sub: "Asesoría gratis" },
            { icon: <Star size={18} />, label: "4.9 ★ · +1,200", sub: "clientes satisfechos" },
          ].map((item, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 15 }}
              animate={trustVisible ? { opacity: 1, y: 0 } : {}}
              transition={{ delay: i * 0.08 }}
              className="flex items-center gap-2.5"
            >
              <div className="flex-shrink-0 w-9 h-9 rounded-xl bg-[#EAF6EE] flex items-center justify-center text-[#004B24]">
                {item.icon}
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#031B03]">{item.label}</p>
                <p className="text-[11px] text-[#031B03]/55">{item.sub}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>



      {/* ================================================================ */}
      {/* 4. FLASH SALE — countdown + carrusel de productos con descuento   */}
      {/* ================================================================ */}
      <section className="py-8 bg-white border-t border-[#004B24]/10">
        <div className="max-w-7xl mx-auto px-4">
          {/* Header con countdown */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 bg-[#FF7006] text-white text-sm font-extrabold px-3.5 py-2 rounded-xl">
                <Flame size={16} className="animate-bounce" />
                Flash Sale
              </div>
              {/* Countdown timer */}
              <div className="flex items-center gap-1.5 bg-[#031B03] rounded-xl px-3 py-2">
                <Clock size={14} className="text-white/50" />
                <div className="flex items-center gap-1">
                  <CounterCell value={hh} label="h" />
                  <span className="text-white font-extrabold text-xl mb-3">:</span>
                  <CounterCell value={mm} label="m" />
                  <span className="text-white font-extrabold text-xl mb-3">:</span>
                  <CounterCell value={ss} label="s" />
                </div>
              </div>
            </div>
            <Link href="/ofertas" className="text-xs font-bold text-[#004B24] flex items-center gap-1 hover:underline">
              Ver todas las ofertas <ArrowRight size={12} />
            </Link>
          </div>

          {/* Products slider with circular navigation arrows */}
          <div className="relative group/carousel">
            {/* Botón Flecha Izquierda Circular */}
            <button
              onClick={() => scrollFlash("left")}
              aria-label="Desplazar ofertas a la izquierda"
              className="hidden sm:flex absolute -left-3 sm:-left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#8E8E93]/85 hover:bg-[#636366] text-white items-center justify-center shadow-lg transition-all duration-200 hover:scale-110 active:scale-95 focus:outline-none"
            >
              <ChevronLeft size={22} className="stroke-[2.5] -ml-0.5" />
            </button>

            {/* Contenedor de Productos con desplazamiento horizontal suave */}
            {loadingDiscounted ? (
              <div
                ref={flashScrollRef}
                className="flex gap-4 overflow-x-auto pb-4 scrollbar-none snap-x snap-mandatory scroll-smooth"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <div key={n} className="flex-shrink-0 w-[64vw] min-w-[216px] max-w-[248px] sm:w-56 h-80 rounded-2xl bg-[#F5F9F6] animate-pulse" />
                ))}
              </div>
            ) : discountedProducts.length === 0 ? (
              /* Si no hay productos con descuento, muestra los destacados */
              <div
                ref={flashScrollRef}
                className="flex gap-4 overflow-x-auto pb-4 scrollbar-none snap-x snap-mandatory scroll-smooth"
              >
                {featuredProducts.slice(0, 8).map((prod) => (
                  <div key={prod.id} className="snap-start flex-shrink-0 w-[64vw] min-w-[216px] max-w-[248px] sm:w-56">
                    <ProductCard product={prod as any} />
                  </div>
                ))}
              </div>
            ) : (
              <div
                ref={flashScrollRef}
                className="flex gap-4 overflow-x-auto pb-4 scrollbar-none snap-x snap-mandatory scroll-smooth"
              >
                {discountedProducts.map((prod) => (
                  <div key={prod.id} className="snap-start flex-shrink-0 w-[64vw] min-w-[216px] max-w-[248px] sm:w-56">
                    <ProductCard product={prod as any} />
                  </div>
                ))}
              </div>
            )}

            {/* Botón Flecha Derecha Circular (Diseño idéntico a la imagen provista) */}
            <button
              onClick={() => scrollFlash("right")}
              aria-label="Desplazar ofertas a la derecha"
              className="hidden sm:flex absolute -right-3 sm:-right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#8E8E93]/85 hover:bg-[#636366] text-white items-center justify-center shadow-lg transition-all duration-200 hover:scale-110 active:scale-95 focus:outline-none"
            >
              <ChevronRight size={22} className="stroke-[2.5] -mr-0.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 4.5. LO MÁS NUEVO — NUEVAS INCORPORACIONES & NOVEDADES           */}
      {/* ================================================================ */}
      <section className="py-10 bg-[#F5F9F6] border-t border-[#004B24]/10">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 bg-[#108A11]/10 text-[#108A11] text-[11px] font-extrabold px-3 py-1 rounded-full uppercase tracking-wider mb-2">
                <Sparkles size={13} />
                Lanzamientos & Novedades
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#031B03]">
                Lo más nuevo en Vitalia
              </h2>
              <p className="text-xs text-[#031B03]/65 mt-0.5">
                Últimos suplementos y fórmulas naturales disponibles para la venta.
              </p>
            </div>
            <Link
              href="/lo-mas-nuevo"
              className="text-xs font-bold text-[#004B24] hover:text-[#031B03] flex items-center gap-1 hover:underline"
            >
              <span>Ver todos los nuevos</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {loadingNewest ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 rounded-2xl bg-white animate-pulse border border-[#004B24]/10" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {newestProducts.slice(0, 4).map((prod) => (
                <ProductCard key={prod.id} product={prod as any} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 5. LOS MÁS ELEGIDOS — carrusel táctil y navegable               */}
      {/* ================================================================ */}
      <section className="py-10 bg-white border-t border-[#004B24]/10">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between mb-5 sm:mb-6 gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#108A11] uppercase tracking-wider mb-1">
                <Sparkles size={13} />
                Favoritos de Bolivia
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#031B03]">Los Más Elegidos</h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollFeaturedBy("left")}
                disabled={!canFeatPrev}
                aria-label="Ver destacados anteriores"
                className="w-9 h-9 rounded-full border border-[#004B24]/20 flex items-center justify-center text-[#004B24] disabled:opacity-30 hover:bg-[#EAF6EE] transition-colors"
              >
                <ChevronLeft size={17} />
              </button>
              <button
                type="button"
                onClick={() => scrollFeaturedBy("right")}
                disabled={!canFeatNext}
                aria-label="Ver siguientes destacados"
                className="w-9 h-9 rounded-full border border-[#004B24]/20 flex items-center justify-center text-[#004B24] disabled:opacity-30 hover:bg-[#EAF6EE] transition-colors"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>

          {/* Carrusel horizontal con snap táctil en móvil y tarjetas amplias */}
          {loadingFeatured ? (
            <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="flex-shrink-0 w-[68vw] min-w-[224px] max-w-[264px] sm:w-[240px] md:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)] h-80 rounded-2xl bg-[#F5F9F6] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div
              ref={featScrollRef}
              onScroll={updateFeatScrollState}
              className="flex gap-3.5 sm:gap-4 overflow-x-auto pb-2 scrollbar-none snap-x snap-mandatory scroll-smooth"
            >
              {featuredProducts.map((prod) => (
                <div
                  key={prod.id}
                  className="snap-start flex-shrink-0 w-[68vw] min-w-[224px] max-w-[264px] sm:w-[240px] md:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-3rem)/4)]"
                >
                  <ProductCard product={prod as any} />
                </div>
              ))}
            </div>
          )}

          {/* Indicadores de deslizamiento */}
          {featuredProducts.length > 1 && (canFeatPrev || canFeatNext) && (
            <div className="flex justify-center gap-1.5 mt-4">
              {featuredProducts.map((prod, i) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => scrollFeaturedToIndex(i)}
                  aria-label={`Ir al producto destacado ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === featActiveDot
                      ? "w-6 bg-[#004B24]"
                      : "w-1.5 bg-[#004B24]/25 hover:bg-[#004B24]/45"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ================================================================ */}
      {/* 6. BANNER PROMOCIONAL CENTRAL                                     */}
      {/* ================================================================ */}
      <section className="py-6 bg-white border-t border-[#004B24]/10">
        <div className="max-w-7xl mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.5 }}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#FF7006] to-[#E05E00] p-8 md:p-10 text-white flex flex-col md:flex-row items-center justify-between gap-6"
          >
            {/* Decoration */}
            <div className="absolute right-0 top-0 w-64 h-64 bg-white/5 rounded-full translate-x-1/3 -translate-y-1/3 pointer-events-none" />
            <div className="absolute left-1/2 bottom-0 w-40 h-40 bg-white/5 rounded-full translate-y-1/2 pointer-events-none" />

            <div className="relative z-10 space-y-2 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 bg-white/20 text-white text-xs font-extrabold px-3 py-1 rounded-full">
                <Tag size={12} />
                Oferta por Tiempo Limitado
              </div>
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                ¡Consulta por WhatsApp<br className="hidden sm:block" /> y obtén tu descuento!
              </h3>
              <p className="text-sm text-white/80">
                Escríbenos, cuéntanos tu objetivo de salud y te armamos un combo especial.
              </p>
            </div>

            <a
              href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
                "Hola Vitalia 🌿 Me gustaría conocer sus ofertas y armar mi combo de suplementos personalizados."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-10 flex-shrink-0 inline-flex items-center gap-2 bg-white text-[#FF7006] font-extrabold text-sm px-7 py-3.5 rounded-full shadow-xl hover:scale-[1.03] active:scale-[0.97] transition-transform"
            >
              <MessageCircle size={18} />
              Hablar con Asesor
            </a>
          </motion.div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 7. TESTIMONIOS — carrusel horizontal                              */}
      {/* ================================================================ */}
      <section className="py-10 bg-[#F5F9F6] border-t border-[#004B24]/10">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-7">
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF7006] uppercase tracking-wider mb-2">
              <Star size={13} fill="#FF7006" />
              Resultados Reales
            </div>
            <h2 className="text-xl font-extrabold text-[#031B03]">Lo Que Dicen Nuestros Clientes</h2>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none snap-x">
            {[
              {
                name: "Dra. Claudia Vaca",
                location: "Santa Cruz",
                product: "Citrato de Magnesio",
                text: "El citrato de magnesio me cambió el descanso por completo. Antes despertaba cansada y con dolores cervicales. Llevo 2 meses y la diferencia es absoluta.",
                avatar: "CV",
                rating: 5,
              },
              {
                name: "Martín Morales",
                location: "Cochabamba",
                product: "Proteína Vegetal",
                text: "La proteína vegetal sabor vainilla se disuelve excelente, no inflama ni produce pesadez como las de suero. Excelente sabor, la recomiendo mucho.",
                avatar: "MM",
                rating: 5,
              },
              {
                name: "Valeria Quiroga",
                location: "La Paz",
                product: "Pack Longevidad",
                text: "La coordinación por WhatsApp fue inmediata. Pagué por QR y a las 3 horas ya tenía mi pedido en casa. Calidad y servicio de primer nivel.",
                avatar: "VQ",
                rating: 5,
              },
              {
                name: "Roberto Álvarez",
                location: "Santa Cruz",
                product: "Ashwagandha",
                text: "Tomo Ashwagandha hace 3 meses y el cambio en mi nivel de estrés es notable. Duermo mejor y rindo más en el trabajo. 100% recomendado.",
                avatar: "RA",
                rating: 5,
              },
            ].map((t, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ delay: i * 0.08 }}
                className="snap-start flex-shrink-0 w-72 sm:w-80 bg-white rounded-2xl p-5 border border-[#004B24]/10 shadow-xs space-y-3"
              >
                {/* Stars */}
                <div className="flex gap-0.5">
                  {[...Array(t.rating)].map((_, si) => (
                    <Star key={si} size={14} fill="#FF7006" className="text-[#FF7006]" />
                  ))}
                </div>
                <p className="text-xs text-[#031B03]/80 leading-relaxed italic">"{t.text}"</p>
                <div className="flex items-center gap-2.5 pt-1 border-t border-[#004B24]/8">
                  <div className="w-8 h-8 rounded-full bg-[#EAF6EE] flex items-center justify-center text-[#004B24] text-xs font-extrabold flex-shrink-0">
                    {t.avatar}
                  </div>
                  <div>
                    <p className="text-xs font-extrabold text-[#031B03]">{t.name}</p>
                    <p className="text-[11px] text-[#031B03]/50">{t.location} · {t.product}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* 8. CTA FINAL — WHATSAPP                                          */}
      {/* ================================================================ */}
      <section className="py-12 bg-[#004B24]">
        <div className="max-w-2xl mx-auto px-4 text-center space-y-5">
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, type: "spring" }}
            className="inline-flex p-4 rounded-2xl bg-white/10"
          >
            <MessageCircle size={34} className="text-white" />
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight"
          >
            ¿No sabes por dónde empezar?
          </motion.h2>
          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-sm text-white/70 max-w-md mx-auto"
          >
            Nuestro equipo te asesora gratis por WhatsApp. Cuéntanos tus objetivos de salud y te armamos el combo ideal.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.15 }}
            className="flex flex-col sm:flex-row gap-3 justify-center pt-2"
          >
            <a
              href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent(
                "¡Hola Vitalia! 🌿 Me gustaría recibir asesoría gratuita para elegir mis suplementos."
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1CB955] text-white font-extrabold text-sm px-8 py-4 rounded-full shadow-xl shadow-black/20 transition-all hover:scale-[1.03] active:scale-[0.97]"
            >
              <MessageCircle size={20} />
              Asesoría Gratis por WhatsApp
            </a>
            <Link
              href="/catalogo"
              className="inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 text-white font-bold text-sm px-6 py-4 rounded-full border border-white/20 transition-all"
            >
              <ArrowRight size={16} />
              Ver catálogo completo
            </Link>
          </motion.div>

          {/* Social proof mini */}
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="flex items-center justify-center gap-2 pt-2"
          >
            <div className="flex -space-x-1.5">
              {["CV", "MM", "VQ", "RA"].map((av) => (
                <div key={av} className="w-7 h-7 rounded-full bg-[#108A11] border-2 border-[#004B24] flex items-center justify-center text-white text-[9px] font-extrabold">
                  {av}
                </div>
              ))}
            </div>
            <span className="text-xs text-white/60 font-semibold">+1,200 clientes satisfechos en Bolivia</span>
          </motion.div>
        </div>
      </section>
    </StoreLayout>
  );
}

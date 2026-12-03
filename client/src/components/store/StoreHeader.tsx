import React, { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { motion, useScroll, useTransform } from "framer-motion";
import { Search, ShoppingBag, Heart, Menu, Phone, Sparkles } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useFavorites } from "@/contexts/FavoritesContext";
import { trpc } from "@/lib/trpc";
import { UtilityBar } from "./UtilityBar";
import { MegaMenu } from "./MegaMenu";
import { MobileNav } from "./MobileNav";

export function StoreHeader() {
  const [, setLocation] = useLocation();
  const { totalItems, openDrawer } = useCart();
  const { totalFavorites } = useFavorites();
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartAnimate, setCartAnimate] = useState(false);

  const { data: settings } = trpc.store.getSettings.useQuery();
  const whatsappPhone = settings?.whatsappPhone || "59170000000";

  // Framer Motion useScroll hook para detectar scroll con sombra y borde sutil (sin alterar altura para evitar vibración)
  const { scrollY } = useScroll();
  const headerShadow = useTransform(
    scrollY,
    [0, 50],
    ["0 1px 3px 0 rgba(0, 94, 49, 0.04)", "0 10px 25px -4px rgba(0, 94, 49, 0.10)"]
  );
  const headerBorder = useTransform(
    scrollY,
    [0, 50],
    ["rgba(0, 94, 49, 0.08)", "rgba(0, 94, 49, 0.16)"]
  );

  // Animación del badge del carrito al cambiar totalItems
  useEffect(() => {
    if (totalItems > 0) {
      setCartAnimate(true);
      const timer = setTimeout(() => setCartAnimate(false), 300);
      return () => clearTimeout(timer);
    }
  }, [totalItems]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setLocation(`/catalogo?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white font-['Manrope']">
      {/* 1. Utility Bar superior */}
      <UtilityBar />

      {/* 2. Barra Principal del Header con sombra animada */}
      <motion.div
        style={{
          boxShadow: headerShadow,
          borderColor: headerBorder,
        }}
        className="py-3 md:py-3.5 border-b bg-white/95 backdrop-blur-md transition-colors"
      >
        <div className="max-w-7xl mx-auto px-4 flex items-center justify-between gap-4 lg:gap-8">
          {/* Logo y Botón móvil */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-[#031B03] hover:text-[#004B24] rounded-lg hover:bg-[#EAF6EE]"
              aria-label="Abrir menú"
            >
              <Menu size={24} />
            </button>

            {/* Logo Vitalia (sobre fondo claro) */}
            <Link href="/" className="flex items-center gap-2 group py-1">
              <img
                src="/logo.png"
                alt="Vitalia Suplementos Naturales"
                className="h-10 sm:h-11 md:h-12 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
              />
            </Link>
          </div>

          {/* Barra de búsqueda central prominente */}
          <div className="hidden md:flex flex-1 max-w-xl mx-auto">
            <form onSubmit={handleSearchSubmit} className="relative w-full">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar proteínas, citrato de magnesio, ashwagandha, colágeno..."
                className="w-full bg-[#F5F9F6] hover:bg-white text-sm text-[#031B03] placeholder-[#031B03]/50 pl-11 pr-24 py-2.5 rounded-full border border-[#004B24]/20 focus:border-[#004B24] focus:ring-2 focus:ring-[#004B24]/20 focus:bg-white transition-all outline-none"
              />
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#108A11]"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-[#004B24] hover:bg-[#031B03] text-white text-xs font-bold px-4 py-1.5 rounded-full transition-colors"
              >
                Buscar
              </button>
            </form>
          </div>

          {/* Iconos de acción a la derecha */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Asesoría WhatsApp directa */}
            <a
              href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent("¡Hola Vitalia! Me gustaría recibir asesoría nutricional sobre suplementos.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#EAF6EE] hover:bg-[#108A11]/15 text-[#004B24] text-xs font-bold transition-all border border-[#108A11]/30 hover:scale-[1.02]"
            >
              <Phone size={14} className="text-[#004B24]" />
              <span>Asesoría Gratis</span>
            </a>

            {/* Favoritos */}
            <Link
              href="/catalogo?favorites=true"
              className="relative p-2 text-[#031B03] hover:text-[#004B24] rounded-full hover:bg-[#F5F9F6] transition-colors"
              aria-label="Ver favoritos"
            >
              <Heart size={22} className={totalFavorites > 0 ? "text-[#FF7006] fill-[#FF7006]" : ""} />
              {totalFavorites > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-[#108A11] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                  {totalFavorites}
                </span>
              )}
            </Link>

            {/* Carrito con badge de cantidad animado en bold orange */}
            <button
              onClick={openDrawer}
              className="relative flex items-center gap-2 p-2 sm:px-3 sm:py-2 text-[#031B03] hover:text-[#004B24] rounded-full sm:rounded-xl hover:bg-[#EAF6EE] transition-colors"
              aria-label={`Ver carrito con ${totalItems} productos`}
            >
              <div className="relative">
                <ShoppingBag size={23} className="text-[#004B24]" />
                {totalItems > 0 && (
                  <motion.span
                    key={totalItems}
                    animate={cartAnimate ? { scale: [1, 1.35, 1] } : { scale: 1 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="absolute -top-2 -right-2.5 bg-[#FF7006] text-white text-[11px] font-extrabold h-5 min-w-5 px-1 rounded-full flex items-center justify-center shadow-md border-2 border-white"
                  >
                    {totalItems}
                  </motion.span>
                )}
              </div>
              <span className="hidden sm:inline-block text-xs font-bold text-[#031B03]">
                Carrito
              </span>
            </button>
          </div>
        </div>

        {/* Barra de búsqueda en mobile (debajo del logo) */}
        <div className="md:hidden px-4 pt-2.5">
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar suplementos..."
              className="w-full bg-[#F5F9F6] text-xs text-[#031B03] placeholder-[#031B03]/50 pl-10 pr-20 py-2 rounded-full border border-[#004B24]/20 outline-none focus:bg-white"
            />
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#108A11]" />
            <button
              type="submit"
              className="absolute right-1 top-1/2 -translate-y-1/2 bg-[#004B24] text-white text-[11px] font-bold px-3 py-1 rounded-full"
            >
              Buscar
            </button>
          </form>
        </div>
      </motion.div>

      {/* 3. Mega Menú en desktop */}
      <div className="hidden lg:block">
        <MegaMenu />
      </div>

      {/* 4. Menú lateral en mobile */}
      <MobileNav isOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
    </header>
  );
}

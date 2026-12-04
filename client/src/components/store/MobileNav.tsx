import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronDown, Tag, Heart, ShoppingBag, Phone, Sparkles, Compass } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useFavorites } from "@/contexts/FavoritesContext";
import { trpc } from "@/lib/trpc";
import { LeafIcon } from "./LeafIcon";

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MobileNav({ isOpen, onClose }: MobileNavProps) {
  const [, setLocation] = useLocation();
  const { totalItems, openDrawer } = useCart();
  const { totalFavorites } = useFavorites();
  const [openAccordion, setOpenAccordion] = useState<string | null>(null);
  const { data: megaData } = trpc.store.getMegaMenuData.useQuery();
  const { data: settings } = trpc.store.getSettings.useQuery();

  const whatsappPhone = settings?.whatsappPhone || "59170000000";

  const toggleAccordion = (id: string) => {
    setOpenAccordion(openAccordion === id ? null : id);
  };

  const navCategories = [
    { id: "proteinas", label: "Proteínas", href: "/categoria/proteinas" },
    { id: "vitaminas_minerales", label: "Vitaminas y Minerales", href: "/categoria/vitaminas-y-minerales" },
    { id: "bienestar_natural", label: "Bienestar Natural", href: "/categoria/bienestar-natural" },
    { id: "packs", label: "Packs y Tratamientos", href: "/categoria/packs" },
  ];

  const drawerContent = (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          {/* Overlay oscuro */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Panel lateral deslizable desde la izquierda */}
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 250 }}
            className="fixed inset-y-0 left-0 h-[100dvh] w-[85%] max-w-sm bg-white shadow-2xl flex flex-col z-10 font-['Manrope']"
          >
            {/* Header del panel móvil */}
            <div className="shrink-0 px-4 py-3 border-b border-[#004B24]/10 flex items-center justify-between bg-[#F5F9F6]">
              <div className="flex items-center gap-2">
                <img src="/logo.png" alt="Vitalia" className="h-9 w-auto object-contain" />
              </div>
              <button
                onClick={onClose}
                className="p-2 text-[#031B03] hover:text-[#004B24] rounded-full hover:bg-black/5"
                aria-label="Cerrar menú"
              >
                <X size={22} />
              </button>
            </div>

            {/* Accesos rápidos superiores */}
            <div className="shrink-0 grid grid-cols-2 gap-2 p-3 bg-[#EAF6EE] border-b border-[#004B24]/10">
              <button
                onClick={() => {
                  onClose();
                  openDrawer();
                }}
                className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white border border-[#004B24]/15 text-xs font-bold text-[#004B24] shadow-xs"
              >
                <ShoppingBag size={16} />
                <span>Carrito ({totalItems})</span>
              </button>

              <button
                onClick={() => {
                  onClose();
                  setLocation("/catalogo?favorites=true");
                }}
                className="flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white border border-[#004B24]/15 text-xs font-bold text-[#031B03] shadow-xs"
              >
                <Heart size={16} className="text-[#FF7006]" />
                <span>Favoritos ({totalFavorites})</span>
              </button>
            </div>

            {/* Enlaces de categorías con Acordeón */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              <Link
                href="/lo-mas-nuevo"
                onClick={onClose}
                className="flex items-center justify-between p-3 rounded-xl bg-[#EAF6EE] text-[#004B24] font-extrabold text-sm border border-[#108A11]/25"
              >
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-[#108A11]" />
                  <span>Lo más nuevo</span>
                </div>
                <span className="text-xs bg-[#108A11] text-white px-2 py-0.5 rounded-full font-bold">
                  Novedades
                </span>
              </Link>

              <Link
                href="/ofertas"
                onClick={onClose}
                className="flex items-center justify-between p-3 rounded-xl bg-[#FF7006]/10 text-[#FF7006] font-extrabold text-sm mb-3 border border-[#FF7006]/20"
              >
                <div className="flex items-center gap-2">
                  <Tag size={18} />
                  <span>Ofertas y Descuentos</span>
                </div>
                <span className="text-xs bg-[#FF7006] text-white px-2 py-0.5 rounded-full font-bold">
                  Ver Todo
                </span>
              </Link>

              <div className="text-xs font-extrabold uppercase tracking-wider text-[#004B24] px-1 py-1">
                Catálogo de Suplementos
              </div>

              {navCategories.map((cat) => {
                const isOpen = openAccordion === cat.id;
                const menuData = megaData ? (megaData as any)[cat.id] : null;

                return (
                  <div key={cat.id} className="border border-[#004B24]/10 rounded-xl overflow-hidden">
                    <button
                      onClick={() => toggleAccordion(cat.id)}
                      className={`w-full flex items-center justify-between p-3 text-left font-bold text-sm transition-colors ${
                        isOpen ? "bg-[#EAF6EE] text-[#004B24]" : "bg-white text-[#031B03] hover:bg-[#F5F9F6]"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <LeafIcon size={16} color="#004B24" />
                        <span>{cat.label}</span>
                      </div>
                      <ChevronDown
                        size={18}
                        className={`transition-transform duration-200 text-[#108A11] ${
                          isOpen ? "rotate-180 text-[#004B24]" : ""
                        }`}
                      />
                    </button>

                    <AnimatePresence>
                      {isOpen && menuData && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="bg-[#F5F9F6] p-3 space-y-3 border-t border-[#004B24]/10 text-xs"
                        >
                          {menuData.columns.map((col: any, colIdx: number) => (
                            <div key={colIdx} className="space-y-1.5">
                              <span className="font-extrabold text-[11px] text-[#004B24] uppercase">
                                {col.title}
                              </span>
                              <ul className="space-y-1 pl-2 border-l-2 border-[#108A11]">
                                {col.links.map((link: any, linkIdx: number) => {
                                  const linkHref = link.subcategory
                                    ? `/categoria/${cat.id === "vitaminas_minerales" ? "vitaminas-y-minerales" : cat.id}?sub=${link.subcategory}`
                                    : `/categoria/${cat.id === "vitaminas_minerales" ? "vitaminas-y-minerales" : cat.id}?tag=${link.tag}`;
                                  return (
                                    <li key={linkIdx}>
                                      <Link
                                        href={linkHref}
                                        onClick={onClose}
                                        className="text-[#031B03]/80 hover:text-[#004B24] font-medium py-1 block"
                                      >
                                        {link.label}
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          ))}

                          <Link
                            href={cat.href}
                            onClick={onClose}
                            className="block text-center font-bold text-xs text-[#004B24] bg-[#EAF6EE] py-2 rounded-lg mt-2"
                          >
                            Ver todos los productos de {cat.label} →
                          </Link>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}

              <Link
                href="/catalogo"
                onClick={onClose}
                className="flex items-center justify-center gap-2 p-3 rounded-xl border border-[#004B24]/15 bg-[#F5F9F6] text-[#004B24] font-bold text-xs hover:bg-[#EAF6EE] transition-colors mt-2"
              >
                <Compass size={16} />
                <span>Ver todo el catálogo</span>
              </Link>
            </div>

            {/* Footer del panel móvil */}
            <div className="shrink-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-[#004B24]/10 bg-[#F5F9F6] space-y-2.5">
              <a
                href={`https://wa.me/${whatsappPhone}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center justify-center gap-2 bg-[#004B24] text-white py-3 px-4 rounded-xl font-bold text-sm shadow-md hover:bg-[#031B03] active:scale-[0.99] transition-all"
              >
                <Phone size={16} />
                <span>Asesoría por WhatsApp</span>
              </a>

              <div className="text-center text-[11px] font-medium text-[#031B03]/60">
                Vitalia • Productos Naturales Bolivia
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return null;
  return createPortal(drawerContent, document.body);
}

import React, { useState } from "react";
import { Link } from "wouter";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Sparkles, Tag, ArrowRight } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { formatCurrency } from "@/lib/currency";
import { getPrimaryProductImage } from "@/lib/images";
import {
  megaMenuVariants,
  megaMenuColumnVariants,
  EASE_ENTRANCE,
  DURATION_FAST,
  useAccessibleAnimation,
} from "@/lib/animations";

export function MegaMenu() {
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const { data: megaData } = trpc.store.getMegaMenuData.useQuery();
  const { shouldReduceMotion } = useAccessibleAnimation();

  const navItems = [
    { id: "proteinas", label: "Proteínas", href: "/categoria/proteinas" },
    { id: "vitaminas_minerales", label: "Vitaminas y Minerales", href: "/categoria/vitaminas-y-minerales" },
    { id: "bienestar_natural", label: "Bienestar Natural", href: "/categoria/bienestar-natural" },
    { id: "packs", label: "Packs y Tratamientos", href: "/categoria/packs" },
    {
      id: "lo-mas-nuevo",
      label: "Lo más nuevo",
      href: "/lo-mas-nuevo",
      isDirect: true,
      badge: "Nuevo",
      badgeColor: "bg-[#108A11]/10 text-[#108A11]",
      icon: Sparkles,
      iconColor: "text-[#108A11]",
    },
    {
      id: "ofertas",
      label: "Ofertas",
      href: "/ofertas",
      isDirect: true,
      badge: "Sale",
      badgeColor: "bg-[#FF7006]/10 text-[#FF7006]",
      icon: Tag,
      iconColor: "text-[#FF7006]",
    },
  ];

  return (
    <nav
      className="relative z-40 bg-white border-b border-[#004B24]/10 font-['Manrope']"
      onMouseLeave={() => setActiveMenu(null)}
    >
      <div className="max-w-7xl mx-auto px-4">
        <ul className="flex items-center justify-center gap-1 md:gap-3 py-0">
          {navItems.map((item) => {
            if (item.isDirect) {
              const IconComp = item.icon || Tag;
              return (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1.5 px-3 py-3 text-sm font-bold text-[#031B03] hover:text-[#004B24] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004B24] rounded-md"
                  >
                    <IconComp size={14} className={item.iconColor} />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className={`${item.badgeColor} text-[10px] uppercase font-extrabold px-1.5 py-0.5 rounded-full`}>
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            }

            const isOpen = activeMenu === item.id;
            const menuData = megaData ? (megaData as any)[item.id] : null;

            return (
              <li
                key={item.id}
                className="relative"
                onMouseEnter={() => setActiveMenu(item.id)}
              >
                <Link
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 px-3 py-3 text-sm font-bold transition-all rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#004B24] ${
                    isOpen
                      ? "text-[#004B24] bg-[#EAF6EE]"
                      : "text-[#031B03] hover:text-[#004B24] hover:bg-[#F5F9F6]"
                  }`}
                  aria-expanded={isOpen}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-200 text-[#108A11] ${
                      isOpen ? "rotate-180 text-[#004B24]" : ""
                    }`}
                  />
                </Link>

                {/* Dropdown flotante Mega Menú */}
                <AnimatePresence>
                  {isOpen && menuData && (
                    <motion.div
                      variants={shouldReduceMotion ? undefined : megaMenuVariants}
                      initial={shouldReduceMotion ? { opacity: 1 } : "hidden"}
                      animate="visible"
                      exit={shouldReduceMotion ? { opacity: 0 } : "exit"}
                      className="absolute top-full left-1/2 -translate-x-1/2 w-[720px] lg:w-[840px] bg-white rounded-2xl shadow-2xl border border-[#004B24]/15 p-6 mt-1 overflow-hidden"
                    >
                      <div className="grid grid-cols-12 gap-6">
                        {/* Columnas de navegación del Mega Menú */}
                        <div className="col-span-7 lg:col-span-8 grid grid-cols-2 gap-6">
                          {menuData.columns.map((col: any, colIdx: number) => (
                            <motion.div
                              key={colIdx}
                              variants={shouldReduceMotion ? undefined : megaMenuColumnVariants}
                              className="space-y-3"
                            >
                              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#004B24] border-b border-[#004B24]/10 pb-1.5">
                                {col.title}
                              </h4>
                              <ul className="space-y-2">
                                {col.links.map((link: any, linkIdx: number) => {
                                  const linkHref = link.subcategory
                                    ? `/categoria/${item.id === "vitaminas_minerales" ? "vitaminas-y-minerales" : item.id}?sub=${link.subcategory}`
                                    : `/categoria/${item.id === "vitaminas_minerales" ? "vitaminas-y-minerales" : item.id}?tag=${link.tag}`;
                                  return (
                                    <li key={linkIdx}>
                                      <Link
                                        href={linkHref}
                                        onClick={() => setActiveMenu(null)}
                                        className="text-xs font-semibold text-[#031B03]/80 hover:text-[#004B24] hover:translate-x-1 transition-all inline-block py-0.5"
                                      >
                                        {link.label}
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            </motion.div>
                          ))}
                        </div>

                        {/* Tarjeta de Producto/Combo Destacado dentro del Mega Menú */}
                        <div className="col-span-5 lg:col-span-4 bg-[#EAF6EE] rounded-xl p-4 flex flex-col justify-between border border-[#108A11]/25">
                          {menuData.featured ? (
                            <div>
                              <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#004B24] uppercase tracking-wide mb-2">
                                <Sparkles size={12} className="text-[#108A11]" />
                                <span>Destacado de la semana</span>
                              </div>
                              <div className="aspect-video w-full rounded-lg overflow-hidden bg-white mb-3 shadow-sm border border-[#004B24]/10">
                                <img
                                  src={getPrimaryProductImage(menuData.featured.imageUrl, "/logo.png", 480)}
                                  alt={menuData.featured.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                                />
                              </div>
                              <h5 className="font-bold text-xs text-[#031B03] line-clamp-2 mb-1">
                                {menuData.featured.name}
                              </h5>
                              <div className="flex items-baseline gap-2 mb-3">
                                <span className="font-extrabold text-sm text-[#004B24]">
                                  {formatCurrency(
                                    menuData.featured.discountPrice > 0 && menuData.featured.discountPrice < menuData.featured.salePrice
                                      ? menuData.featured.discountPrice
                                      : menuData.featured.salePrice
                                  )}
                                </span>
                                {menuData.featured.discountPrice > 0 && menuData.featured.discountPrice < menuData.featured.salePrice && (
                                  <span className="text-[11px] text-[#031B03]/50 line-through">
                                    {formatCurrency(menuData.featured.salePrice)}
                                  </span>
                                )}
                              </div>
                              <Link
                                href={`/producto/${menuData.featured.id}`}
                                onClick={() => setActiveMenu(null)}
                                className="w-full text-center inline-flex items-center justify-center gap-1.5 bg-[#004B24] hover:bg-[#031B03] text-white text-xs font-bold py-2 px-3 rounded-lg transition-colors"
                              >
                                <span>Ver detalle</span>
                                <ArrowRight size={12} />
                              </Link>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center h-full text-center p-3">
                              <span className="text-xs font-bold text-[#004B24]">Calidad Garantizada</span>
                              <p className="text-[11px] text-[#031B03]/70 mt-1">
                                Ingredientes 100% trazables y certificados.
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer inferior del desplegable */}
                      <div className="mt-4 pt-3 border-t border-[#004B24]/10 flex items-center justify-between text-xs">
                        <span className="text-[#031B03]/60 text-[11px]">
                          Asesoría nutricional personalizada vía WhatsApp
                        </span>
                        <Link
                          href={item.href}
                          onClick={() => setActiveMenu(null)}
                          className="font-bold text-[#004B24] hover:text-[#031B03] inline-flex items-center gap-1 text-xs"
                        >
                          Ver toda la categoría {item.label} →
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

import React from "react";
import { Link, useLocation } from "wouter";
import { Home, Compass, Heart, ShoppingBag } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useFavorites } from "@/contexts/FavoritesContext";

export function BottomNav() {
  const [location] = useLocation();
  const { totalItems, openDrawer } = useCart();
  const { totalFavorites } = useFavorites();

  const navItems = [
    { label: "Inicio", href: "/", icon: Home },
    { label: "Catálogo", href: "/catalogo", icon: Compass },
    { label: "Favoritos", href: "/favoritos", icon: Heart, badge: totalFavorites },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#004B24]/10 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-2 py-1.5 pb-safe">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {navItems.map((item) => {
          const isActive = location === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all relative ${
                isActive
                  ? "text-[#004B24] font-extrabold scale-105"
                  : "text-[#031B03]/60 hover:text-[#004B24]"
              }`}
            >
              <div className="relative">
                <Icon size={21} strokeWidth={isActive ? 2.5 : 2} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 bg-[#FF7006] text-white text-[10px] font-extrabold w-4 h-4 rounded-full flex items-center justify-center shadow-xs">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight">{item.label}</span>
            </Link>
          );
        })}

        {/* Botón Carrito interactivo que abre el Drawer */}
        <button
          onClick={openDrawer}
          className="flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all relative text-[#031B03]/60 hover:text-[#004B24]"
          aria-label="Abrir Carrito"
        >
          <div className="relative">
            <ShoppingBag size={21} strokeWidth={2} />
            {totalItems > 0 && (
              <span className="absolute -top-1.5 -right-2.5 bg-[#FF7006] text-white text-[10px] font-extrabold min-w-4 h-4 px-1 rounded-full flex items-center justify-center shadow-xs">
                {totalItems}
              </span>
            )}
          </div>
          <span className="text-[10px] mt-0.5 tracking-tight">Carrito</span>
        </button>
      </div>
    </nav>
  );
}

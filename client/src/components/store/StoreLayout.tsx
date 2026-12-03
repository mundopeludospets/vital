import React from "react";
import { StoreHeader } from "./StoreHeader";
import { StoreFooter } from "./StoreFooter";
import { CartDrawer } from "./CartDrawer";
import { FloatingWhatsApp } from "./FloatingWhatsApp";
import { BottomNav } from "./BottomNav";

interface StoreLayoutProps {
  children: React.ReactNode;
}

export function StoreLayout({ children }: StoreLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F5F9F6] text-[#031B03] font-['Manrope'] selection:bg-[#108A11]/30 selection:text-[#031B03] pb-16 md:pb-0">
      {/* Header Sticky con Utility Bar y Mega Menú */}
      <StoreHeader />

      {/* Drawer lateral de Carrito */}
      <CartDrawer />

      {/* Contenido principal de la página */}
      <main className="flex-1 w-full">{children}</main>

      {/* Footer de Marca */}
      <StoreFooter />

      {/* Barra de navegación inferior móvil */}
      <BottomNav />

      {/* Botón flotante de WhatsApp — siempre visible */}
      <FloatingWhatsApp />
    </div>
  );
}

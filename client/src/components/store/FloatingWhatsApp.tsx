import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, MessageCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useCart } from "@/contexts/CartContext";

export function FloatingWhatsApp() {
  const [showTooltip, setShowTooltip] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const { data: settings } = trpc.store.getSettings.useQuery();
  const { isDrawerOpen } = useCart();

  const phone = settings?.whatsappPhone || "59170000000";
  const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(
    "¡Hola Vitalia! Me gustaría saber más sobre sus suplementos naturales. ¿Me pueden asesorar?"
  )}`;

  // Muestra el tooltip automáticamente a los 3 s de cargar la página
  useEffect(() => {
    const t = setTimeout(() => {
      if (!dismissed) setShowTooltip(true);
    }, 3000);
    return () => clearTimeout(t);
  }, [dismissed]);

  const handleDismiss = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowTooltip(false);
    setDismissed(true);
  };

  // Si el carrito está abierto, ocultamos el botón flotante para no tapar el total ni el botón de checkout
  if (isDrawerOpen) {
    return null;
  }

  return (
    <div className="fixed bottom-24 right-4 z-30 md:bottom-8 md:right-6 flex flex-col items-end gap-2">
      {/* Tooltip persuasivo */}
      <AnimatePresence>
        {showTooltip && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            transition={{ type: "spring", stiffness: 300, damping: 24 }}
            className="relative bg-white rounded-2xl shadow-xl border border-[#004B24]/15 p-3.5 max-w-[220px] text-left"
          >
            {/* Puntero */}
            <div className="absolute -bottom-2 right-5 w-4 h-4 bg-white border-r border-b border-[#004B24]/15 rotate-45" />

            {/* Botón cerrar */}
            <button
              onClick={handleDismiss}
              className="absolute top-2 right-2 text-[#031B03]/40 hover:text-[#031B03] transition-colors"
              aria-label="Cerrar"
            >
              <X size={14} />
            </button>

            <div className="flex items-center gap-2 mb-1.5 pr-4">
              {/* Indicador online */}
              <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#108A11] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#108A11]" />
              </span>
              <span className="text-[11px] font-extrabold text-[#108A11] uppercase tracking-wide">
                En línea ahora
              </span>
            </div>
            <p className="text-xs text-[#031B03]/80 font-semibold leading-snug">
              ¿Tienes dudas sobre qué suplemento elegir?{" "}
              <span className="text-[#004B24]">
                Escríbenos y te asesoramos gratis 🌿
              </span>
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Botón principal WhatsApp */}
      <motion.a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setShowTooltip(false)}
        className="relative flex items-center justify-center w-14 h-14 rounded-full bg-[#25D366] shadow-lg shadow-[#25D366]/40 text-white"
        aria-label="Chatea con Vitalia por WhatsApp"
      >
        {/* Onda pulsante exterior */}
        <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-30" />
        <MessageCircle size={28} strokeWidth={2} />

        {/* Badge naranja "¡Hola!" */}
        <span className="absolute -top-1 -right-1 bg-[#FF7006] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full shadow-sm leading-none">
          ¡Hola!
        </span>
      </motion.a>
    </div>
  );
}

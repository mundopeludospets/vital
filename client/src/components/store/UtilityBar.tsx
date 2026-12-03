import React from "react";
import { Phone, Shield, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";

export function UtilityBar() {
  const { user } = useAuth();
  const { data: settings } = trpc.store.getSettings.useQuery();

  const announcement =
    settings?.announcementText ||
    "🚚 Envíos a todo el país • Coordinación directa por WhatsApp • Suplementos 100% naturales";
  const whatsappPhone = settings?.whatsappPhone || "59170000000";

  return (
    <div className="bg-[#031B03] text-white text-xs font-medium py-2 px-4 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Enlace WhatsApp / Soporte en mobile/desktop */}
        <div className="hidden sm:flex items-center gap-2">
          <a
            href={`https://wa.me/${whatsappPhone}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 hover:text-[#FF7006] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#FF7006] rounded"
          >
            <Phone size={13} className="text-[#FF7006]" />
            <span>Asesoría directa: +{whatsappPhone}</span>
          </a>
        </div>

        {/* Mensaje central rotativo / destacado */}
        <div className="flex-1 text-center truncate">
          <span className="inline-block tracking-wide text-white/90">{announcement}</span>
        </div>

        {/* Acceso para el personal / Administrador si tiene sesión */}
        <div className="flex items-center gap-3">
          {user ? (
            <Link
              href="/orders"
              className="inline-flex items-center gap-1.5 bg-[#004B24] hover:bg-[#108A11] text-white px-2.5 py-0.5 rounded-full font-semibold transition-all hover:scale-105"
            >
              <Shield size={12} />
              <span>Panel Interno</span>
              <ArrowRight size={10} />
            </Link>
          ) : (
            <Link
              href="/login"
              className="text-white/70 hover:text-white transition-colors"
            >
              Acceso Personal
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

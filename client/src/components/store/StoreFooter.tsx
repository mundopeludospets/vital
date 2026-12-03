import React from "react";
import { Link } from "wouter";
import { Phone, Mail, MapPin, ShieldCheck, Truck, RefreshCw, Heart } from "lucide-react";
import { LeafIcon } from "./LeafIcon";
import { trpc } from "@/lib/trpc";

export function StoreFooter() {
  const { data: settings } = trpc.store.getSettings.useQuery();
  const whatsappPhone = settings?.whatsappPhone || "59170000000";
  const contactEmail = settings?.contactEmail || "contacto@vitalia.bo";

  return (
    <footer className="bg-[#031B03] text-white pt-14 pb-8 font-['Manrope'] border-t-4 border-[#004B24]">
      <div className="max-w-7xl mx-auto px-4">
        {/* Pilares de garantía superiores */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pb-12 border-b border-white/10">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-white/10 text-[#108A11]">
              <Truck size={22} />
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-white">Envíos a Todo el País</h4>
              <p className="text-xs text-white/70 mt-1 leading-relaxed">
                Despachos diarios a Santa Cruz, La Paz, Cochabamba y todo el territorio nacional.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-white/10 text-[#108A11]">
              <ShieldCheck size={22} />
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-white">Pureza y Calidad 100%</h4>
              <p className="text-xs text-white/70 mt-1 leading-relaxed">
                Ingredientes limpios, sin rellenos innecesarios, libres de gluten y con análisis de lote.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-white/10 text-[#108A11]">
              <Phone size={22} />
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-white">Asesoría Nutricional</h4>
              <p className="text-xs text-white/70 mt-1 leading-relaxed">
                Atención cercana y personalizada vía WhatsApp para ayudarte a elegir tu suplemento ideal.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-white/10 text-[#108A11]">
              <RefreshCw size={22} />
            </div>
            <div>
              <h4 className="font-extrabold text-sm text-white">Stock 100% Real</h4>
              <p className="text-xs text-white/70 mt-1 leading-relaxed">
                Conectado en tiempo real con nuestra bodega para garantizar disponibilidad inmediata.
              </p>
            </div>
          </div>
        </div>

        {/* Columnas principales de navegación */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 py-12 border-b border-white/10">
          {/* Columna Marca: Wordmark en texto Manrope 800 (regla: no logo oscuro sobre fondo oscuro) */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2">
              <LeafIcon size={26} color="#108A11" />
              <span className="font-extrabold text-2xl tracking-tight text-white">
                VITALIA
              </span>
            </div>
            <p className="text-xs text-white/80 leading-relaxed max-w-sm">
              Nutrición celular y suplementación natural de alta biodisponibilidad. Desarrollamos fórmulas limpias que potencian tu energía, recuperación y longevidad.
            </p>
            <div className="pt-2 text-xs space-y-1.5 text-white/90">
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-[#108A11]" />
                <span>Bolivia • Distribución Nacional</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={14} className="text-[#108A11]" />
                <a href={`https://wa.me/${whatsappPhone}`} target="_blank" rel="noopener noreferrer" className="hover:text-[#108A11] transition-colors">
                  +{whatsappPhone}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail size={14} className="text-[#108A11]" />
                <a href={`mailto:${contactEmail}`} className="hover:text-[#108A11] transition-colors">
                  {contactEmail}
                </a>
              </div>
            </div>
          </div>

          {/* Categorías */}
          <div className="space-y-3">
            <h5 className="font-extrabold text-xs uppercase tracking-wider text-[#108A11]">
              Suplementos
            </h5>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/categoria/proteinas" className="text-white/80 hover:text-white transition-colors">
                  Proteínas Vegetales y Aisladas
                </Link>
              </li>
              <li>
                <Link href="/categoria/vitaminas-y-minerales" className="text-white/80 hover:text-white transition-colors">
                  Citrato de Magnesio y Vitaminas
                </Link>
              </li>
              <li>
                <Link href="/categoria/bienestar-natural" className="text-white/80 hover:text-white transition-colors">
                  Ashwagandha y Melena de León
                </Link>
              </li>
              <li>
                <Link href="/categoria/packs" className="text-white/80 hover:text-white transition-colors">
                  Packs y Curas de Longevidad
                </Link>
              </li>
              <li>
                <Link href="/ofertas" className="text-[#FF7006] hover:text-[#FF7006]/80 font-bold transition-colors">
                  🔥 Productos en Oferta
                </Link>
              </li>
            </ul>
          </div>

          {/* Ayuda y Contacto */}
          <div className="space-y-3">
            <h5 className="font-extrabold text-xs uppercase tracking-wider text-[#108A11]">
              Atención al Cliente
            </h5>
            <ul className="space-y-2 text-xs text-white/80">
              <li>
                <a
                  href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent("Hola Vitalia, tengo una consulta sobre las formas de pago y envío.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Formas de Pago (QR / Transferencia)
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${whatsappPhone}?text=${encodeURIComponent("Hola Vitalia, ¿cuál es el tiempo de entrega estimado para mi ciudad?")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Tiempos de Despacho
                </a>
              </li>
              <li>
                <Link href="/catalogo?favorites=true" className="hover:text-white transition-colors">
                  Mis Favoritos
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white transition-colors">
                  Acceso Personal Interno
                </Link>
              </li>
            </ul>
          </div>

          {/* Compromiso Vitalia */}
          <div className="space-y-3">
            <h5 className="font-extrabold text-xs uppercase tracking-wider text-[#108A11]">
              Garantía Vitalia
            </h5>
            <p className="text-xs text-white/70 leading-relaxed">
              Todos nuestros lotes son analizados para certificar concentración activa de principios botánicos y ausencia de metales pesados.
            </p>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-xs">
              <span className="font-bold text-white block mb-0.5">¿Dudas con tu dosis?</span>
              <span className="text-white/70 text-[11px] block">
                Escríbenos directamente por WhatsApp y te orientamos sin costo.
              </span>
            </div>
          </div>
        </div>

        {/* Barra de Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-white/60">
          <p>© {new Date().getFullYear()} Vitalia Nutrición & Suplementos Naturales. Todos los derechos reservados.</p>
          <div className="flex items-center gap-1 text-white/80">
            <span>Hecho con</span>
            <Heart size={12} className="text-[#FF7006] fill-[#FF7006]" />
            <span>para una vida en equilibrio</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

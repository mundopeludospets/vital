import React, { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Store, Phone, MessageSquare, AlertCircle, Save, CheckCircle, Globe, Shield, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function StoreSettings() {
  const { data: settings, isLoading, refetch } = trpc.storeSettings.get.useQuery();

  const [whatsappPhone, setWhatsappPhone] = useState("");
  const [whatsappDefaultMessage, setWhatsappDefaultMessage] = useState("");
  const [announcementText, setAnnouncementText] = useState("");
  const [currencySymbol, setCurrencySymbol] = useState("Bs.");
  const [minOrderAmount, setMinOrderAmount] = useState(0);
  const [storeStatus, setStoreStatus] = useState<"open" | "closed">("open");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  useEffect(() => {
    if (settings) {
      setWhatsappPhone(settings.whatsappPhone || "");
      setWhatsappDefaultMessage(settings.whatsappDefaultMessage || "");
      setAnnouncementText(settings.announcementText || "");
      setCurrencySymbol(settings.currencySymbol || "Bs.");
      setMinOrderAmount(settings.minOrderAmount || 0);
      setStoreStatus((settings.storeStatus as any) || "open");
      setContactEmail(settings.contactEmail || "");
      setContactPhone(settings.contactPhone || "");
    }
  }, [settings]);

  const updateMutation = trpc.storeSettings.update.useMutation({
    onSuccess: () => {
      toast.success("Configuración de la tienda actualizada correctamente");
      refetch();
    },
    onError: (err) => {
      toast.error("Error al guardar:", { description: err.message });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate({
      whatsappPhone,
      whatsappDefaultMessage,
      announcementText,
      currencySymbol,
      minOrderAmount: Number(minOrderAmount),
      storeStatus,
      contactEmail,
      contactPhone,
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 max-w-4xl mx-auto font-['Manrope']">
        <p>Cargando configuración...</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6 font-['Manrope']">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#004B24] uppercase tracking-wider mb-1">
            <Store size={16} />
            <span>Módulo Administrativo</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#031B03]">
            Configuración de la Tienda Online
          </h1>
          <p className="text-xs text-[#031B03]/60 mt-1">
            Controla los parámetros públicos de la tienda, número de WhatsApp para pedidos y anuncios.
          </p>
        </div>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-[#EAF6EE] hover:bg-[#108A11]/20 text-[#004B24] text-xs font-bold px-4 py-2 rounded-xl border border-[#004B24]/20 transition-all self-start sm:self-auto"
        >
          <Globe size={15} />
          <span>Ver Tienda Pública</span>
        </a>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card: WhatsApp y Pedidos */}
        <Card className="border border-[#004B24]/15 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-extrabold text-[#004B24] flex items-center gap-2">
              <Phone size={18} />
              Recepción de Pedidos por WhatsApp
            </CardTitle>
            <CardDescription className="text-xs">
              Número al que se enviará automáticamente el mensaje estructurado cuando los clientes finalicen su carrito.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#031B03] mb-1">
                  Número de WhatsApp (con código de país sin +)
                </label>
                <Input
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="59170000000"
                  required
                />
                <span className="text-[11px] text-[#031B03]/60 mt-1 block">
                  Ej. 59170012345 (Bolivia)
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#031B03] mb-1">
                  Símbolo de Moneda
                </label>
                <Input
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  placeholder="Bs."
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#031B03] mb-1">
                Encabezado predeterminado para el mensaje de WhatsApp
              </label>
              <Textarea
                rows={2}
                value={whatsappDefaultMessage}
                onChange={(e) => setWhatsappDefaultMessage(e.target.value)}
                placeholder="¡Hola Vitalia! Quiero confirmar mi pedido de la tienda online:"
              />
            </div>
          </CardContent>
        </Card>

        {/* Card: Anuncios y Barra Superior */}
        <Card className="border border-[#004B24]/15 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-extrabold text-[#004B24] flex items-center gap-2">
              <MessageSquare size={18} />
              Barra Superior de Avisos (Utility Bar)
            </CardTitle>
            <CardDescription className="text-xs">
              Mensaje fijo o promocional que aparece en la franja verde superior de todo el sitio web.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#031B03] mb-1">
                Texto del Anuncio
              </label>
              <Input
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="🚚 Envíos a todo el país • Coordinación directa por WhatsApp • Productos 100% naturales"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#031B03] mb-1">
                  Estado de la Tienda
                </label>
                <select
                  value={storeStatus}
                  onChange={(e) => setStoreStatus(e.target.value as any)}
                  className="w-full h-10 px-3 py-2 rounded-md border border-input bg-background text-xs font-medium"
                >
                  <option value="open">Abierta al Público (Ventas activas)</option>
                  <option value="closed">En Mantenimiento (Pausada)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#031B03] mb-1">
                  Monto Mínimo de Pedido (0 = Sin mínimo)
                </label>
                <Input
                  type="number"
                  min={0}
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(Number(e.target.value))}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card: Contacto y Soporte */}
        <Card className="border border-[#004B24]/15 shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-extrabold text-[#004B24] flex items-center gap-2">
              <Shield size={18} />
              Datos de Contacto del Footer
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#031B03] mb-1">
                Correo Electrónico de Contacto
              </label>
              <Input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contacto@vitalia.bo"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#031B03] mb-1">
                Teléfono de Asistencia Telefónica
              </label>
              <Input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+591 70000000"
              />
            </div>
          </CardContent>
        </Card>

        {/* Botón Guardar */}
        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={updateMutation.isPending}
            className="bg-[#004B24] hover:bg-[#031B03] text-white font-bold px-8 py-2.5 rounded-xl shadow-md"
          >
            {updateMutation.isPending ? (
              <RefreshCw size={16} className="animate-spin mr-2" />
            ) : (
              <Save size={16} className="mr-2" />
            )}
            <span>Guardar Configuración</span>
          </Button>
        </div>
      </form>
    </div>
  );
}

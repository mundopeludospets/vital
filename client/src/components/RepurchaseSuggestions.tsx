import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageSquare, Calendar, RefreshCcw, User, Repeat } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";

export function RepurchaseSuggestions() {
  const { data: suggestions, isLoading } = trpc.customers.getRepurchaseSuggestions.useQuery();
  const [filterMode, setFilterMode] = useState<"all" | "overdue" | "weekly">("all");

  if (isLoading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse bg-muted/50">
            <div className="h-32" />
          </Card>
        ))}
      </div>
    );
  }

  if (!suggestions || suggestions.length === 0) {
    return (
      <Card className="border-dashed bg-muted/20">
        <CardContent className="flex flex-col items-center justify-center py-10 text-center">
          <RefreshCcw className="mb-4 h-10 w-10 text-muted-foreground/50" />
          <p className="text-lg font-medium text-muted-foreground">No hay sugerencias para hoy</p>
          <p className="text-sm text-muted-foreground">Vuelve mañana para ver quién debería recomprar.</p>
        </CardContent>
      </Card>
    );
  }

  const handleWhatsApp = (s: any, mode: "repurchase" | "subscription" = "repurchase") => {
    const message =
      mode === "subscription"
        ? `Hola ${s.customerName} 🌿, en Vitalia vimos que pides cada ~${s.avgDays} días. ¿Te gustaría activar nuestro *Plan Semanal / Quincenal* con entrega programada y prioridad de stock? Responde *SÍ* y te reservamos tu lote fresco.`
        : `Hola ${s.customerName}, te escribimos de Vitalia. 🌿 Notamos que ya pasaron ${s.daysSinceLastOrder} días desde tu última compra. ¿Te gustaría que te agendemos un pedido para mañana? ¡Quedamos atentos! 😊`;
    const encodedMessage = encodeURIComponent(message);
    const phone = s.customerWhatsapp || s.customerPhone;
    if (!phone) return;
    
    const cleanPhone = phone.replace(/\D/g, "");
    window.open(`https://wa.me/${cleanPhone}?text=${encodedMessage}`, "_blank");
  };

  const filteredSuggestions = suggestions.filter((s: any) => {
    if (filterMode === "overdue") return Number(s.daysSinceLastOrder || 0) >= Number(s.avgDays || 0);
    if (filterMode === "weekly") return Number(s.avgDays || 0) <= 10;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Clientes por Reponer Esta Semana</h2>
          <p className="text-muted-foreground">Motor de recurrencia y suscripción proactiva por WhatsApp según frecuencia habitual.</p>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          {[
            { id: "all" as const, label: `Todos (${suggestions.length})` },
            { id: "overdue" as const, label: "Atrasados" },
            { id: "weekly" as const, label: "Ciclo Semanal" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                filterMode === tab.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredSuggestions.map((s) => {
          const overdueDays = Math.max(0, Number(s.daysSinceLastOrder || 0) - Number(s.avgDays || 0));
          return (
          <Card key={s.customerId} className="overflow-hidden border-blue-100 bg-white shadow-sm transition-all hover:shadow-md">
            <CardHeader className="pb-2">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{s.customerName}</CardTitle>
                    <CardDescription className="text-xs">ID: {s.customerId}</CardDescription>
                  </div>
                </div>
                {overdueDays > 0 ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                    +{overdueDays}d atraso
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                    En ciclo
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="font-medium text-muted-foreground">Frecuencia</p>
                  <p className="mt-1 flex items-center gap-1 font-bold text-slate-900 text-sm">
                    <RefreshCcw className="h-3 w-3 text-blue-500" />
                    Cada {s.avgDays} días
                  </p>
                </div>
                <div className="rounded-lg bg-orange-50 p-2">
                  <p className="font-medium text-muted-foreground">Sin comprar</p>
                  <p className="mt-1 flex items-center gap-1 font-bold text-orange-700 text-sm">
                    <Calendar className="h-3 w-3" />
                    {s.daysSinceLastOrder} días
                  </p>
                </div>
              </div>

              <div className="border-t border-dashed pt-3 space-y-2">
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  Último pedido: {format(new Date(s.lastOrderDate), "d 'de' MMMM", { locale: es })}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button 
                    onClick={() => handleWhatsApp(s, "repurchase")}
                    className="w-full gap-1.5 text-xs bg-[#25D366] hover:bg-[#128C7E] text-white border-none"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Reponer
                  </Button>
                  <Button 
                    variant="outline"
                    onClick={() => handleWhatsApp(s, "subscription")}
                    className="w-full gap-1.5 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  >
                    <Repeat className="h-3.5 w-3.5" />
                    Plan Semanal
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          );
        })}
      </div>
    </div>
  );
}

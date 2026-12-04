import React, { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { formatCurrency } from "@/lib/currency";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertTriangle,
  Package,
  TrendingDown,
  Search,
  Truck,
  Hourglass,
  Box,
  Wine,
  FlaskConical,
  HelpCircle,
  PlusCircle,
  Calendar,
  FileDown,
} from "lucide-react";

export interface WasteHistoryViewProps {
  onOpenRegisterDialog: () => void;
}

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  rotura_almacen: AlertTriangle,
  rotura_transporte: Truck,
  vencimiento_fermentacion: Hourglass,
  defecto_empaque: Box,
  degustacion_muestras: Wine,
  calidad_descarte: FlaskConical,
  otro: HelpCircle,
};

const CATEGORY_COLORS: Record<string, string> = {
  rotura_almacen: "bg-amber-50 text-amber-700 border-amber-200",
  rotura_transporte: "bg-orange-50 text-orange-700 border-orange-200",
  vencimiento_fermentacion: "bg-rose-50 text-rose-700 border-rose-200",
  defecto_empaque: "bg-violet-50 text-violet-700 border-violet-200",
  degustacion_muestras: "bg-blue-50 text-blue-700 border-blue-200",
  calidad_descarte: "bg-pink-50 text-pink-700 border-pink-200",
  otro: "bg-slate-50 text-slate-700 border-slate-200",
};

export function WasteHistoryView({ onOpenRegisterDialog }: WasteHistoryViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  const { data, isLoading, refetch } = trpc.inventory.getWasteSummary.useQuery({
    category: selectedCategory !== "all" ? selectedCategory : undefined,
  });

  const records = data?.records || [];
  const totalUnits = data?.totalUnits || 0;
  const totalLossCents = data?.totalLossCents || 0;
  const byCategory = data?.byCategory || {};

  // Filtro de búsqueda local
  const filteredRecords = useMemo(() => {
    if (!searchTerm.trim()) return records;
    const term = searchTerm.toLowerCase();
    return records.filter(
      (r: any) =>
        r.productName?.toLowerCase().includes(term) ||
        r.productCode?.toLowerCase().includes(term) ||
        r.categoryLabel?.toLowerCase().includes(term) ||
        r.responsiblePerson?.toLowerCase().includes(term) ||
        r.notes?.toLowerCase().includes(term)
    );
  }, [records, searchTerm]);

  // Encontrar categoría principal
  const topCategory = useMemo(() => {
    const entries = Object.entries(byCategory);
    if (entries.length === 0) return null;
    entries.sort((a: any, b: any) => b[1].units - a[1].units);
    return entries[0][1];
  }, [byCategory]);

  const formatDate = (dateInput: any) => {
    if (!dateInput) return "—";
    const d = new Date(dateInput);
    return d.toLocaleString("es-BO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. KPIs de Mermas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="rounded-3xl border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-rose-50/50 border border-rose-100 p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black text-rose-600 uppercase tracking-widest">
              Pérdida Económica Total
            </span>
            <div className="p-2 rounded-2xl bg-rose-100 text-rose-700">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-rose-950 tracking-tight font-mono">
            {formatCurrency(totalLossCents)}
          </p>
          <p className="text-[11px] text-rose-600/80 font-medium mt-1">
            Valor de coste de productos dados de baja
          </p>
        </Card>

        <Card className="rounded-3xl border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white p-5 border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Unidades Dadas de Baja
            </span>
            <div className="p-2 rounded-2xl bg-slate-50 text-slate-700">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <p className="text-3xl font-black text-slate-900 tracking-tight">
            {totalUnits} <span className="text-sm font-bold text-slate-400">uds.</span>
          </p>
          <p className="text-[11px] text-slate-400 font-medium mt-1">
            Total de frascos/insumos retirados
          </p>
        </Card>

        <Card className="rounded-3xl border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white p-5 border border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Causa Principal
            </span>
            <div className="p-2 rounded-2xl bg-amber-50 text-amber-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xl font-black text-slate-900 tracking-tight line-clamp-1">
            {topCategory?.label || "Sin registros"}
          </p>
          <p className="text-[11px] text-amber-600 font-bold mt-1">
            {topCategory ? `${topCategory.units} uds. (${topCategory.count} eventos)` : "0 eventos"}
          </p>
        </Card>

        <Card className="rounded-3xl border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-slate-900 text-white p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Acción Rápida
              </span>
            </div>
            <p className="text-sm font-bold text-slate-200">
              Registrar nuevo descarte
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Da de baja frascos rotos o vencidos
            </p>
          </div>
          <Button
            onClick={onOpenRegisterDialog}
            className="mt-3 w-full rounded-2xl h-10 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white gap-1.5 shadow-md shadow-rose-900/40"
          >
            <PlusCircle className="w-4 h-4" />
            Registrar Merma / Rotura
          </Button>
        </Card>
      </div>

      {/* 2. Desglose por Causa */}
      {Object.keys(byCategory).length > 0 && (
        <Card className="rounded-3xl border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white p-5 border border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              Distribución de Pérdidas por Causa
            </h3>
            <span className="text-xs text-slate-400 font-bold">
              {Object.keys(byCategory).length} categorías activas
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {Object.entries(byCategory).map(([catKey, info]: any) => {
              const Icon = CATEGORY_ICONS[catKey] || HelpCircle;
              const colorClass = CATEGORY_COLORS[catKey] || CATEGORY_COLORS.otro;
              return (
                <div
                  key={catKey}
                  className={`p-3.5 rounded-2xl border flex flex-col justify-between ${colorClass}`}
                >
                  <div className="flex items-center gap-1.5 mb-2">
                    <Icon className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-wider line-clamp-1">
                      {info.label}
                    </span>
                  </div>
                  <div>
                    <p className="text-lg font-black tracking-tight">{info.units} uds.</p>
                    <p className="text-[11px] font-bold opacity-80 font-mono">
                      {formatCurrency(info.lossCents)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* 3. Barra de Búsqueda y Filtros */}
      <Card className="rounded-2xl border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white p-3 border border-slate-100">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Buscar por producto, código, responsable o notas..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 pl-10 rounded-xl border-slate-100 bg-slate-50 text-xs w-full"
            />
          </div>

          <div className="w-full sm:w-56">
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="h-10 rounded-xl border-slate-200 text-xs">
                <SelectValue placeholder="Todas las causas" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="all">Todas las causas</SelectItem>
                <SelectItem value="rotura_almacen">💥 Rotura en Almacén</SelectItem>
                <SelectItem value="rotura_transporte">🚚 Rotura en Transporte</SelectItem>
                <SelectItem value="vencimiento_fermentacion">⏳ Vencimiento</SelectItem>
                <SelectItem value="defecto_empaque">📦 Defecto de Empaque</SelectItem>
                <SelectItem value="degustacion_muestras">🍷 Degustación / Muestras</SelectItem>
                <SelectItem value="calidad_descarte">🔬 Control de Calidad</SelectItem>
                <SelectItem value="otro">📝 Otro motivo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* 4. Tabla de Registros */}
      <Card className="rounded-3xl border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] bg-white overflow-hidden border border-slate-100">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="px-5 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Fecha / Registro
                </th>
                <th className="px-5 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Producto
                </th>
                <th className="px-5 py-3.5 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Baja (Uds.)
                </th>
                <th className="px-5 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Causa / Clasificación
                </th>
                <th className="px-5 py-3.5 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Pérdida Económica
                </th>
                <th className="px-5 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Responsable
                </th>
                <th className="px-5 py-3.5 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Observaciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400 text-xs">
                    Cargando historial de mermas...
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-slate-400 text-xs">
                    No hay registros de mermas con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r: any) => {
                  const Icon = CATEGORY_ICONS[r.wasteCategory] || HelpCircle;
                  const colorClass = CATEGORY_COLORS[r.wasteCategory] || CATEGORY_COLORS.otro;

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500 font-medium">
                        {formatDate(r.createdAt)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {r.imageUrl ? (
                            <img
                              src={String(r.imageUrl).split(",")[0].trim()}
                              alt={r.productName}
                              className="w-9 h-9 rounded-xl object-cover border border-slate-100"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-xs text-slate-800">{r.productName}</p>
                            <span className="text-[10px] text-slate-400 font-mono">
                              #{r.productCode || r.productId}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-black bg-rose-50 text-rose-700 border border-rose-100">
                          -{r.quantity} uds.
                        </span>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border ${colorClass}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {r.categoryLabel}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <span className="font-black text-xs text-rose-900 font-mono">
                          {formatCurrency(r.totalLossCents)}
                        </span>
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-600">
                        {r.responsiblePerson ? (
                          <span className="font-semibold text-slate-800">
                            {r.responsiblePerson}
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">En almacén</span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-xs text-slate-500 max-w-xs">
                        <p className="line-clamp-2">{r.notes || "—"}</p>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

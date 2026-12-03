import React, { useState, useMemo, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { formatCurrency } from "@/lib/currency";
import { toast } from "sonner";
import {
  AlertTriangle,
  Package,
  DollarSign,
  User,
  Truck,
  Hourglass,
  Box,
  Wine,
  FlaskConical,
  HelpCircle,
  CheckCircle2,
} from "lucide-react";

export interface RegisterWasteDialogProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedProductId?: number;
  preselectedBatchNumber?: string;
  onSuccess?: () => void;
}

const WASTE_CATEGORY_META = [
  {
    key: "rotura_almacen",
    label: "Rotura en Almacén / Manipulación",
    icon: AlertTriangle,
    color: "text-amber-600 bg-amber-50 border-amber-200",
    description: "Caída de caja o frasco roto durante almacenamiento o picking en bodega",
  },
  {
    key: "rotura_transporte",
    label: "Rotura en Ruta / Reparto",
    icon: Truck,
    color: "text-orange-600 bg-orange-50 border-orange-200",
    description: "Frasco roto en el vehículo o durante la entrega al cliente",
  },
  {
    key: "vencimiento_fermentacion",
    label: "Vencimiento o Sobrefermentación",
    icon: Hourglass,
    color: "text-red-600 bg-red-50 border-red-200",
    description: "Fecha de caducidad superada o gasificación/acidez fuera de estándar",
  },
  {
    key: "defecto_empaque",
    label: "Defecto de Empaque / Tapa / Sello",
    icon: Box,
    color: "text-violet-600 bg-violet-50 border-violet-200",
    description: "Tapa sin hermeticidad, etiqueta dañada o fisura de fábrica",
  },
  {
    key: "degustacion_muestras",
    label: "Degustación / Muestra Comercial",
    icon: Wine,
    color: "text-blue-600 bg-blue-50 border-blue-200",
    description: "Botellas abiertas para prospección comercial, ferias o degustación",
  },
  {
    key: "calidad_descarte",
    label: "Control de Calidad / Descarte",
    icon: FlaskConical,
    color: "text-pink-600 bg-pink-50 border-pink-200",
    description: "Lote rechazado en prueba de laboratorio o inspección sensorial",
  },
  {
    key: "otro",
    label: "Otro motivo",
    icon: HelpCircle,
    color: "text-slate-600 bg-slate-50 border-slate-200",
    description: "Cualquier otra causa debidamente justificada",
  },
] as const;

export function RegisterWasteDialog({
  isOpen,
  onClose,
  preselectedProductId,
  preselectedBatchNumber,
  onSuccess,
}: RegisterWasteDialogProps) {
  const utils = trpc.useUtils();

  const [productId, setProductId] = useState<number | null>(preselectedProductId || null);
  const [batchNumber, setBatchNumber] = useState<string>(preselectedBatchNumber || "");
  const [wasteCategory, setWasteCategory] = useState<string>("rotura_almacen");
  const [quantity, setQuantity] = useState<string>("");
  const [responsibleUserId, setResponsibleUserId] = useState<string>("none");
  const [notes, setNotes] = useState<string>("");

  // Cargar productos
  const { data: productsData } = trpc.inventory.getProductsWithStock.useQuery(undefined, {
    enabled: isOpen,
  });

  // Cargar personal / repartidores
  const { data: deliveryPersons } = trpc.users.listDeliveryPersons.useQuery(undefined, {
    enabled: isOpen,
  });

  // Mutación de registro
  const registerMutation = trpc.inventory.registerWaste.useMutation({
    onSuccess: (data) => {
      toast.success(data.message, {
        description: `Pérdida calculada: ${formatCurrency(data.totalLossCents)}`,
      });
      utils.inventory.listInventory.invalidate();
      utils.inventory.getProductsWithStock.invalidate();
      utils.inventory.getCatalogProductsForSale.invalidate();
      utils.inventory.getWasteSummary.invalidate();
      if (onSuccess) onSuccess();
      handleClose();
    },
    onError: (err) => {
      toast.error(`Error al registrar merma: ${err.message}`);
    },
  });

  useEffect(() => {
    if (preselectedProductId) {
      setProductId(preselectedProductId);
    }
    if (preselectedBatchNumber) {
      setBatchNumber(preselectedBatchNumber);
    }
  }, [preselectedProductId, preselectedBatchNumber, isOpen]);

  const selectedProduct = useMemo(() => {
    if (!productsData || !productId) return null;
    return (productsData as any[]).find((p: any) => p.id === productId) || null;
  }, [productsData, productId]);

  const parsedQty = Math.max(0, parseInt(quantity) || 0);

  // Pérdida calculada en centavos: usamos costo si existe, o precio de venta
  const estimatedLossCents = useMemo(() => {
    if (!selectedProduct || parsedQty <= 0) return 0;
    const unitPrice = selectedProduct.price || selectedProduct.salePrice || 0;
    return unitPrice * parsedQty;
  }, [selectedProduct, parsedQty]);

  const selectedCategoryMeta = useMemo(() => {
    return WASTE_CATEGORY_META.find((c) => c.key === wasteCategory) || WASTE_CATEGORY_META[0];
  }, [wasteCategory]);

  const handleClose = () => {
    setQuantity("");
    setNotes("");
    setResponsibleUserId("none");
    if (!preselectedProductId) setProductId(null);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) {
      toast.error("Selecciona un producto");
      return;
    }
    if (parsedQty <= 0) {
      toast.error("Ingresa una cantidad válida mayor a 0");
      return;
    }

    const availableStock = selectedProduct?.availableStock ?? selectedProduct?.stock ?? 0;
    if (parsedQty > availableStock) {
      // Advertencia si la cantidad de merma supera las disponibles
      const proceed = window.confirm(
        `Atención: La cantidad a dar de baja (${parsedQty} uds.) supera las existencias disponibles (${availableStock} uds.). ¿Deseas registrar la merma de todas formas?`
      );
      if (!proceed) return;
    }

    registerMutation.mutate({
      productId,
      quantity: parsedQty,
      wasteCategory: wasteCategory as any,
      batchNumber: batchNumber || undefined,
      responsibleUserId: responsibleUserId !== "none" ? Number(responsibleUserId) : undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-[540px] max-h-[92vh] overflow-y-auto rounded-3xl p-6 bg-white shadow-2xl">
        <DialogHeader className="space-y-1.5 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2 text-rose-600">
            <div className="p-2 rounded-2xl bg-rose-50 border border-rose-100">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
              Registrar Merma / Rotura
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500">
            Da de baja productos por rotura, vencimiento o defectos sin asociarlos a una venta comercial.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* 1. Selección de Producto */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Producto Afectado *</Label>
            <Select
              value={productId ? String(productId) : ""}
              onValueChange={(val) => setProductId(Number(val))}
            >
              <SelectTrigger className="h-11 rounded-2xl border-slate-200 bg-slate-50/50">
                <SelectValue placeholder="Seleccionar producto..." />
              </SelectTrigger>
              <SelectContent className="max-h-60 rounded-2xl">
                {(productsData as any[] | undefined)?.map((p: any) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    <div className="flex items-center justify-between gap-4 w-full">
                      <span className="font-medium text-xs text-slate-800">{p.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        (Disp: {p.availableStock ?? p.stock ?? 0} | Fís: {p.physicalStock ?? p.stock ?? 0})
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Ficha rápida del producto seleccionado */}
            {selectedProduct && (
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-slate-50 border border-slate-100 text-center">
                <div>
                  <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Disponible</p>
                  <p className="text-xs font-black text-emerald-700">
                    {selectedProduct.availableStock ?? selectedProduct.stock ?? 0} uds.
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest">Comprometido</p>
                  <p className="text-xs font-black text-amber-700">
                    {selectedProduct.committedStock ?? 0} uds.
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">En Bodega</p>
                  <p className="text-xs font-black text-slate-700">
                    {selectedProduct.physicalStock ?? selectedProduct.stock ?? 0} uds.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 2. Clasificación de Merma / Causa */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Clasificación / Causa de la Baja *</Label>
            <Select value={wasteCategory} onValueChange={setWasteCategory}>
              <SelectTrigger className="h-11 rounded-2xl border-slate-200 bg-slate-50/50">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                {WASTE_CATEGORY_META.map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <SelectItem key={cat.key} value={cat.key}>
                      <div className="flex items-center gap-2 py-0.5">
                        <Icon className="w-4 h-4 text-slate-500" />
                        <span className="text-xs font-semibold text-slate-800">{cat.label}</span>
                      </div>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <p className="text-[10px] text-slate-400 italic px-1">
              {selectedCategoryMeta.description}
            </p>
          </div>

          {/* 3. Cantidad y Cálculo de Pérdida */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Cantidad a Dar de Baja *</Label>
              <div className="relative">
                <Input
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Ej. 2"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="h-11 rounded-2xl border-slate-200 bg-slate-50/50 pr-12 font-bold text-sm"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                  Uds.
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700">Pérdida Económica Estimada</Label>
              <div className="h-11 px-3.5 rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-700 flex items-center gap-1">
                  <DollarSign className="w-3.5 h-3.5" />
                  Impacto:
                </span>
                <span className="text-sm font-black text-rose-900 font-mono">
                  {formatCurrency(estimatedLossCents)}
                </span>
              </div>
            </div>
          </div>

          {/* 4. Responsable o Personal Involucrado (Opcional) */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              Personal / Repartidor Involucrado <span className="text-[10px] font-normal text-slate-400">(Opcional)</span>
            </Label>
            <Select value={responsibleUserId} onValueChange={setResponsibleUserId}>
              <SelectTrigger className="h-11 rounded-2xl border-slate-200 bg-slate-50/50">
                <SelectValue placeholder="Seleccionar chofer / encargado..." />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="none">
                  <span className="text-slate-400 text-xs">Sin responsable específico / En almacén</span>
                </SelectItem>
                {(deliveryPersons as any[] | undefined)?.map((u: any) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-xs font-medium text-slate-800">{u.name || u.username}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 5. Notas y Justificación */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Observaciones / Justificación</Label>
            <Textarea
              rows={2}
              placeholder="Detalle cómo ocurrió la rotura o motivo del descarte..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="rounded-2xl border-slate-200 bg-slate-50/50 resize-none text-xs"
            />
          </div>

          <DialogFooter className="pt-2 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={registerMutation.isPending}
              className="rounded-2xl h-11 text-xs font-bold border-slate-200"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={registerMutation.isPending || !productId || parsedQty <= 0}
              className="rounded-2xl h-11 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-200 gap-1.5"
            >
              {registerMutation.isPending ? (
                "Registrando..."
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmar Baja de Inventario
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

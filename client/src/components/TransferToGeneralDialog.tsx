import React, { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Factory, ArrowDownLeft, CheckCircle2, PackageCheck } from "lucide-react";

export interface TransferToGeneralDialogProps {
  onSuccess?: () => void;
}

export function TransferToGeneralDialog({ onSuccess }: TransferToGeneralDialogProps) {
  const utils = trpc.useUtils();
  const [isOpen, setIsOpen] = useState(false);

  const [productId, setProductId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState<string>("5");
  const [batchRef, setBatchRef] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  // Obtener productos disponibles
  const { data: productsData } = trpc.inventory.getProductsWithStock.useQuery(undefined, {
    enabled: isOpen,
  });

  // Filtrar productos terminados o vendibles
  const finishedProducts = useMemo(() => {
    if (!productsData) return [];
    return (productsData as any[]).filter(
      (p: any) => p.category === "finished_product" || p.inCatalog === 1
    );
  }, [productsData]);

  const selectedProduct = useMemo(() => {
    if (!productId || !productsData) return null;
    return (productsData as any[]).find((p: any) => p.id === productId) || null;
  }, [productId, productsData]);

  const transferMutation = trpc.inventory.transferToGeneral.useMutation({
    onSuccess: (data) => {
      toast.success(
        `Traspaso ${data.transferNumber} completado exitosamente`,
        {
          description: `${quantity} unidades de ${selectedProduct?.name || "producto"} ingresadas a almacén general.`,
        }
      );
      utils.inventory.listInventory.invalidate();
      utils.inventory.getProductsWithStock.invalidate();
      utils.inventory.getCatalogProductsForSale.invalidate();
      utils.inventory.getTransfers.invalidate();
      if (onSuccess) onSuccess();
      handleClose();
    },
    onError: (err) => {
      toast.error(`Error al recibir de producción: ${err.message}`);
    },
  });

  const handleClose = () => {
    setIsOpen(false);
    setProductId(null);
    setQuantity("5");
    setBatchRef("");
    setNotes("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) {
      toast.error("Selecciona un producto terminado");
      return;
    }
    const numQty = parseInt(quantity, 10);
    if (!numQty || numQty <= 0) {
      toast.error("Ingresa una cantidad válida mayor a 0");
      return;
    }

    const fullNotes = [
      batchRef ? `Lote/Ref: ${batchRef}` : null,
      notes.trim() ? notes.trim() : null,
    ]
      .filter(Boolean)
      .join(" - ");

    transferMutation.mutate({
      items: [
        {
          productId,
          productName: selectedProduct?.name,
          quantity: numQty,
        },
      ],
      notes: fullNotes || "Ingreso de producto terminado desde planta",
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          className="gap-2 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 hover:text-emerald-800 transition-all font-bold"
          title="Recibir productos elaborados en planta hacia el almacén general"
        >
          <Factory className="h-4 w-4 text-emerald-600" />
          Recibir de Producción
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[500px] rounded-3xl p-6 bg-white shadow-2xl">
        <DialogHeader className="space-y-1.5 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2 text-emerald-600">
            <div className="p-2 rounded-2xl bg-emerald-50 border border-emerald-100">
              <PackageCheck className="w-5 h-5" />
            </div>
            <DialogTitle className="text-xl font-black text-slate-900 tracking-tight">
              Recibir de Producción
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-slate-500">
            Ingresa productos terminados elaborados en planta hacia el inventario general con comprobante oficial de traspaso.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Selección de Producto */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Producto Terminado *</Label>
            <Select
              value={productId ? String(productId) : ""}
              onValueChange={(val) => setProductId(Number(val))}
            >
              <SelectTrigger className="h-11 rounded-2xl border-slate-200 bg-slate-50/50">
                <SelectValue placeholder="Seleccionar producto (ej. Kéfir de Leche)..." />
              </SelectTrigger>
              <SelectContent className="max-h-60 rounded-2xl">
                {finishedProducts.map((p: any) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    <div className="flex items-center justify-between gap-4 w-full">
                      <span className="font-medium text-xs text-slate-800">{p.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        (Stock actual: {p.availableStock ?? p.stock ?? 0} uds.)
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedProduct && (
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50/50 border border-emerald-100/80 text-xs">
                <span className="text-slate-600">Stock actual en almacén:</span>
                <span className="font-bold text-emerald-800">
                  {selectedProduct.availableStock ?? selectedProduct.stock ?? 0} unidades
                </span>
              </div>
            )}
          </div>

          {/* Cantidad a Ingresar */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">Cantidad a Ingresar *</Label>
            <div className="relative">
              <Input
                type="number"
                min="1"
                step="1"
                placeholder="Ej. 5"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-11 rounded-2xl border-slate-200 bg-slate-50/50 pr-12 font-bold text-sm"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                Uds.
              </span>
            </div>
          </div>

          {/* Referencia de Lote o Fecha */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              Número de Lote / Fecha de Producción <span className="text-[10px] font-normal text-slate-400">(Opcional)</span>
            </Label>
            <Input
              placeholder="Ej. Lote 22/11/2026 20:23"
              value={batchRef}
              onChange={(e) => setBatchRef(e.target.value)}
              className="h-11 rounded-2xl border-slate-200 bg-slate-50/50 text-xs"
            />
          </div>

          {/* Observaciones */}
          <div className="space-y-1.5">
            <Label className="text-xs font-bold text-slate-700">
              Observaciones <span className="text-[10px] font-normal text-slate-400">(Opcional)</span>
            </Label>
            <Textarea
              rows={2}
              placeholder="Detalles adicionales del traspaso..."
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
              disabled={transferMutation.isPending}
              className="rounded-2xl h-11 text-xs font-bold border-slate-200"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={transferMutation.isPending || !productId || !parseInt(quantity, 10)}
              className="rounded-2xl h-11 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-200 gap-1.5"
            >
              {transferMutation.isPending ? (
                "Ingresando..."
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmar Ingreso a Almacén
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

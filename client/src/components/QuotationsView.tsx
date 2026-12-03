import { useState, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { formatCurrency } from "@/lib/currency";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { useIsMobile } from "@/hooks/useMobile";
import {
  Eye,
  Edit2,
  Plus,
  Minus,
  Trash2,
  Search,
  UserRound,
  FileText,
  Printer,
  CopyPlus,
  BadgePercent,
  Package,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type DiscountType = "none" | "percentage" | "fixed";

type CartItem = {
  productId: number;
  productName: string;
  productCode: string;
  stock: number;
  quantity: number;
  basePrice: number; // en centavos
  pricingType: "unit" | "wholesale" | "discount";
  discountType: DiscountType;
  discountValue: number; // % (0-100) cuando percentage, centavos cuando fixed
};

function getItemPricing(item: CartItem) {
  let finalUnitPrice = Math.max(0, Math.round(item.basePrice));
  if (item.discountType === "percentage") {
    const pct = Math.min(100, Math.max(0, item.discountValue));
    finalUnitPrice = Math.max(0, Math.round(item.basePrice * (1 - pct / 100)));
  } else if (item.discountType === "fixed") {
    finalUnitPrice = Math.max(0, item.basePrice - Math.max(0, Math.round(item.discountValue)));
  }
  return {
    finalUnitPrice,
    subtotal: finalUnitPrice * Math.max(1, item.quantity),
  };
}

export default function QuotationsView({ onSelectQuotation }: { onSelectQuotation?: (quotation: any, items: any[]) => void }) {
  const isMobile = useIsMobile();
  const utils = trpc.useUtils();

  const { data: products } = trpc.inventory.getProductsWithStock.useQuery();
  const { data: customers } = trpc.customers.list.useQuery();
  const { data: quotationsList, isLoading } = trpc.quotations.list.useQuery();
  const { data: nextQuotationData } = trpc.quotations.getNextNumber.useQuery();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingQuotationId, setEditingQuotationId] = useState<number | null>(null);
  const [editingQuotationNumber, setEditingQuotationNumber] = useState<string | null>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);

  const [detailQuotationId, setDetailQuotationId] = useState<number | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const [productSearch, setProductSearch] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [anonymousCustomerName, setAnonymousCustomerName] = useState("");
  const [globalDiscountType, setGlobalDiscountType] = useState<DiscountType>("none");
  // En centavos cuando es "fixed", en 0..100 cuando es "percentage"
  const [globalDiscountValue, setGlobalDiscountValue] = useState(0);
  const [notes, setNotes] = useState("");
  const [termsAndConditions, setTermsAndConditions] = useState("Validez de la cotización: 7 días hábiles. Precios sujetos a cambios sin previo aviso.");
  const [validUntil, setValidUntil] = useState("");
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const productSearchRef = useRef<HTMLInputElement>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const detailQuery = trpc.quotations.getDetails.useQuery(
    { quotationId: detailQuotationId ?? 0 },
    { enabled: isDetailOpen && detailQuotationId !== null }
  );

  const resetForm = () => {
    setEditingQuotationId(null);
    setEditingQuotationNumber(null);
    setProductSearch("");
    setCustomerSearch("");
    setSelectedCustomerId(null);
    setAnonymousCustomerName("");
    setGlobalDiscountType("none");
    setGlobalDiscountValue(0);
    setNotes("");
    setTermsAndConditions("Validez de la cotización: 7 días hábiles. Precios sujetos a cambios sin previo aviso.");
    setValidUntil("");
    setCartItems([]);
  };

  const createQuotationMutation = trpc.quotations.create.useMutation({
    onSuccess: async () => {
      toast.success("Cotización creada exitosamente");
      await utils.quotations.list.invalidate();
      await utils.quotations.getNextNumber.invalidate();
      setIsCreateOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast.error(error.message || "No se pudo crear la cotización");
    },
  });

  const updateQuotationMutation = trpc.quotations.update.useMutation({
    onSuccess: async () => {
      toast.success("Cotización actualizada exitosamente");
      await utils.quotations.list.invalidate();
      await utils.quotations.getDetails.invalidate();
      setIsCreateOpen(false);
      resetForm();
    },
    onError: (error) => {
      toast.error(error.message || "No se pudo actualizar la cotización");
    },
  });

  const updateStatusMutation = trpc.quotations.updateStatus.useMutation({
    onSuccess: async () => {
      toast.success("Estado actualizado");
      await utils.quotations.list.invalidate();
      await utils.quotations.getDetails.invalidate();
    },
    onError: (error) => {
      toast.error(error.message || "No se pudo actualizar el estado");
    },
  });

  const sellableProducts = useMemo(() => {
    if (!products) return [];
    return (products as any[]).filter(
      (product: any) => product.category === "finished_product" && product.status === "active"
    );
  }, [products]);

  const filteredProducts = useMemo(() => {
    const search = productSearch.trim().toLowerCase();
    return sellableProducts
      .filter((product: any) => !search || product.name.toLowerCase().includes(search) || product.code.toLowerCase().includes(search))
      .slice(0, 30);
  }, [sellableProducts, productSearch]);

  const filteredCustomers = useMemo(() => {
    if (!customers) return [];
    const search = customerSearch.trim().toLowerCase();
    if (!search) return [];
    return (customers as any[])
      .filter((customer: any) => customer.name.toLowerCase().includes(search))
      .slice(0, 8);
  }, [customers, customerSearch]);

  const populateFormForEdit = (quotation: any, items: any[]) => {
    setEditingQuotationId(quotation.id);
    setEditingQuotationNumber(quotation.quotationNumber || null);
    setSelectedCustomerId(quotation.customerId || null);
    setCustomerSearch(quotation.customerId ? (quotation.customerDisplayName || "") : "");
    setAnonymousCustomerName(quotation.customerId ? "" : (quotation.customerName || quotation.customerDisplayName || ""));
    setGlobalDiscountType((quotation.discountType as DiscountType) || "none");
    setGlobalDiscountValue(Number(quotation.discountValue) || 0);
    setNotes(quotation.notes || "");
    setTermsAndConditions(
      quotation.termsAndConditions || "Validez de la cotización: 7 días hábiles. Precios sujetos a cambios sin previo aviso."
    );
    setValidUntil(
      quotation.validUntil ? new Date(quotation.validUntil).toISOString().split("T")[0] : ""
    );

    setCartItems(
      (items || []).map((item: any) => {
        const catalogProduct = (products as any[])?.find((p: any) => p.id === item.productId);
        return {
          productId: Number(item.productId),
          productName: item.productName || catalogProduct?.name || "Producto",
          productCode: item.productCode || catalogProduct?.code || "",
          stock: catalogProduct?.stock ?? 0,
          quantity: Math.max(1, Number(item.quantity) || 1),
          basePrice: Math.max(0, Number(item.basePrice) || 0),
          pricingType: (item.pricingType as "unit" | "wholesale" | "discount") || "unit",
          discountType: (item.discountType as DiscountType) || "none",
          discountValue: Math.max(0, Number(item.discountValue) || 0),
        };
      })
    );
    setIsDetailOpen(false);
    setIsCreateOpen(true);
  };

  const handleOpenEdit = async (quotationId: number) => {
    try {
      setIsLoadingEdit(true);
      const data = await utils.quotations.getDetails.fetch({ quotationId });
      if (data) {
        populateFormForEdit(data.quotation, data.items);
      }
    } catch (error: any) {
      toast.error(error?.message || "No se pudo cargar la cotización para editar");
    } finally {
      setIsLoadingEdit(false);
    }
  };

  const computedCart = useMemo(() => {
    const items = cartItems.map((item) => {
      const { finalUnitPrice, subtotal } = getItemPricing(item);
      return { ...item, finalUnitPrice, subtotal };
    });

    const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    let globalDiscountAmount = 0;
    if (globalDiscountType === "percentage") {
      globalDiscountAmount = Math.min(subtotal, Math.round(subtotal * (Math.min(100, Math.max(0, globalDiscountValue)) / 100)));
    } else if (globalDiscountType === "fixed") {
      globalDiscountAmount = Math.min(subtotal, Math.max(0, Math.round(globalDiscountValue)));
    }
    const total = Math.max(0, subtotal - globalDiscountAmount);

    return { items, subtotal, globalDiscountAmount, total };
  }, [cartItems, globalDiscountType, globalDiscountValue]);

  const addProductToCart = (product: any) => {
    setCartItems((current) => {
      const existing = current.find((item) => item.productId === product.id);
      if (existing) {
        return current.map(item => item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [
        ...current,
        {
          productId: product.id,
          productName: product.name,
          productCode: product.code,
          stock: product.stock ?? 0,
          quantity: 1,
          basePrice: product.salePrice || 0,
          pricingType: "unit",
          discountType: "none",
          discountValue: 0,
        },
      ];
    });
    setProductSearch("");
  };

  const updateCartItemAtIndex = (index: number, changes: Partial<CartItem>) => {
    setCartItems((current) =>
      current.map((item, idx) => (idx === index ? { ...item, ...changes } : item))
    );
  };

  const replaceCartItemProduct = (index: number, newProductId: number) => {
    const newProd = sellableProducts.find((p: any) => p.id === newProductId);
    if (!newProd) return;
    setCartItems((current) =>
      current.map((item, idx) =>
        idx === index
          ? {
              ...item,
              productId: newProd.id,
              productName: newProd.name,
              productCode: newProd.code,
              stock: newProd.stock ?? 0,
              basePrice: newProd.salePrice || 0,
              pricingType: "unit",
            }
          : item
      )
    );
  };

  const removeCartItemAtIndex = (index: number) => {
    const itemToRemove = cartItems[index];
    setCartItems((current) => current.filter((_, idx) => idx !== index));

    if (itemToRemove) {
      toast("Producto eliminado", {
        description: `${itemToRemove.productName} retirado de la cotización.`,
        action: {
          label: "Deshacer",
          onClick: () =>
            setCartItems((current) => {
              const next = [...current];
              next.splice(index, 0, itemToRemove);
              return next;
            }),
        },
        duration: 5000,
      });
    }
  };

  const submitQuotation = () => {
    if (cartItems.length === 0) {
      toast.error("Agrega al menos un producto");
      return;
    }

    const payload = {
      customerId: selectedCustomerId || undefined,
      customerName: selectedCustomerId ? undefined : anonymousCustomerName.trim() || "Cliente anónimo",
      discountType: globalDiscountType,
      discountValue: Math.round(globalDiscountValue),
      notes,
      termsAndConditions,
      validUntil: validUntil || undefined,
      items: cartItems.map(item => ({
        productId: item.productId,
        pricingType: item.pricingType,
        quantity: Math.max(1, Math.trunc(item.quantity)),
        basePrice: Math.max(0, Math.round(item.basePrice)),
        discountType: item.discountType,
        discountValue: Math.round(item.discountValue),
      })),
    };

    if (editingQuotationId !== null) {
      updateQuotationMutation.mutate({
        quotationId: editingQuotationId,
        ...payload,
      });
    } else {
      createQuotationMutation.mutate(payload);
    }
  };

  const handleExportPDF = () => {
    if (!detailQuery.data || !printRef.current) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("El navegador bloqueó la nueva ventana. Por favor permite las ventanas emergentes.");
      return;
    }

    const htmlContent = printRef.current.innerHTML;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Cotizacion-${detailQuery.data.quotation.quotationNumber}</title>
          <style>
            body { 
              margin: 0; 
              padding: 0;
              font-family: sans-serif;
            }
            @media print {
              @page { margin: 15mm; }
              body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            }
          </style>
        </head>
        <body>
          <div style="padding: 20px; color: #111;">
            ${htmlContent}
          </div>
          <script>
            window.onload = () => {
              setTimeout(() => {
                window.print();
                window.close();
              }, 250);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleLoadToSale = () => {
    if (detailQuery.data && onSelectQuotation) {
      onSelectQuotation(detailQuery.data.quotation, detailQuery.data.items);
      toast.success("Cotización cargada para la venta");
      setIsDetailOpen(false);
    }
  };

  const isSaving = createQuotationMutation.isPending || updateQuotationMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 p-0 sm:p-2 md:p-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Cotizaciones</h1>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setIsCreateOpen(true);
          }}
          className="h-11 gap-2"
        >
          <FileText className="h-4 w-4" />
          Nueva Cotización
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial de Cotizaciones</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4 py-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex gap-4 animate-pulse items-center">
                  <Skeleton className="h-10 w-24" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-32" />
                  <Skeleton className="h-10 w-24 hidden md:block" />
                </div>
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Creado por</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Fecha</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(quotationsList as any[])?.map((q: any) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-semibold">{q.quotationNumber}</TableCell>
                    <TableCell>{q.customerDisplayName}</TableCell>
                    <TableCell>{q.creatorName}</TableCell>
                    <TableCell>
                      <Badge variant={q.status === 'accepted' ? 'default' : q.status === 'rejected' ? 'destructive' : 'secondary'}>
                        {q.status === 'accepted' ? 'Aceptada' : q.status === 'rejected' ? 'Rechazada' : 'Pendiente'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">{formatCurrency(q.total)}</TableCell>
                    <TableCell>{new Date(q.createdAt).toLocaleDateString("es-BO")}</TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isLoadingEdit}
                        onClick={() => handleOpenEdit(q.id)}
                      >
                        <Edit2 className="h-4 w-4 mr-1" /> Editar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDetailQuotationId(q.id);
                          setIsDetailOpen(true);
                        }}
                      >
                        <Eye className="h-4 w-4 mr-1" /> Ver
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {quotationsList?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="h-[300px]">
                      <Empty className="border-0 bg-transparent">
                        <EmptyHeader>
                          <EmptyMedia className="bg-indigo-50">
                            <FileText className="h-8 w-8 text-indigo-600" />
                          </EmptyMedia>
                          <EmptyTitle>No hay cotizaciones</EmptyTitle>
                          <EmptyDescription>
                            Aún no has creado ninguna cotización. Empieza ahora para enviarla a tus clientes.
                          </EmptyDescription>
                        </EmptyHeader>
                        <EmptyContent>
                          <Button
                            onClick={() => {
                              resetForm();
                              setIsCreateOpen(true);
                            }}
                            className="gap-2 bg-indigo-600 hover:bg-indigo-700"
                          >
                            <Plus className="h-4 w-4" />
                            Crear tu primera cotización
                          </Button>
                        </EmptyContent>
                      </Empty>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* CREATION / EDIT DIALOG */}
      <Dialog
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) resetForm();
        }}
      >
        <DialogContent
          className={
            isMobile
              ? "max-h-[94vh] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-[1.6rem] border-white/70 bg-white/95 p-4 sm:max-w-[calc(100vw-1.5rem)] sm:p-6"
              : "flex flex-col h-[90vh] w-[min(1280px,96vw)] sm:max-w-[min(1280px,96vw)] overflow-hidden rounded-[1.8rem] border-white/70 bg-white/95 p-0 gap-0"
          }
        >
          <DialogHeader className={isMobile ? "" : "border-b border-border/70 px-6 pt-5 pb-4 shrink-0"}>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <FileText className="h-5 w-5 text-indigo-600" />
              {editingQuotationId !== null
                ? `Editar Cotización${editingQuotationNumber ? ` - ${editingQuotationNumber}` : ""}`
                : `Nueva Cotización${nextQuotationData?.quotationNumber ? ` - ${nextQuotationData.quotationNumber}` : ""}`}
            </DialogTitle>
          </DialogHeader>

          <div className={isMobile ? "mt-6 space-y-6" : "grid min-h-0 flex-1 overflow-hidden gap-0 lg:grid-cols-[minmax(0,1fr)_360px]"}>
            {/* COLUMNA IZQUIERDA: Cliente, Productos Seleccionados (editables), Buscador, Términos */}
            <div className={isMobile ? "space-y-6" : "min-h-0 space-y-6 overflow-y-auto px-6 py-6"}>
              <Card className="border-indigo-100/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base text-indigo-900">Datos Principales</CardTitle>
                </CardHeader>
                <CardContent className={isMobile ? "grid gap-4" : "grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(240px,0.8fr)]"}>
                  <div className="space-y-2">
                    <Label>Buscar Cliente</Label>
                    <div className="relative">
                      <UserRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        value={customerSearch}
                        onChange={e => { setCustomerSearch(e.target.value); setSelectedCustomerId(null); }}
                        className="pl-9 focus-visible:ring-indigo-500"
                        placeholder="Buscar cliente registrado..."
                      />
                    </div>
                    {filteredCustomers.length > 0 && !selectedCustomerId && (
                      <div className="border rounded-xl bg-white shadow-sm overflow-hidden">
                        {filteredCustomers.map((c: any) => (
                          <button type="button" key={c.id} className="block w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 border-b last:border-0" onClick={() => { setSelectedCustomerId(c.id); setCustomerSearch(c.name); }}>
                            <span className="font-medium">{c.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {!selectedCustomerId ? (
                      <Input value={anonymousCustomerName} onChange={e => setAnonymousCustomerName(e.target.value)} placeholder="O escribe nombre libre / anónimo" className="focus-visible:ring-indigo-500" />
                    ) : (
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="border-indigo-200 text-indigo-700 bg-indigo-50">Cliente seleccionado</Badge>
                        <Button type="button" size="sm" variant="ghost" onClick={() => { setSelectedCustomerId(null); setCustomerSearch(""); }}>
                          Cambiar
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Válido hasta</Label>
                    <Input type="date" value={validUntil} onChange={e => setValidUntil(e.target.value)} className="focus-visible:ring-indigo-500" />
                  </div>
                </CardContent>
              </Card>

              {/* PRODUCTOS INCLUIDOS EN LA COTIZACIÓN (EDITABLES DIRECTAMENTE) */}
              <Card className="border-indigo-200 shadow-sm">
                <CardHeader className="pb-3 flex flex-row items-center justify-between">
                  <CardTitle className="text-base text-indigo-900 flex items-center gap-2">
                    <Package className="h-4 w-4 text-indigo-600" />
                    Productos en la Cotización ({cartItems.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {cartItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center border-2 border-dashed border-indigo-100 rounded-xl bg-slate-50/40">
                      <FileText className="mb-2 h-7 w-7 text-indigo-300" />
                      <p className="text-sm text-muted-foreground">Aún no hay productos agregados. Usa el buscador de abajo para añadir.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {computedCart.items.map((item, idx) => (
                        <div key={`${item.productId}-${idx}`} className="rounded-2xl border border-indigo-100 bg-slate-50/60 p-3.5 space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                            {/* Selector para cambiar el producto directamente */}
                            <div className="sm:col-span-5 space-y-1">
                              <Label className="text-[10px] font-bold uppercase text-slate-500">Producto</Label>
                              <Select
                                value={String(item.productId)}
                                onValueChange={(val) => replaceCartItemProduct(idx, Number(val))}
                              >
                                <SelectTrigger className="h-10 bg-white rounded-xl font-semibold text-sm">
                                  <SelectValue>{item.productName}</SelectValue>
                                </SelectTrigger>
                                <SelectContent className="max-h-64">
                                  {sellableProducts.map((p: any) => (
                                    <SelectItem key={p.id} value={String(p.id)}>
                                      {p.name} ({formatCurrency(p.salePrice)})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            {/* Cantidad editable con input numérico + botones */}
                            <div className="sm:col-span-3 space-y-1">
                              <Label className="text-[10px] font-bold uppercase text-slate-500">Cantidad</Label>
                              <div className="flex h-10 items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                                <button
                                  type="button"
                                  className="flex h-full w-9 items-center justify-center text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-40"
                                  onClick={() => updateCartItemAtIndex(idx, { quantity: Math.max(1, item.quantity - 1) })}
                                  disabled={item.quantity <= 1}
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  onFocus={(e) => e.target.select()}
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const parsed = parseInt(e.target.value, 10);
                                    updateCartItemAtIndex(idx, { quantity: Number.isFinite(parsed) && parsed >= 1 ? parsed : 1 });
                                  }}
                                  className="w-full h-full text-center text-sm font-black text-slate-900 bg-transparent outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  className="flex h-full w-9 items-center justify-center text-slate-500 hover:bg-indigo-50 hover:text-indigo-600"
                                  onClick={() => updateCartItemAtIndex(idx, { quantity: item.quantity + 1 })}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Precio Unitario editable + tiers */}
                            <div className="sm:col-span-3 space-y-1">
                              <div className="flex items-center justify-between">
                                <Label className="text-[10px] font-bold uppercase text-slate-500">P. Unit (Bs)</Label>
                                <div className="flex gap-1">
                                  <Badge
                                    variant={item.pricingType === "unit" ? "default" : "outline"}
                                    className="text-[8px] h-4 px-1 cursor-pointer"
                                    title="Precio Unitario"
                                    onClick={() => {
                                      const prod = sellableProducts.find(p => p.id === item.productId);
                                      updateCartItemAtIndex(idx, { pricingType: "unit", basePrice: prod?.salePrice || item.basePrice });
                                    }}
                                  >
                                    U
                                  </Badge>
                                  <Badge
                                    variant={item.pricingType === "discount" ? "default" : "outline"}
                                    className="text-[8px] h-4 px-1 cursor-pointer"
                                    title="Precio Descuento"
                                    onClick={() => {
                                      const prod = sellableProducts.find(p => p.id === item.productId);
                                      updateCartItemAtIndex(idx, { pricingType: "discount", basePrice: prod?.discountPrice || item.basePrice });
                                    }}
                                  >
                                    D
                                  </Badge>
                                  <Badge
                                    variant={item.pricingType === "wholesale" ? "default" : "outline"}
                                    className="text-[8px] h-4 px-1 cursor-pointer"
                                    title="Precio Mayorista"
                                    onClick={() => {
                                      const prod = sellableProducts.find(p => p.id === item.productId);
                                      updateCartItemAtIndex(idx, { pricingType: "wholesale", basePrice: prod?.wholesalePrice || item.basePrice });
                                    }}
                                  >
                                    M
                                  </Badge>
                                </div>
                              </div>
                              <Input
                                type="number"
                                step="any"
                                min="0"
                                onFocus={(e) => e.target.select()}
                                value={item.basePrice ? item.basePrice / 100 : ""}
                                onChange={(e) => {
                                  const raw = parseFloat(e.target.value || "0");
                                  updateCartItemAtIndex(idx, {
                                    basePrice: Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) : 0,
                                  });
                                }}
                                className="h-10 bg-white rounded-xl font-bold text-right"
                              />
                            </div>

                            {/* Botón eliminar */}
                            <div className="sm:col-span-1 flex justify-end">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-10 w-10 text-red-500 hover:bg-red-50 rounded-xl"
                                title="Quitar producto"
                                onClick={() => removeCartItemAtIndex(idx)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>

                          {/* Fila secundaria: Descuento por línea + Subtotal de línea */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-indigo-100/70">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold text-slate-500">Dto. ítem:</span>
                              <Select
                                value={item.discountType}
                                onValueChange={(value: DiscountType) => updateCartItemAtIndex(idx, { discountType: value, discountValue: 0 })}
                              >
                                <SelectTrigger className="h-8 text-xs bg-white w-[115px] rounded-lg">
                                  <SelectValue placeholder="Descuento" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">Sin dto</SelectItem>
                                  <SelectItem value="percentage">% Dto</SelectItem>
                                  <SelectItem value="fixed">Bs Fijo</SelectItem>
                                </SelectContent>
                              </Select>
                              {item.discountType !== "none" && (
                                <div className="relative">
                                  <Input
                                    type="number"
                                    step="any"
                                    min="0"
                                    onFocus={(e) => e.target.select()}
                                    className="h-8 text-xs bg-white w-[95px] pr-7 rounded-lg font-bold"
                                    value={
                                      item.discountValue === 0
                                        ? ""
                                        : item.discountType === "fixed"
                                          ? item.discountValue / 100
                                          : item.discountValue
                                    }
                                    onChange={(e) => {
                                      const raw = parseFloat(e.target.value || "0");
                                      if (!Number.isFinite(raw) || raw < 0) {
                                        updateCartItemAtIndex(idx, { discountValue: 0 });
                                        return;
                                      }
                                      if (item.discountType === "fixed") {
                                        updateCartItemAtIndex(idx, { discountValue: Math.round(raw * 100) });
                                      } else {
                                        updateCartItemAtIndex(idx, { discountValue: Math.min(100, Math.round(raw)) });
                                      }
                                    }}
                                    placeholder={item.discountType === "percentage" ? "%" : "Bs"}
                                  />
                                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-muted-foreground">
                                    {item.discountType === "percentage" ? "%" : "Bs"}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="text-right flex items-center gap-2">
                              {item.discountType !== "none" && item.discountValue > 0 && (
                                <span className="text-xs text-red-500 line-through">{formatCurrency(item.basePrice * item.quantity)}</span>
                              )}
                              <span className="text-xs text-slate-500 font-semibold">Subtotal:</span>
                              <span className="font-black text-indigo-950 text-base">{formatCurrency(item.subtotal)}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Buscador para agregar más productos */}
                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <Label className="text-xs font-bold uppercase text-indigo-700">Agregar Producto del Catálogo</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        ref={productSearchRef}
                        value={productSearch}
                        onChange={e => setProductSearch(e.target.value)}
                        placeholder="Buscar producto por nombre o código para agregar..."
                        className="pl-9 focus-visible:ring-indigo-500"
                      />
                    </div>
                    {filteredProducts.length > 0 && (
                      <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-xl bg-slate-50/50 p-2 grid sm:grid-cols-2 gap-2">
                        {filteredProducts.map((p: any) => {
                          const inCart = cartItems.find(ci => ci.productId === p.id);
                          return (
                            <button
                              type="button"
                              key={p.id}
                              className={`flex justify-between items-center w-full text-left p-2.5 bg-white rounded-lg border transition-all ${
                                inCart ? "border-indigo-300 bg-indigo-50/40" : "hover:border-indigo-300 hover:shadow-sm"
                              }`}
                              onClick={() => addProductToCart(p)}
                            >
                              <div className="min-w-0 pr-2">
                                <p className="font-medium text-sm truncate">{p.name}</p>
                                <p className="text-[11px] text-muted-foreground">
                                  #{p.code} {inCart ? `· (${inCart.quantity} en cotización)` : ""}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-bold text-slate-900 text-sm">{formatCurrency(p.salePrice)}</p>
                                <span className="text-[10px] font-bold text-indigo-600">+ Añadir</span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="border-indigo-100/50">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base text-indigo-900">Términos y Notas</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Términos y Condiciones (Visibles en PDF)</Label>
                    <Textarea value={termsAndConditions} onChange={e => setTermsAndConditions(e.target.value)} className="min-h-[80px] focus-visible:ring-indigo-500" />
                  </div>
                  <div className="space-y-2">
                    <Label>Notas Internas (Opcional)</Label>
                    <Textarea value={notes} onChange={e => setNotes(e.target.value)} className="min-h-[60px] focus-visible:ring-indigo-500" placeholder="Observaciones internas..." />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* COLUMNA DERECHA: Resumen, Descuento Global y Guardar */}
            <div className={isMobile ? "space-y-6" : "min-h-0 space-y-5 overflow-y-auto border-t border-border/70 pt-6 lg:border-t-0 lg:border-l lg:bg-indigo-50/30 lg:px-6 lg:py-6"}>
              {/* Resumen Total */}
              <div className="rounded-2xl border-2 border-slate-900 bg-white shadow-sm overflow-hidden">
                <div className="bg-slate-900 px-4 py-3 text-white flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <span className="font-bold text-sm">Resumen de Cotización</span>
                </div>
                <div className="bg-indigo-50 px-4 py-4 border-b border-indigo-100">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700 mb-1">Total Estimado</p>
                  <p className="text-3xl font-black text-indigo-900">{formatCurrency(computedCart.total)}</p>
                </div>
                <div className="px-4 py-3 space-y-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Productos distintos</span>
                    <span className="font-medium">{computedCart.items.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Unidades totales</span>
                    <span className="font-medium">
                      {computedCart.items.reduce((sum, i) => sum + i.quantity, 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium">{formatCurrency(computedCart.subtotal)}</span>
                  </div>
                  {computedCart.globalDiscountAmount > 0 && (
                    <div className="flex items-center justify-between text-indigo-600 font-bold">
                      <span>Descuento global</span>
                      <span>-{formatCurrency(computedCart.globalDiscountAmount)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Descuento Global */}
              <Card className="border-indigo-100/50 shadow-sm">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2 text-indigo-900">
                    <BadgePercent className="h-4 w-4 text-indigo-600" />
                    Descuento global
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Select
                    value={globalDiscountType}
                    onValueChange={(value: DiscountType) => {
                      setGlobalDiscountType(value);
                      setGlobalDiscountValue(0);
                    }}
                  >
                    <SelectTrigger className="w-full focus:ring-indigo-500">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sin descuento</SelectItem>
                      <SelectItem value="percentage">% Porcentaje</SelectItem>
                      <SelectItem value="fixed">Bs Fijo</SelectItem>
                    </SelectContent>
                  </Select>
                  {globalDiscountType !== "none" && (
                    <div className="relative">
                      <Input
                        type="number"
                        step="any"
                        min="0"
                        onFocus={(e) => e.target.select()}
                        className="focus-visible:ring-indigo-500 pr-10 font-bold"
                        value={
                          globalDiscountValue === 0
                            ? ""
                            : globalDiscountType === "fixed"
                              ? globalDiscountValue / 100
                              : globalDiscountValue
                        }
                        onChange={(e) => {
                          const raw = parseFloat(e.target.value || "0");
                          if (!Number.isFinite(raw) || raw < 0) {
                            setGlobalDiscountValue(0);
                            return;
                          }
                          if (globalDiscountType === "fixed") {
                            setGlobalDiscountValue(Math.round(raw * 100));
                          } else {
                            setGlobalDiscountValue(Math.min(100, Math.round(raw)));
                          }
                        }}
                        placeholder={globalDiscountType === "percentage" ? "Ej: 10" : "Ej: 60.00"}
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground">
                        {globalDiscountType === "percentage" ? "%" : "Bs"}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Button
                type="button"
                className="w-full h-12 text-base font-bold shadow-sm bg-indigo-600 hover:bg-indigo-700"
                size="lg"
                onClick={submitQuotation}
                disabled={cartItems.length === 0 || isSaving}
              >
                {isSaving
                  ? "Guardando..."
                  : editingQuotationId !== null
                    ? "Guardar Cambios"
                    : "Guardar Cotización"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* DETAILS & PDF DIALOG */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-[80vw] max-h-[90vh] overflow-y-auto">
          {detailQuery.isLoading ? <div className="p-8 text-center">Cargando detalles...</div> : detailQuery.data ? (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-between gap-3">
                <h2 className="text-2xl font-bold">Detalle {detailQuery.data.quotation.quotationNumber}</h2>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => populateFormForEdit(detailQuery.data!.quotation, detailQuery.data!.items)}
                    className="gap-2"
                  >
                    <Edit2 className="w-4 h-4" /> Editar
                  </Button>
                  {onSelectQuotation && detailQuery.data.quotation.status === 'pending' && (
                    <Button type="button" onClick={handleLoadToSale} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
                      <CopyPlus className="w-4 h-4" /> Cargar a Venta
                    </Button>
                  )}
                  <Button type="button" variant="outline" onClick={handleExportPDF}><Printer className="w-4 h-4 mr-2" /> PDF</Button>
                  {detailQuery.data.quotation.status === 'pending' && (
                    <Button type="button" variant="destructive" onClick={() => updateStatusMutation.mutate({ quotationId: detailQuery.data.quotation.id, status: 'rejected' })}>Rechazar</Button>
                  )}
                </div>
              </div>

              {/* HIDDEN PDF TEMPLATE */}
              <div className="absolute left-[-9999px] top-[-9999px] w-[800px]">
                <div ref={printRef} style={{ padding: '40px', fontFamily: 'sans-serif', color: '#111', background: 'white' }}>
                  <div style={{ borderBottom: '2px solid #111', paddingBottom: '20px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                      <img src={`${window.location.origin}/logo.png`} alt="Vitalia Logo" style={{ height: '60px', width: 'auto', objectFit: 'contain' }} />
                      <div>
                        <h1 style={{ margin: 0, fontSize: '28px' }}>COTIZACIÓN</h1>
                        <p style={{ margin: '5px 0 0 0', color: '#555' }}>Nº {detailQuery.data.quotation.quotationNumber}</p>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ margin: 0 }}><strong>Fecha:</strong> {new Date(detailQuery.data.quotation.createdAt).toLocaleDateString("es-BO")}</p>
                      {detailQuery.data.quotation.validUntil && <p style={{ margin: '5px 0 0 0' }}><strong>Válido hasta:</strong> {new Date(detailQuery.data.quotation.validUntil).toLocaleDateString("es-BO")}</p>}
                    </div>
                  </div>

                  <div style={{ marginBottom: '30px' }}>
                    <h3 style={{ margin: '0 0 10px 0', borderBottom: '1px solid #ddd', paddingBottom: '5px' }}>Preparado para:</h3>
                    <p style={{ margin: 0, fontSize: '18px', fontWeight: 'bold' }}>{detailQuery.data.quotation.customerDisplayName}</p>
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '30px' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#f4f4f5', textAlign: 'left' }}>
                        <th style={{ padding: '10px', borderBottom: '1px solid #ddd' }}>Descripción</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #ddd', textAlign: 'center' }}>Cant.</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #ddd', textAlign: 'right' }}>P. Unit.</th>
                        <th style={{ padding: '10px', borderBottom: '1px solid #ddd', textAlign: 'right' }}>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailQuery.data.items.map((item: any) => (
                        <tr key={item.id}>
                          <td style={{ padding: '10px', borderBottom: '1px solid #ddd' }}>{item.productName}</td>
                          <td style={{ padding: '10px', borderBottom: '1px solid #ddd', textAlign: 'center' }}>{item.quantity}</td>
                          <td style={{ padding: '10px', borderBottom: '1px solid #ddd', textAlign: 'right' }}>{formatCurrency(item.finalUnitPrice || item.basePrice)}</td>
                          <td style={{ padding: '10px', borderBottom: '1px solid #ddd', textAlign: 'right' }}>{formatCurrency(item.subtotal)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div style={{ width: '300px', marginLeft: 'auto', marginBottom: '30px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0' }}>
                      <span>Subtotal:</span>
                      <strong>{formatCurrency(detailQuery.data.quotation.subtotal)}</strong>
                    </div>
                    {detailQuery.data.quotation.discountAmount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', color: 'red' }}>
                        <span>Descuento:</span>
                        <strong>-{formatCurrency(detailQuery.data.quotation.discountAmount)}</strong>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderTop: '2px solid #111', fontSize: '18px', marginTop: '10px' }}>
                      <span><strong>Total:</strong></span>
                      <strong>{formatCurrency(detailQuery.data.quotation.total)}</strong>
                    </div>
                  </div>

                  <div style={{ marginTop: '50px', fontSize: '12px', color: '#555' }}>
                    {detailQuery.data.quotation.termsAndConditions && (
                      <div style={{ marginBottom: '15px' }}>
                        <strong>Términos y Condiciones:</strong><br />
                        {detailQuery.data.quotation.termsAndConditions}
                      </div>
                    )}
                    <div style={{ borderTop: '1px solid #ddd', paddingTop: '10px' }}>
                      Documento generado por: {detailQuery.data.quotation.creatorName}
                    </div>
                  </div>
                </div>
              </div>

              {/* VISIBLE PREVIEW */}
              <div className="border rounded-xl p-4 bg-slate-50 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <p><strong>Cliente:</strong> {detailQuery.data.quotation.customerDisplayName}</p>
                  <p><strong>Subtotal:</strong> {formatCurrency(detailQuery.data.quotation.subtotal)}</p>
                  <p><strong>Descuento:</strong> -{formatCurrency(detailQuery.data.quotation.discountAmount || 0)}</p>
                  <p><strong>Total:</strong> {formatCurrency(detailQuery.data.quotation.total)}</p>
                  <p><strong>Estado:</strong> {detailQuery.data.quotation.status === 'accepted' ? 'Aceptada' : detailQuery.data.quotation.status === 'rejected' ? 'Rechazada' : 'Pendiente'}</p>
                </div>
                <div className="border-t pt-3">
                  <p className="text-xs font-bold uppercase text-slate-500 mb-2">Artículos cotizados</p>
                  <div className="space-y-1.5">
                    {detailQuery.data.items.map((item: any) => (
                      <div key={item.id} className="flex justify-between text-xs bg-white px-3 py-2 rounded-lg border">
                        <span className="font-semibold">{item.productName} × {item.quantity}</span>
                        <span className="font-bold">{formatCurrency(item.subtotal)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

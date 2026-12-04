import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/currency";
import { useAuth } from "@/_core/hooks/useAuth";
import { CustomerLookup } from "@/components/CustomerLookup";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Check,
  Clipboard,
  ArrowLeft,
  Search,
  Grid,
  Plus,
  ShoppingCart,
  Trash2,
  Calendar,
  Clock,
  CreditCard,
  MapPin,
  Phone,
  User,
  Truck,
  FileText,
  Package,
  Layers,
} from "lucide-react";

interface OrderItem {
  productId: number;
  productCode: string;
  quantity: number;
  price: number;
  priceDisplay?: string;
  pricingType: "unit" | "wholesale" | "discount";
}

export default function CreateOrder() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const [formData, setFormData] = useState({
    orderNumber: "",
    clientNumber: "",
    clientName: "",
    zone: "",
    sourceChannel: "other" as "facebook" | "tiktok" | "marketplace" | "referral" | "other",
    deliveryDate: "",
    deliveryTime: "",
    paymentMethod: "cash" as "qr" | "cash" | "transfer",
    deliveryPersonId: "",
    notes: "",
    customerType: "retail" as "retail" | "wholesale",
    items: [
      {
        productId: 0,
        productCode: "",
        quantity: 1,
        price: 0,
        priceDisplay: "0.00",
        pricingType: "unit" as "unit" | "wholesale" | "discount",
      },
    ] as OrderItem[],
  });

  const [showSummary, setShowSummary] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  // Consultas de datos (solo productos habilitados para la venta en catálogo)
  const { data: products } = trpc.inventory.getCatalogProductsForSale.useQuery();
  const { data: nextOrderData } = trpc.orders.getNextOrderNumber.useQuery();
  const { data: deliveryPersons } = trpc.users.listDeliveryPersons.useQuery();
  const createOrderMutation = trpc.orders.create.useMutation({
    onSuccess: async () => {
      toast.success("Pedido creado exitosamente");
      await Promise.all([
        utils.orders.list.invalidate(),
        utils.orders.list.refetch(),
        utils.orders.listForDelivery.invalidate(),
        utils.stats.getDashboardStats.invalidate(),
        utils.customers.list.invalidate(),
        utils.customers.getInsights.invalidate(),
      ]);
      setLocation("/orders");
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  // Establecer el número de pedido correlativo
  useEffect(() => {
    if (nextOrderData?.orderNumber && !formData.orderNumber) {
      setFormData((prev) => ({ ...prev, orderNumber: nextOrderData.orderNumber }));
    }
  }, [nextOrderData?.orderNumber, formData.orderNumber]);

  // Inicializar el primer producto
  useEffect(() => {
    if (products && products.length > 0 && !formData.items[0].productCode) {
      const firstProduct = products[0];
      const initialPrice = firstProduct.salePrice || 0;
      setFormData((prev) => ({
        ...prev,
        items: [
          {
            productId: firstProduct.id,
            productCode: firstProduct.code,
            quantity: 1,
            price: initialPrice,
            priceDisplay: (initialPrice / 100).toFixed(2),
            pricingType: "unit",
          },
        ],
      }));
    }
  }, [products]);

  if (user?.role !== "admin") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-sm font-semibold text-red-600">
          Solo administradores pueden crear pedidos
        </p>
      </div>
    );
  }

  // Manejo de precio editable
  const handlePriceChange = (index: number, rawValue: string) => {
    let val = rawValue.replace(/[^0-9.,]/g, "");
    const hasComma = val.includes(",");
    const parts = val.replace(",", ".").split(".");
    if (parts.length > 2) {
      val = parts[0] + (hasComma ? "," : ".") + parts.slice(1).join("");
    }

    const normalized = val.replace(",", ".");
    const num = parseFloat(normalized);

    const newItems = [...formData.items];
    newItems[index] = {
      ...newItems[index],
      priceDisplay: val,
      price: isNaN(num) || num < 0 ? 0 : Math.round(num * 100),
    };
    setFormData({ ...formData, items: newItems });
  };

  const handlePriceBlur = (index: number) => {
    const newItems = [...formData.items];
    const item = newItems[index];
    if (!item) return;
    const num = item.price / 100;
    newItems[index] = {
      ...item,
      priceDisplay: num > 0 ? num.toFixed(2) : "0.00",
    };
    setFormData({ ...formData, items: newItems });
  };

  const handleAddItem = () => {
    const defaultProduct = products?.[0];
    const pricingType = formData.customerType === "wholesale" ? "wholesale" : "unit";
    const price =
      pricingType === "wholesale"
        ? defaultProduct?.wholesalePrice || 0
        : defaultProduct?.salePrice || 0;

    setFormData({
      ...formData,
      items: [
        ...formData.items,
        {
          productId: defaultProduct?.id || 0,
          productCode: defaultProduct?.code || "COCO",
          quantity: 1,
          price: price,
          priceDisplay: (price / 100).toFixed(2),
          pricingType: pricingType,
        },
      ],
    });
  };

  const handleRemoveItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index),
    });
  };

  const addToCartFromGallery = (product: any) => {
    const existingIndex = formData.items.findIndex((i) => i.productId === product.id);
    if (existingIndex >= 0) {
      const newItems = [...formData.items];
      newItems[existingIndex].quantity += 1;
      setFormData({ ...formData, items: newItems });
    } else {
      const price =
        formData.customerType === "wholesale"
          ? product.wholesalePrice || 0
          : product.salePrice || 0;
      setFormData({
        ...formData,
        items: [
          ...formData.items,
          {
            productId: product.id,
            productCode: product.code,
            quantity: 1,
            price: price,
            priceDisplay: (price / 100).toFixed(2),
            pricingType: formData.customerType === "wholesale" ? "wholesale" : "unit",
          },
        ],
      });
    }
    toast.success(`${product.name} añadido`);
  };

  const totalPrice = formData.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handleConfirmSubmit = () => {
    createOrderMutation.mutate({
      orderNumber: formData.orderNumber,
      clientNumber: formData.clientNumber,
      clientName: formData.clientName,
      zone: formData.zone,
      sourceChannel: formData.sourceChannel,
      deliveryDate: formData.deliveryDate,
      deliveryTime: formData.deliveryTime,
      paymentMethod: formData.paymentMethod,
      deliveryPersonId: formData.deliveryPersonId
        ? parseInt(formData.deliveryPersonId)
        : undefined,
      notes: formData.notes.trim() || undefined,
      customerType: formData.customerType,
      totalPrice,
      items: formData.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        price: item.price,
        pricingType: item.pricingType,
      })),
    });
  };

  const getSummaryText = () => {
    const itemsText = formData.items
      .map((item) => {
        const prod = products?.find((p: any) => p.code === item.productCode);
        return `• ${item.quantity}x ${prod?.name || item.productCode} - ${formatCurrency(
          item.price * item.quantity
        )}`;
      })
      .join("\n");

    return (
      `*RESUMEN DE NUEVO PEDIDO #${formData.orderNumber}*\n\n` +
      `*Cliente:* ${formData.clientName}\n` +
      `*Celular:* ${formData.clientNumber}\n` +
      `*Zona:* ${formData.zone}\n` +
      `*Fecha:* ${formData.deliveryDate}\n` +
      `*Método:* ${formData.paymentMethod.toUpperCase()}\n\n` +
      `*Productos:*\n${itemsText}\n\n` +
      `*TOTAL:* ${formatCurrency(totalPrice)}\n\n` +
      `_Vitalia - Operación Diaria_`
    );
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(getSummaryText());
    toast.success("Resumen copiado al portapapeles");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.clientName.trim()) {
      toast.error("El nombre del cliente es requerido");
      return;
    }

    if (!formData.deliveryDate) {
      toast.error("La fecha de entrega es requerida");
      return;
    }

    if (formData.items.some((item) => item.productId === 0)) {
      toast.error("Selecciona productos válidos");
      return;
    }

    setShowSummary(true);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-slate-900 p-3 sm:p-6 lg:p-8 pb-28 lg:pb-16 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Cabecera Minimalista */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setLocation("/orders")}
              className="h-9 w-9 rounded-xl border border-slate-200/80 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 shadow-2xs"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  Nuevo Pedido
                </h1>
                {formData.orderNumber && (
                  <span className="inline-flex items-center font-mono text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-md">
                    #{formData.orderNumber}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Coordinación logística y venta de suplementos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsGalleryOpen(true)}
              className="h-9 rounded-xl font-medium text-xs gap-1.5 border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs"
            >
              <Grid className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Catálogo</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleAddItem}
              className="h-9 rounded-xl font-medium text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Añadir Producto</span>
            </Button>
          </div>
        </div>

        {/* Layout en 2 Columnas Minimalista */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Columna Izquierda: Formulario (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            {/* Sección 1: Cliente & Entrega */}
            <Card className="rounded-2xl border border-slate-200/70 bg-white shadow-2xs overflow-hidden">
              <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="h-6 w-6 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center text-xs font-bold">
                    1
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900">
                      Datos del Cliente y Entrega
                    </h2>
                  </div>
                </div>
                {formData.customerType === "wholesale" ? (
                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-full">
                    Mayorista
                  </span>
                ) : (
                  <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                    Minorista
                  </span>
                )}
              </div>

              <CardContent className="p-5 space-y-4">
                {/* Buscador de clientes */}
                <CustomerLookup
                  clientNumber={formData.clientNumber}
                  clientName={formData.clientName}
                  zone={formData.zone}
                  sourceChannel={formData.sourceChannel}
                  onChange={(patch) => {
                    const isBecomingWholesale =
                      patch.customerType === "wholesale" &&
                      formData.customerType !== "wholesale";
                    const isBecomingRetail =
                      patch.customerType === "retail" &&
                      formData.customerType !== "retail";

                    setFormData((prev) => {
                      let newItems = [...prev.items];

                      if (isBecomingWholesale) {
                        newItems = newItems.map((item) => {
                          const prod = products?.find((p: any) => p.id === item.productId);
                          const targetPrice = prod?.wholesalePrice || item.price;
                          return {
                            ...item,
                            pricingType: "wholesale",
                            price: targetPrice,
                            priceDisplay: (targetPrice / 100).toFixed(2),
                          };
                        });
                      } else if (isBecomingRetail) {
                        newItems = newItems.map((item) => {
                          const prod = products?.find((p: any) => p.id === item.productId);
                          const targetPrice = prod?.salePrice || item.price;
                          return {
                            ...item,
                            pricingType: "unit",
                            price: targetPrice,
                            priceDisplay: (targetPrice / 100).toFixed(2),
                          };
                        });
                      }

                      return {
                        ...prev,
                        ...patch,
                        items: newItems,
                      };
                    });
                  }}
                />

                {/* Grilla de campos en 2 columnas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                  <div className="space-y-1.5">
                    <Label htmlFor="clientName" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Nombre del Cliente *
                    </Label>
                    <Input
                      id="clientName"
                      value={formData.clientName}
                      onChange={(e) =>
                        setFormData({ ...formData, clientName: e.target.value })
                      }
                      placeholder="Ej: Juan García"
                      className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300 focus-visible:ring-1 focus-visible:ring-emerald-500 focus-visible:border-emerald-500"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="clientNumber" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Teléfono / WhatsApp *
                    </Label>
                    <Input
                      id="clientNumber"
                      value={formData.clientNumber}
                      onChange={(e) =>
                        setFormData({ ...formData, clientNumber: e.target.value })
                      }
                      placeholder="Ej: 78872950"
                      className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300 focus-visible:ring-1 focus-visible:ring-emerald-500 focus-visible:border-emerald-500"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="zone" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Zona o Dirección *
                    </Label>
                    <Input
                      id="zone"
                      value={formData.zone}
                      onChange={(e) =>
                        setFormData({ ...formData, zone: e.target.value })
                      }
                      placeholder="Ej: San Pedro / Obelisco"
                      className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300 focus-visible:ring-1 focus-visible:ring-emerald-500 focus-visible:border-emerald-500"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="sourceChannel" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Canal de Adquisición
                    </Label>
                    <Select
                      value={formData.sourceChannel}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          sourceChannel: value as any,
                        })
                      }
                    >
                      <SelectTrigger className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300">
                        <SelectValue placeholder="Seleccionar canal" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="facebook">Facebook</SelectItem>
                        <SelectItem value="tiktok">TikTok</SelectItem>
                        <SelectItem value="marketplace">Marketplace</SelectItem>
                        <SelectItem value="referral">Referido</SelectItem>
                        <SelectItem value="other">Otro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="deliveryDate" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Fecha de Entrega *
                    </Label>
                    <Input
                      id="deliveryDate"
                      type="date"
                      value={formData.deliveryDate}
                      onChange={(e) =>
                        setFormData({ ...formData, deliveryDate: e.target.value })
                      }
                      className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="deliveryTime" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Horario Preferido
                    </Label>
                    <Input
                      id="deliveryTime"
                      type="time"
                      value={formData.deliveryTime}
                      onChange={(e) =>
                        setFormData({ ...formData, deliveryTime: e.target.value })
                      }
                      className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="paymentMethod" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Forma de Pago
                    </Label>
                    <Select
                      value={formData.paymentMethod}
                      onValueChange={(value) =>
                        setFormData({
                          ...formData,
                          paymentMethod: value as any,
                        })
                      }
                    >
                      <SelectTrigger className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Efectivo contra entrega</SelectItem>
                        <SelectItem value="qr">Pago QR</SelectItem>
                        <SelectItem value="transfer">Transferencia bancaria</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="deliveryPerson" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Repartidor
                    </Label>
                    <Select
                      value={formData.deliveryPersonId}
                      onValueChange={(value) =>
                        setFormData({ ...formData, deliveryPersonId: value })
                      }
                    >
                      <SelectTrigger className="h-9.5 text-xs rounded-xl border-slate-200/80 bg-white hover:border-slate-300">
                        <SelectValue placeholder="Sin asignar (Pendiente)" />
                      </SelectTrigger>
                      <SelectContent>
                        {deliveryPersons?.map((person) => (
                          <SelectItem key={person.id} value={person.id.toString()}>
                            {person.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Instrucciones de entrega */}
                <div className="space-y-1.5 pt-1">
                  <Label htmlFor="notes" className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                    Instrucciones Especiales / Notas
                  </Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Ej: Dejar en recepción, llamar antes de llegar, etc."
                    rows={2}
                    className="rounded-xl border-slate-200/80 text-xs min-h-[55px] resize-y placeholder:text-slate-400"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Sección 2: Productos */}
            <Card className="rounded-2xl border border-slate-200/70 bg-white shadow-2xs overflow-hidden">
              <div className="px-5 pt-5 pb-3 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="h-6 w-6 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center text-xs font-bold">
                    2
                  </div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Productos del Pedido
                  </h2>
                  <span className="text-xs text-slate-400 font-mono">
                    ({formData.items.length})
                  </span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleAddItem}
                  className="h-8 px-2.5 rounded-lg text-emerald-700 hover:bg-emerald-50 text-xs font-semibold gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Añadir</span>
                </Button>
              </div>

              <CardContent className="p-5 space-y-3">
                {formData.items.map((item, index) => {
                  const itemTotal = item.price * item.quantity;

                  return (
                    <div
                      key={index}
                      className="p-3.5 rounded-xl border border-slate-200/70 bg-[#FAFAFC] hover:bg-white hover:border-slate-300 transition-all space-y-3"
                    >
                      {/* Fila 1: Selector de Producto y Quitar */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <Select
                            value={item.productCode}
                            onValueChange={(value) => {
                              const selectedProduct = products?.find(
                                (p: any) => p.code === value
                              );
                              const newItems = [...formData.items];
                              const targetPrice = selectedProduct?.salePrice || 0;
                              newItems[index].productCode = value;
                              newItems[index].productId = selectedProduct?.id || 0;
                              newItems[index].price = targetPrice;
                              newItems[index].priceDisplay = (targetPrice / 100).toFixed(2);
                              setFormData({ ...formData, items: newItems });
                            }}
                          >
                            <SelectTrigger className="h-9 text-xs rounded-lg border-slate-200 bg-white font-medium text-slate-800">
                              <SelectValue placeholder="Seleccionar producto..." />
                            </SelectTrigger>
                            <SelectContent className="max-h-[300px]">
                              <div className="p-2 sticky top-0 bg-white z-10 border-b">
                                <div className="relative">
                                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                  <Input
                                    placeholder="Buscar producto..."
                                    className="pl-8 h-8 text-xs rounded-md"
                                    value={productSearch}
                                    onChange={(e) => setProductSearch(e.target.value)}
                                    onClick={(e) => e.stopPropagation()}
                                    onKeyDown={(e) => e.stopPropagation()}
                                  />
                                </div>
                              </div>
                              {products
                                ?.filter(
                                  (p: any) =>
                                    p.name
                                      .toLowerCase()
                                      .includes(productSearch.toLowerCase()) ||
                                    p.code
                                      .toLowerCase()
                                      .includes(productSearch.toLowerCase())
                                )
                                .map((p: any) => (
                                  <SelectItem key={p.id} value={p.code}>
                                    <div className="flex items-center justify-between gap-3 w-full">
                                      <span className="font-medium text-xs">{p.name}</span>
                                      <span
                                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                          p.stock <= 0
                                            ? "bg-red-50 text-red-600"
                                            : p.stock <= p.minStock
                                            ? "bg-amber-50 text-amber-600"
                                            : "bg-slate-100 text-slate-600"
                                        }`}
                                      >
                                        Disp: {p.stock} uds{p.committedStock > 0 ? ` (${p.committedStock} comp.)` : ""}
                                      </span>
                                    </div>
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {formData.items.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveItem(index)}
                            className="h-8 w-8 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50/60 transition-colors"
                            title="Eliminar producto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      {/* Fila 2: Segmented Control de Nivel de Precio + Cantidad + Precio + Subtotal */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                        {/* Control segmentado minimalista para precios (5 cols) */}
                        <div className="sm:col-span-5 flex items-center">
                          <div className="inline-flex bg-slate-200/70 p-0.5 rounded-lg w-full">
                            <button
                              type="button"
                              onClick={() => {
                                const selectedProduct = products?.find(
                                  (p: any) => p.code === item.productCode
                                );
                                const newItems = [...formData.items];
                                const targetPrice = selectedProduct?.salePrice || 0;
                                newItems[index].pricingType = "unit";
                                newItems[index].price = targetPrice;
                                newItems[index].priceDisplay = (targetPrice / 100).toFixed(2);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className={`flex-1 py-1 px-2 rounded-md text-[10px] font-semibold transition-all ${
                                item.pricingType === "unit"
                                  ? "bg-white text-slate-900 shadow-2xs"
                                  : "text-slate-500 hover:text-slate-900"
                              }`}
                            >
                              Unit.
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const selectedProduct = products?.find(
                                  (p: any) => p.code === item.productCode
                                );
                                const newItems = [...formData.items];
                                const targetPrice = selectedProduct?.discountPrice || 0;
                                newItems[index].pricingType = "discount";
                                newItems[index].price = targetPrice;
                                newItems[index].priceDisplay = (targetPrice / 100).toFixed(2);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className={`flex-1 py-1 px-2 rounded-md text-[10px] font-semibold transition-all ${
                                item.pricingType === "discount"
                                  ? "bg-white text-slate-900 shadow-2xs"
                                  : "text-slate-500 hover:text-slate-900"
                              }`}
                            >
                              Desc.
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const selectedProduct = products?.find(
                                  (p: any) => p.code === item.productCode
                                );
                                const newItems = [...formData.items];
                                const targetPrice = selectedProduct?.wholesalePrice || 0;
                                newItems[index].pricingType = "wholesale";
                                newItems[index].price = targetPrice;
                                newItems[index].priceDisplay = (targetPrice / 100).toFixed(2);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className={`flex-1 py-1 px-2 rounded-md text-[10px] font-semibold transition-all ${
                                item.pricingType === "wholesale"
                                  ? "bg-white text-slate-900 shadow-2xs"
                                  : "text-slate-500 hover:text-slate-900"
                              }`}
                            >
                              Mayor.
                            </button>
                          </div>
                        </div>

                        {/* Cantidad (2 cols) */}
                        <div className="sm:col-span-2 flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 uppercase font-medium sm:hidden">
                            Cant:
                          </span>
                          <Input
                            type="number"
                            min="1"
                            className="h-8 text-center text-xs font-semibold rounded-lg border-slate-200 bg-white"
                            value={item.quantity}
                            onChange={(e) => {
                              const newItems = [...formData.items];
                              newItems[index].quantity = parseInt(e.target.value) || 1;
                              setFormData({ ...formData, items: newItems });
                            }}
                          />
                        </div>

                        {/* Precio editable Bs. (3 cols) */}
                        <div className="sm:col-span-3 flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 uppercase font-medium sm:hidden">
                            Precio:
                          </span>
                          <div className="relative w-full">
                            <span className="absolute left-2.5 top-2 text-[10px] text-slate-400 font-mono">
                              Bs.
                            </span>
                            <Input
                              type="text"
                              inputMode="decimal"
                              className="h-8 text-right font-mono font-semibold text-xs rounded-lg border-slate-200 bg-white pl-8"
                              value={
                                item.priceDisplay !== undefined
                                  ? item.priceDisplay
                                  : item.price > 0
                                  ? (item.price / 100).toFixed(2)
                                  : "0.00"
                              }
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => handlePriceChange(index, e.target.value)}
                              onBlur={() => handlePriceBlur(index)}
                            />
                          </div>
                        </div>

                        {/* Subtotal Fila (2 cols) */}
                        <div className="sm:col-span-2 text-right">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {formatCurrency(itemTotal)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-9 rounded-xl border-dashed border-slate-200 text-slate-600 hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50/30 text-xs font-medium gap-1.5 transition-colors"
                    onClick={handleAddItem}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Añadir otro producto</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Columna Derecha: Resumen Sticky Minimalista (4 cols) */}
          <div className="lg:col-span-4 lg:sticky lg:top-8 space-y-4">
            <Card className="rounded-2xl border border-slate-200/70 bg-white shadow-2xs overflow-hidden">
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Resumen del Pedido
                  </h3>
                  <span className="text-xs text-slate-400">
                    {formData.items.length}{" "}
                    {formData.items.length === 1 ? "producto" : "productos"}
                  </span>
                </div>

                {/* Desglose limpio */}
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Destinatario:</span>
                    <span className="font-medium text-slate-800 line-clamp-1 max-w-[170px]">
                      {formData.clientName || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Zona:</span>
                    <span className="font-medium text-slate-800 line-clamp-1 max-w-[170px]">
                      {formData.zone || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Fecha entrega:</span>
                    <span className="font-medium text-slate-800">
                      {formData.deliveryDate || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-500">
                    <span>Método de pago:</span>
                    <span className="font-medium text-slate-800 capitalize">
                      {formData.paymentMethod === "cash"
                        ? "Efectivo"
                        : formData.paymentMethod === "qr"
                        ? "QR"
                        : "Transferencia"}
                    </span>
                  </div>
                </div>

                {/* Total minimalista */}
                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-baseline justify-between mb-1">
                    <span className="text-xs font-medium text-slate-500">
                      Total a Pagar
                    </span>
                    <span className="text-2xl font-bold font-mono tracking-tight text-slate-900">
                      {formatCurrency(totalPrice)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Precios en Bolivianos (Bs.)
                  </p>
                </div>

                {/* Botones de acción principales (Desktop) */}
                <div className="space-y-2 pt-2 hidden lg:block">
                  <Button
                    type="submit"
                    disabled={createOrderMutation.isPending}
                    className="w-full h-10 rounded-xl font-semibold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all gap-1.5"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {createOrderMutation.isPending ? "Procesando..." : "Crear Pedido"}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setLocation("/orders")}
                    className="w-full h-8.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                  >
                    Descartar
                  </Button>
                </div>
              </div>
            </Card>
          </div>

          {/* Barra Flotante Inferior para Móviles */}
          <div className="fixed bottom-0 left-0 right-0 p-3 bg-white/90 backdrop-blur-md border-t border-slate-200/80 shadow-[0_-4px_20px_rgba(0,0,0,0.04)] lg:hidden z-30 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                Total
              </span>
              <span className="text-lg font-bold text-slate-900 font-mono">
                {formatCurrency(totalPrice)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setLocation("/orders")}
                className="h-9 px-3 rounded-xl text-xs text-slate-500 hover:bg-slate-100"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={createOrderMutation.isPending}
                className="h-9 px-4 rounded-xl font-semibold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs gap-1.5"
              >
                <Check className="h-3.5 w-3.5" />
                Crear Pedido
              </Button>
            </div>
          </div>
        </form>
      </div>

      {/* Diálogo de Confirmación Minimalista */}
      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden border border-slate-200/80 shadow-xl bg-white z-[150]">
          <div className="p-6 text-center border-b border-slate-100">
            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-3">
              <Check className="h-5 w-5" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">
              Confirmar Nuevo Pedido
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 mt-1">
              Verifica los detalles antes de registrar en el sistema.
            </DialogDescription>
          </div>

          <div className="p-6 space-y-4">
            <div className="space-y-2 text-xs divide-y divide-slate-100">
              <div className="flex justify-between py-1 text-slate-600">
                <span className="text-slate-400">Cliente</span>
                <span className="font-semibold text-slate-900">{formData.clientName}</span>
              </div>
              <div className="flex justify-between py-1 text-slate-600">
                <span className="text-slate-400">Celular</span>
                <span className="font-semibold text-slate-900">{formData.clientNumber}</span>
              </div>
              <div className="flex justify-between py-1 text-slate-600">
                <span className="text-slate-400">Zona</span>
                <span className="font-semibold text-slate-900">{formData.zone}</span>
              </div>
              <div className="flex justify-between py-1 text-slate-600">
                <span className="text-slate-400">Entrega</span>
                <span className="font-semibold text-slate-900">
                  {formData.deliveryDate} {formData.deliveryTime}
                </span>
              </div>
              <div className="pt-2 flex justify-between items-baseline">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Total
                </span>
                <span className="text-2xl font-bold text-slate-900 font-mono">
                  {formatCurrency(totalPrice)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button
                type="button"
                onClick={copyToClipboard}
                variant="outline"
                className="w-full h-9 rounded-xl gap-2 font-medium text-xs border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                <Clipboard className="h-3.5 w-3.5 text-slate-400" />
                Copiar para WhatsApp
              </Button>
              <Button
                type="button"
                onClick={handleConfirmSubmit}
                className="w-full h-10 rounded-xl font-semibold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                disabled={createOrderMutation.isPending}
              >
                {createOrderMutation.isPending ? "Guardando..." : "Confirmar y Guardar Pedido"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Catálogo / Galería de Productos Minimalista */}
      <Dialog open={isGalleryOpen} onOpenChange={setIsGalleryOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-hidden flex flex-col rounded-2xl p-0 border border-slate-200/80 bg-white">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <DialogTitle className="text-base font-bold text-slate-900">
                Catálogo de Productos
              </DialogTitle>
              <p className="text-xs text-slate-400">
                Haz clic en cualquier producto para añadirlo a la orden
              </p>
            </div>
            <div className="relative w-64">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                placeholder="Buscar por nombre o SKU..."
                className="pl-8 h-8 text-xs rounded-lg border-slate-200"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 bg-[#FAFAFC]">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {products
                ?.filter(
                  (p: any) =>
                    p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
                    p.code.toLowerCase().includes(productSearch.toLowerCase())
                )
                .map((product: any) => (
                  <Card
                    key={product.id}
                    className="overflow-hidden border border-slate-200/70 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all cursor-pointer rounded-xl bg-white group"
                    onClick={() => addToCartFromGallery(product)}
                  >
                    <div className="aspect-square bg-slate-50 relative overflow-hidden">
                      {product.imageUrl ? (
                        <img
                          src={String(product.imageUrl).split(",")[0].trim()}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-300">
                          <Package className="h-6 w-6" />
                        </div>
                      )}
                      <div className="absolute top-2 right-2">
                        <span
                          className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                            product.stock <= 0
                              ? "bg-red-50 text-red-600 border border-red-200/60"
                              : product.stock <= product.minStock
                              ? "bg-amber-50 text-amber-600 border border-amber-200/60"
                              : "bg-white/90 text-slate-600 border border-slate-200/60"
                          }`}
                        >
                          Disp: {product.stock} uds{product.committedStock > 0 ? ` (${product.committedStock} comp.)` : ""}
                        </span>
                      </div>
                    </div>
                    <CardContent className="p-3 space-y-1">
                      <p className="font-medium text-xs text-slate-800 line-clamp-1">
                        {product.name}
                      </p>
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-slate-900 font-bold font-mono text-xs">
                          {formatCurrency(product.salePrice)}
                        </span>
                        <div className="h-6 w-6 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                          <Plus className="h-3 w-3" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          </div>

          <div className="p-3.5 bg-white border-t border-slate-100 flex justify-between items-center px-5">
            <span className="text-xs text-slate-500 font-medium">
              {formData.items.length} productos en la orden
            </span>
            <Button
              onClick={() => setIsGalleryOpen(false)}
              className="h-8 rounded-lg font-medium text-xs bg-slate-900 text-white px-5"
            >
              Cerrar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

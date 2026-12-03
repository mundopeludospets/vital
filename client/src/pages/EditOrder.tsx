import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useLocation, useParams } from "wouter";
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
  Plus,
  Search,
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
} from "lucide-react";

interface OrderItem {
  productId: number;
  productCode: string;
  quantity: number;
  price: number;
  priceDisplay?: string;
  pricingType: "unit" | "wholesale" | "discount";
}

export default function EditOrder() {
  const { user } = useAuth();
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const orderId = parseInt(id || "0");

  const [showSummary, setShowSummary] = useState(false);
  const [productSearch, setProductSearch] = useState("");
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
    status: "",
    customerType: "retail" as "retail" | "wholesale",
    items: [] as OrderItem[],
  });

  const { data: products } = trpc.inventory.getProductsWithStock.useQuery();
  const { data: deliveryPersons } = trpc.users.listDeliveryPersons.useQuery();
  const { data: orderDetails, isLoading: isLoadingOrder } = trpc.orders.getDetails.useQuery(
    { orderId },
    { enabled: !!orderId }
  );

  const updateOrderMutation = trpc.orders.update.useMutation({
    onSuccess: async () => {
      toast.success("Pedido actualizado exitosamente");
      await Promise.all([
        utils.orders.list.invalidate(),
        utils.orders.getDetails.invalidate({ orderId }),
      ]);
      setLocation("/orders");
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  useEffect(() => {
    if (orderDetails) {
      const { order, items, customer } = orderDetails;
      setFormData({
        orderNumber: order.orderNumber || "",
        clientNumber: customer?.clientNumber || "",
        clientName: customer?.name || "",
        zone: order.zone || "",
        sourceChannel: (order.sourceChannel as any) || "other",
        deliveryDate: order.deliveryDate || "",
        deliveryTime: order.deliveryTime || "",
        paymentMethod: (order.paymentMethod as any) || "cash",
        deliveryPersonId: order.deliveryPersonId?.toString() || "",
        notes: order.notes || "",
        status: order.status || "pending",
        customerType: (customer?.customerType as any) || "retail",
        items: items.map((item: any) => ({
          productId: item.productId,
          productCode: item.productCode || "",
          quantity: item.quantity,
          price: item.price,
          priceDisplay: (item.price / 100).toFixed(2),
          pricingType: (item.pricingType as any) || "unit",
        })),
      });
    }
  }, [orderDetails]);

  if (user?.role !== "admin") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg text-red-600">Solo administradores pueden editar pedidos</p>
      </div>
    );
  }

  if (isLoadingOrder) {
    return (
      <div className="p-8 text-center font-bold text-slate-500 animate-pulse">
        Cargando datos del pedido...
      </div>
    );
  }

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
    const price =
      formData.customerType === "wholesale"
        ? defaultProduct?.wholesalePrice || defaultProduct?.salePrice || 0
        : defaultProduct?.salePrice || 0;
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        {
          productId: defaultProduct?.id || 0,
          productCode: defaultProduct?.code || "",
          quantity: 1,
          price: price,
          priceDisplay: (price / 100).toFixed(2),
          pricingType: formData.customerType === "wholesale" ? "wholesale" : "unit",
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

  const totalPrice = formData.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handleUpdateSubmit = () => {
    updateOrderMutation.mutate({
      id: orderId,
      ...formData,
      deliveryPersonId: formData.deliveryPersonId
        ? parseInt(formData.deliveryPersonId)
        : undefined,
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
        const prod = products?.find((p: any) => p.id === item.productId);
        return `• ${item.quantity}x ${prod?.name || item.productCode} - ${formatCurrency(
          item.price * item.quantity
        )}`;
      })
      .join("\n");

    return (
      `*RESUMEN DE PEDIDO #${formData.orderNumber}*\n\n` +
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

  return (
    <div className="min-h-full bg-slate-50/70 p-3 sm:p-5 lg:p-6 pb-24 lg:pb-12">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Cabecera */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-1 border-b border-slate-200/60">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setLocation("/orders")}
              className="h-9 w-9 rounded-xl border-slate-200 bg-white shadow-2xs hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4 text-slate-700" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                  Editar Pedido
                </h1>
                <Badge
                  variant="outline"
                  className="font-mono font-bold bg-emerald-50 text-emerald-700 border-emerald-200 text-xs px-2 py-0.5 rounded-lg"
                >
                  #{formData.orderNumber}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Actualiza los datos de entrega o productos del pedido
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleAddItem}
              className="h-9 rounded-xl font-bold text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Añadir Producto</span>
            </Button>
          </div>
        </div>

        {/* Layout Responsive: 2 columnas en Desktop / 1 columna en móvil */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Columna Izquierda (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            {/* Card 1: Datos del Cliente y Entrega */}
            <Card className="border border-slate-200/80 shadow-xs rounded-2xl overflow-hidden bg-white">
              <CardHeader className="bg-slate-900 text-white py-3 px-4 sm:px-5 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <User className="h-4 w-4 text-emerald-400" />
                  Información del Cliente y Entrega
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge
                    variant="outline"
                    className="border-slate-700 text-slate-300 text-[10px] font-mono"
                  >
                    #{formData.orderNumber}
                  </Badge>
                  {formData.customerType === "wholesale" && (
                    <Badge className="bg-amber-500/20 text-amber-300 border-amber-400/30 text-[10px]">
                      Mayorista
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-3.5">
                <CustomerLookup
                  clientNumber={formData.clientNumber}
                  clientName={formData.clientName}
                  zone={formData.zone}
                  sourceChannel={formData.sourceChannel}
                  onChange={(patch) => {
                    const newCustomerType = patch.customerType || formData.customerType;
                    let updatedItems = formData.items;
                    if (newCustomerType !== formData.customerType) {
                      updatedItems = formData.items.map((item) => {
                        const prod = products?.find((p: any) => p.id === item.productId);
                        if (newCustomerType === "wholesale") {
                          const targetPrice = prod?.wholesalePrice || item.price;
                          return {
                            ...item,
                            pricingType: "wholesale",
                            price: targetPrice,
                            priceDisplay: (targetPrice / 100).toFixed(2),
                          };
                        } else {
                          const targetPrice = prod?.salePrice || item.price;
                          return {
                            ...item,
                            pricingType: "unit",
                            price: targetPrice,
                            priceDisplay: (targetPrice / 100).toFixed(2),
                          };
                        }
                      });
                    }

                    setFormData((prev) => ({
                      ...prev,
                      ...patch,
                      items: updatedItems,
                    }));
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Package className="h-3 w-3 text-slate-400" />
                      Estado del Pedido
                    </Label>
                    <Select
                      value={formData.status}
                      onValueChange={(val) => setFormData((prev) => ({ ...prev, status: val }))}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-slate-200 text-xs bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">⏳ Pendiente</SelectItem>
                        <SelectItem value="assigned">👤 Asignado</SelectItem>
                        <SelectItem value="in_transit">🚚 En tránsito</SelectItem>
                        <SelectItem value="delivered">✅ Entregado</SelectItem>
                        <SelectItem value="cancelled">❌ Cancelado</SelectItem>
                        <SelectItem value="rescheduled">📅 Reprogramado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <User className="h-3 w-3 text-slate-400" />
                      Nombre Completo
                    </Label>
                    <Input
                      className="h-10 rounded-xl border-slate-200 text-xs focus:bg-white"
                      value={formData.clientName}
                      onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Phone className="h-3 w-3 text-slate-400" />
                      Celular / Teléfono
                    </Label>
                    <Input
                      className="h-10 rounded-xl border-slate-200 text-xs focus:bg-white"
                      value={formData.clientNumber}
                      onChange={(e) => setFormData({ ...formData, clientNumber: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      Zona / Dirección
                    </Label>
                    <Input
                      className="h-10 rounded-xl border-slate-200 text-xs focus:bg-white"
                      value={formData.zone}
                      onChange={(e) => setFormData({ ...formData, zone: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      Canal de Venta
                    </Label>
                    <Select
                      value={formData.sourceChannel}
                      onValueChange={(val: any) => setFormData((prev) => ({ ...prev, sourceChannel: val }))}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-slate-200 text-xs bg-white">
                        <SelectValue />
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

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <CreditCard className="h-3 w-3 text-slate-400" />
                      Método de Pago
                    </Label>
                    <Select
                      value={formData.paymentMethod}
                      onValueChange={(val: any) => setFormData((prev) => ({ ...prev, paymentMethod: val }))}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-slate-200 text-xs bg-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">💵 Efectivo</SelectItem>
                        <SelectItem value="qr">📱 Pago QR</SelectItem>
                        <SelectItem value="transfer">🏦 Transferencia</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      Fecha de Entrega
                    </Label>
                    <Input
                      type="date"
                      className="h-10 rounded-xl border-slate-200 text-xs bg-white"
                      value={formData.deliveryDate}
                      onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-slate-400" />
                      Hora Estimada
                    </Label>
                    <Input
                      type="time"
                      className="h-10 rounded-xl border-slate-200 text-xs bg-white"
                      value={formData.deliveryTime}
                      onChange={(e) => setFormData({ ...formData, deliveryTime: e.target.value })}
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Truck className="h-3 w-3 text-slate-400" />
                      Repartidor Asignado
                    </Label>
                    <Select
                      value={formData.deliveryPersonId}
                      onValueChange={(val) => setFormData((prev) => ({ ...prev, deliveryPersonId: val }))}
                    >
                      <SelectTrigger className="h-10 rounded-xl border-slate-200 text-xs bg-white">
                        <SelectValue placeholder="Seleccionar repartidor..." />
                      </SelectTrigger>
                      <SelectContent>
                        {deliveryPersons?.map((p) => (
                          <SelectItem key={p.id} value={p.id.toString()}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1 pt-1">
                  <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <FileText className="h-3 w-3 text-slate-400" />
                    Observaciones / Notas
                  </Label>
                  <Textarea
                    className="rounded-xl border-slate-200 text-xs min-h-[60px] resize-y"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Instrucciones especiales para la entrega..."
                  />
                </div>
              </CardContent>
            </Card>

            {/* Card 2: Productos */}
            <Card className="border border-slate-200/80 shadow-xs rounded-2xl overflow-hidden bg-white">
              <CardHeader className="bg-emerald-600 text-white py-3 px-4 sm:px-5 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-bold flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Lista de Productos ({formData.items.length})
                </CardTitle>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleAddItem}
                  className="h-8 rounded-lg font-bold text-xs gap-1.5 bg-white text-emerald-800 hover:bg-slate-100 shadow-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Añadir Item</span>
                </Button>
              </CardHeader>
              <CardContent className="p-3 sm:p-5 space-y-3">
                {formData.items.length === 0 && (
                  <p className="text-center py-8 text-slate-400 italic text-xs">
                    No hay productos en el pedido
                  </p>
                )}

                {formData.items.map((item, index) => {
                  const itemTotal = item.price * item.quantity;

                  return (
                    <div
                      key={index}
                      className="p-3 sm:p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-3 transition-all hover:border-slate-300"
                    >
                      <div className="flex items-start gap-2">
                        <div className="flex-1 space-y-1">
                          <Label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                            <Package className="h-3 w-3 text-slate-400" />
                            Producto #{index + 1}
                          </Label>
                          <Select
                            value={item.productCode}
                            onValueChange={(val) => {
                              const prod = products?.find((p: any) => p.code === val);
                              const newItems = [...formData.items];
                              const pricingType =
                                formData.customerType === "wholesale" ? "wholesale" : "unit";
                              const price =
                                formData.customerType === "wholesale"
                                  ? prod?.wholesalePrice || prod?.salePrice || 0
                                  : prod?.salePrice || 0;

                              newItems[index] = {
                                ...newItems[index],
                                productCode: val,
                                productId: prod?.id || 0,
                                price: price,
                                priceDisplay: (price / 100).toFixed(2),
                                pricingType: pricingType,
                              };
                              setFormData({ ...formData, items: newItems });
                            }}
                          >
                            <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-white shadow-2xs text-xs font-semibold">
                              <SelectValue placeholder="Seleccionar producto..." />
                            </SelectTrigger>
                            <SelectContent className="max-h-[300px]">
                              <div className="p-2 sticky top-0 bg-white z-10 border-b">
                                <div className="relative">
                                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                  <Input
                                    placeholder="Buscar producto..."
                                    className="pl-8 h-8 text-xs rounded-lg"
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
                                      <span className="font-bold text-xs">{p.name}</span>
                                      <span
                                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                          p.stock <= p.minStock
                                            ? "bg-red-50 text-red-600"
                                            : "bg-slate-100 text-slate-500"
                                        }`}
                                      >
                                        {p.stock} uds.
                                      </span>
                                    </div>
                                  </SelectItem>
                                ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveItem(index)}
                          className="h-9 w-9 mt-5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Quitar producto"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1">
                        {/* Selector Nivel Precio pills */}
                        <div className="sm:col-span-5 space-y-1">
                          <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Nivel de Precio
                          </Label>
                          <div className="flex bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
                            <button
                              type="button"
                              onClick={() => {
                                const prod = products?.find((p: any) => p.code === item.productCode || p.id === item.productId);
                                const newItems = [...formData.items];
                                const targetPrice = prod?.salePrice || 0;
                                newItems[index].pricingType = "unit";
                                newItems[index].price = targetPrice;
                                newItems[index].priceDisplay = (targetPrice / 100).toFixed(2);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className={`flex-1 py-1.5 px-1 rounded-md text-[10px] font-black transition-all ${
                                item.pricingType === "unit"
                                  ? "bg-slate-900 text-white shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              UNIT.
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const prod = products?.find((p: any) => p.code === item.productCode || p.id === item.productId);
                                const newItems = [...formData.items];
                                const targetPrice = prod?.discountPrice || 0;
                                newItems[index].pricingType = "discount";
                                newItems[index].price = targetPrice;
                                newItems[index].priceDisplay = (targetPrice / 100).toFixed(2);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className={`flex-1 py-1.5 px-1 rounded-md text-[10px] font-black transition-all ${
                                item.pricingType === "discount"
                                  ? "bg-slate-900 text-white shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              DESC.
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const prod = products?.find((p: any) => p.code === item.productCode || p.id === item.productId);
                                const newItems = [...formData.items];
                                const targetPrice = prod?.wholesalePrice || 0;
                                newItems[index].pricingType = "wholesale";
                                newItems[index].price = targetPrice;
                                newItems[index].priceDisplay = (targetPrice / 100).toFixed(2);
                                setFormData({ ...formData, items: newItems });
                              }}
                              className={`flex-1 py-1.5 px-1 rounded-md text-[10px] font-black transition-all ${
                                item.pricingType === "wholesale"
                                  ? "bg-slate-900 text-white shadow-xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              MAYOR.
                            </button>
                          </div>
                        </div>

                        {/* Cantidad */}
                        <div className="sm:col-span-2 space-y-1">
                          <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Cant.
                          </Label>
                          <Input
                            type="number"
                            min="1"
                            className="h-9 rounded-lg border-slate-200 bg-white shadow-2xs text-center font-bold text-xs"
                            value={item.quantity}
                            onChange={(e) => {
                              const newItems = [...formData.items];
                              newItems[index].quantity = parseInt(e.target.value) || 1;
                              setFormData({ ...formData, items: newItems });
                            }}
                          />
                        </div>

                        {/* Precio Bs. */}
                        <div className="sm:col-span-3 space-y-1">
                          <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Precio Bs.
                          </Label>
                          <Input
                            type="text"
                            inputMode="decimal"
                            className="h-9 rounded-lg border-slate-200 bg-white shadow-2xs text-right font-mono font-bold text-xs"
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

                        {/* Subtotal fila */}
                        <div className="sm:col-span-2 space-y-1 text-right">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                            Subtotal
                          </span>
                          <div className="h-9 flex items-center justify-end font-mono font-black text-xs text-emerald-700 bg-white sm:bg-transparent px-2 sm:px-0 rounded-lg border sm:border-none border-slate-200">
                            {formatCurrency(itemTotal)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                <div className="pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-11 rounded-xl border-dashed border-2 border-emerald-300 text-emerald-700 hover:bg-emerald-50/60 font-bold text-xs gap-2 transition-colors"
                    onClick={handleAddItem}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Añadir Otro Producto a la Lista</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Columna Derecha (4 cols): Resumen Sticky & Guardar */}
          <div className="lg:col-span-4 lg:sticky lg:top-5 space-y-4">
            <Card className="border border-slate-200/80 shadow-xs rounded-2xl overflow-hidden bg-white">
              <CardHeader className="bg-slate-900 text-white py-3.5 px-4 sm:px-5">
                <CardTitle className="text-sm font-bold flex items-center justify-between">
                  <span>Resumen del Pedido</span>
                  <span className="text-xs font-mono font-normal text-emerald-400">
                    {formData.items.length}{" "}
                    {formData.items.length === 1 ? "ítem" : "ítems"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="space-y-2 text-xs divide-y divide-slate-100">
                  <div className="flex justify-between py-1 text-slate-600">
                    <span className="text-slate-400">Cliente:</span>
                    <span className="font-semibold text-slate-800 line-clamp-1 max-w-[180px]">
                      {formData.clientName || "Sin nombre"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600">
                    <span className="text-slate-400">Zona:</span>
                    <span className="font-semibold text-slate-800 line-clamp-1 max-w-[180px]">
                      {formData.zone || "Sin zona"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600">
                    <span className="text-slate-400">Fecha:</span>
                    <span className="font-semibold text-slate-800">
                      {formData.deliveryDate || "Sin fecha"}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600">
                    <span className="text-slate-400">Estado:</span>
                    <span className="font-semibold text-slate-800 uppercase">
                      {formData.status}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 text-slate-600">
                    <span className="text-slate-400">Pago:</span>
                    <span className="font-semibold text-slate-800 uppercase">
                      {formData.paymentMethod}
                    </span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200/70 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                      Total a Cobrar
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-emerald-700 font-mono tracking-tight">
                      {formatCurrency(totalPrice)}
                    </span>
                  </div>
                  <Badge className="bg-emerald-600 text-white text-xs px-2.5 py-1 font-bold">
                    Bs.
                  </Badge>
                </div>

                {/* Botones Desktop */}
                <div className="space-y-2 pt-1 hidden lg:block">
                  <Button
                    type="button"
                    onClick={() => setShowSummary(true)}
                    disabled={formData.items.length === 0 || updateOrderMutation.isPending}
                    className="w-full h-11 rounded-xl font-black text-sm bg-slate-900 hover:bg-slate-800 text-white shadow-md gap-2 transition-all"
                  >
                    <Check className="h-4 w-4 text-emerald-400" />
                    {updateOrderMutation.isPending ? "Guardando..." : "Guardar Cambios"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setLocation("/orders")}
                    className="w-full h-9 rounded-xl font-bold text-xs text-slate-600 border-slate-200 hover:bg-slate-50"
                  >
                    Descartar
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Barra Flotante Inferior Móvil */}
          <div className="fixed bottom-0 left-0 right-0 p-3 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-xl lg:hidden z-30 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Total
              </span>
              <span className="text-lg font-black text-emerald-700 font-mono">
                {formatCurrency(totalPrice)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLocation("/orders")}
                className="h-10 px-3 rounded-xl text-xs font-bold text-slate-600 border-slate-200"
              >
                Descartar
              </Button>
              <Button
                type="button"
                onClick={() => setShowSummary(true)}
                disabled={formData.items.length === 0 || updateOrderMutation.isPending}
                className="h-10 px-5 rounded-xl font-black text-xs bg-slate-900 text-white hover:bg-slate-800 gap-1.5 shadow-sm"
              >
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Guardar
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Diálogo de Confirmación */}
      <Dialog open={showSummary} onOpenChange={setShowSummary}>
        <DialogContent className="max-w-md rounded-2xl p-0 overflow-hidden border-none shadow-2xl z-[150]">
          <DialogHeader className="bg-slate-900 text-white p-6 text-center">
            <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center mx-auto mb-3 shadow-md shadow-emerald-500/30">
              <Check className="h-6 w-6 text-white" />
            </div>
            <DialogTitle className="text-xl font-black">Actualizar Pedido</DialogTitle>
            <DialogDescription className="text-slate-400 text-xs font-medium">
              Confirma los cambios antes de guardarlos.
            </DialogDescription>
          </DialogHeader>
          <div className="p-5 space-y-4 bg-white">
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Cliente</span>
                <span className="font-bold text-slate-800">{formData.clientName}</span>
              </div>
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Zona</span>
                <span className="font-bold text-slate-800">{formData.zone}</span>
              </div>
              <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                <span className="text-slate-400 font-bold uppercase text-[10px]">Entrega</span>
                <span className="font-bold text-slate-800">
                  {formData.deliveryDate} {formData.deliveryTime}
                </span>
              </div>
              <div className="pt-2 flex justify-between items-center">
                <span className="text-slate-900 font-black text-sm uppercase">Total</span>
                <span className="text-2xl font-black text-emerald-600 font-mono">
                  {formatCurrency(totalPrice)}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Button
                onClick={copyToClipboard}
                variant="outline"
                className="w-full h-10 rounded-xl gap-2 font-bold text-xs border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Clipboard className="h-4 w-4 text-slate-500" />
                Copiar para WhatsApp
              </Button>
              <Button
                onClick={handleUpdateSubmit}
                className="w-full h-11 rounded-xl gap-2 font-black text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-100"
                disabled={updateOrderMutation.isPending}
              >
                {updateOrderMutation.isPending ? "Guardando..." : "Confirmar Cambios"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import {
  Plus,
  Eye,
  MapPin,
  Search,
  Edit,
  Trash2,
  Calendar,
  DollarSign,
  MessageCircle,
  Building2,
  Package,
  Filter,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock as ClockIcon,
  Calendar as CalendarIcon,
  CheckCircle,
  CheckSquare,
  User,
  MoreVertical,
  X,
  RotateCcw,
  Printer,
  FileSpreadsheet,
  Navigation,
  Phone,
  CheckCircle2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatCurrency } from "@/lib/currency";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { useBranch } from "@/contexts/BranchContext";

// Formateador limpio de fechas (corrige strings ISO como '2026-05-05T06:13:29.397Z' a '05/05/2026')
function formatDeliveryDate(val?: string | null): string {
  if (!val) return "Sin fecha";
  try {
    const raw = String(val).trim();
    const cleanDate = raw.includes("T") ? raw.split("T")[0] : raw;
    const parts = cleanDate.split("-");
    if (parts.length === 3) {
      const year = parts[0];
      const month = parts[1];
      const day = parts[2];
      if (year.length === 4) {
        return `${day}/${month}/${year}`;
      }
    }
    return cleanDate;
  } catch {
    return String(val);
  }
}

export default function Orders() {
  const { activeBranchId, setActiveBranchId, branches } = useBranch();
  const { user } = useAuth();

  const getLocalDateInputValue = () => {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60 * 1000;
    return new Date(now.getTime() - offsetMs).toISOString().split("T")[0];
  };
  const today = getLocalDateInputValue();

  const { data: displayOrders, isLoading } = trpc.orders.list.useQuery(undefined, {
    enabled: user?.role === "admin",
  });
  const { data: deliveryOrders, isLoading: isLoadingDelivery } = trpc.orders.listForDelivery.useQuery(undefined, {
    enabled: user?.role === "user",
  });
  const { data: deliveryPersons } = trpc.users.listDeliveryPersons.useQuery(undefined, {
    enabled: user?.role === "admin",
  });

  const orders = user?.role === "admin" ? displayOrders : deliveryOrders;

  const [isFiltersVisible, setIsFiltersVisible] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [deliveryPersonFilter, setDeliveryPersonFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"time_asc" | "time_desc" | "none">("time_asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [deliveredPage, setDeliveredPage] = useState(1);
  const [cancelledPage, setCancelledPage] = useState(1);
  const ORDERS_PER_PAGE = 10;

  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);

  const toggleSelection = (id: number) => {
    setSelectedOrderIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const [dismissOrderId, setDismissOrderId] = useState<number | null>(null);
  const [cancelData, setCancelData] = useState<{ cancelledBy: "client" | "company" | "system"; reason: string }>({
    cancelledBy: "client",
    reason: "",
  });

  const [cancellationRequestOrderId, setCancellationRequestOrderId] = useState<number | null>(null);
  const [cancellationRequestReason, setCancellationRequestReason] = useState<string>("");

  const [rescheduleOrderId, setRescheduleOrderId] = useState<number | null>(null);
  const [rescheduleData, setRescheduleData] = useState({ reason: "", date: "", time: "" });

  const [viewDeliveredOrderId, setViewDeliveredOrderId] = useState<number | null>(null);
  const { data: deliveredOrderDetails, isLoading: isLoadingDeliveredOrderDetails } = trpc.orders.getDetails.useQuery(
    { orderId: viewDeliveredOrderId ?? 0 },
    { enabled: viewDeliveredOrderId !== null }
  );

  const [deliverOrderId, setDeliverOrderId] = useState<number | null>(null);
  const [deliverPaymentMethod, setDeliverPaymentMethod] = useState<"cash" | "qr" | "transfer">("cash");
  const { data: openingStatus } = trpc.finance.hasActiveOpening.useQuery({ paymentMethod: deliverPaymentMethod });

  const utils = trpc.useUtils();

  const recordPaymentMutation = trpc.orders.recordPayment.useMutation({
    onSuccess: () => {
      toast.success("Pedido entregado y pago registrado correctamente");
      setDeliverOrderId(null);
      utils.orders.list.invalidate();
      utils.orders.listForDelivery.invalidate();
      utils.finance.getExpectedDaily.invalidate();
      utils.finance.getMyStatus.invalidate();
      utils.inventory.listInventory.invalidate();
      utils.finance.getTransactions.invalidate();
    },
    onError: (err: any) => toast.error(err.message || "Error al registrar entrega"),
  });

  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const sheetDeliveryPersonId = Number.isFinite(Number(deliveryPersonFilter)) ? Number(deliveryPersonFilter) : null;
  const sheetDate = dateFilter || today;
  const { data: deliverySheet, isLoading: isLoadingSheet } = trpc.orders.getDeliverySheet.useQuery(
    { deliveryPersonId: sheetDeliveryPersonId ?? 0, date: sheetDate },
    { enabled: user?.role === "admin" && isSheetOpen && sheetDeliveryPersonId !== null }
  );

  const dismissMutation = trpc.orders.dismissOrder.useMutation({
    onSuccess: () => {
      toast.success("Pedido dado de baja");
      setDismissOrderId(null);
      setCancelData({ cancelledBy: "client", reason: "" });
      utils.orders.list.invalidate();
    },
    onError: (err: any) => toast.error(`Error: ${err.message}`),
  });

  const requestCancellationMutation = trpc.orders.requestCancellation.useMutation({
    onSuccess: () => {
      toast.success("Solicitud de baja enviada al administrador");
      setCancellationRequestOrderId(null);
      setCancellationRequestReason("");
      utils.orders.listForDelivery.invalidate();
      utils.orders.list.invalidate();
    },
    onError: (err: any) => toast.error(`Error: ${err.message}`),
  });

  const rescheduleMutation = trpc.orders.rescheduleOrder.useMutation({
    onSuccess: () => {
      toast.success("Pedido reprogramado");
      setRescheduleOrderId(null);
      setRescheduleData({ reason: "", date: "", time: "" });
      utils.orders.list.invalidate();
      utils.orders.listForDelivery.invalidate();
    },
    onError: (err: any) => toast.error(`Error: ${err.message}`),
  });

  const requestRescheduleMutation = trpc.orders.requestReschedule.useMutation({
    onSuccess: () => {
      toast.success("Solicitud de reprogramación enviada");
      setRescheduleOrderId(null);
      setRescheduleData({ reason: "", date: "", time: "" });
      utils.orders.list.invalidate();
      utils.orders.listForDelivery.invalidate();
    },
    onError: (err: any) => toast.error(`Error: ${err.message}`),
  });

  const rejectRescheduleMutation = trpc.orders.rejectRescheduleRequest.useMutation({
    onSuccess: () => {
      toast.success("Solicitud rechazada");
      setRescheduleOrderId(null);
      utils.orders.list.invalidate();
    },
    onError: (err: any) => toast.error(`Error: ${err.message}`),
  });

  const bulkUpdateMutation = trpc.orders.bulkUpdateStatus.useMutation({
    onSuccess: (data) => {
      toast.success(`${data.updatedCount} pedidos actualizados correctamente`);
      setSelectedOrderIds([]);
      utils.orders.list.invalidate();
      utils.orders.listForDelivery.invalidate();
    },
    onError: (err: any) => toast.error(`Error: ${err.message}`),
  });

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== "all") count++;
    if (dateFilter && dateFilter !== "") count++;
    if (deliveryPersonFilter !== "all") count++;
    if (sortOrder !== "time_asc") count++;
    return count;
  }, [statusFilter, dateFilter, deliveryPersonFilter, sortOrder]);

  const sortedOrders = useMemo(() => {
    if (!orders) return [];

    let filtered = orders.filter((order: any) => {
      const searchMatch =
        order.orderNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (order.customerName && order.customerName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.zone && order.zone.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (order.customerPhone && order.customerPhone.includes(searchTerm)) ||
        (order.customerWhatsapp && order.customerWhatsapp.includes(searchTerm));

      const statusMatch = statusFilter === "all" || order.status === statusFilter;
      const dateMatch = !dateFilter || !order.deliveryDate || order.deliveryDate.startsWith(dateFilter);
      const deliveryPersonMatch =
        deliveryPersonFilter === "all" ||
        (deliveryPersonFilter === "none"
          ? !order.deliveryPersonId
          : order.deliveryPersonId === parseInt(deliveryPersonFilter));

      return searchMatch && statusMatch && dateMatch && deliveryPersonMatch;
    });

    if (sortOrder === "none") return filtered;

    return [...filtered].sort((a: any, b: any) => {
      const dateA = a.deliveryDate || "9999-12-31";
      const dateB = b.deliveryDate || "9999-12-31";
      const dateCompare =
        sortOrder === "time_asc" ? dateA.localeCompare(dateB) : dateB.localeCompare(dateA);
      if (dateCompare !== 0) return dateCompare;
      const timeA = a.deliveryTime || "99:99";
      const timeB = b.deliveryTime || "99:99";
      return sortOrder === "time_asc" ? timeA.localeCompare(timeB) : timeB.localeCompare(timeA);
    });
  }, [orders, searchTerm, statusFilter, sortOrder, dateFilter, deliveryPersonFilter]);

  // Pedidos por categoría
  const routeOrders = sortedOrders.filter((o: any) =>
    ["pending", "assigned", "in_transit", "rescheduled"].includes(o.status)
  );
  const deliveredOrders = sortedOrders.filter((o: any) => o.status === "delivered");
  const cancelledOrders = sortedOrders.filter((o: any) => o.status === "cancelled");

  // Paginación
  const paginatedRouteOrders = routeOrders.slice(
    (currentPage - 1) * ORDERS_PER_PAGE,
    currentPage * ORDERS_PER_PAGE
  );
  const paginatedDeliveredOrders = deliveredOrders.slice(
    (deliveredPage - 1) * ORDERS_PER_PAGE,
    deliveredPage * ORDERS_PER_PAGE
  );
  const paginatedCancelledOrders = cancelledOrders.slice(
    (cancelledPage - 1) * ORDERS_PER_PAGE,
    cancelledPage * ORDERS_PER_PAGE
  );

  const totalRoutePages = Math.ceil(routeOrders.length / ORDERS_PER_PAGE);
  const totalDeliveredPages = Math.ceil(deliveredOrders.length / ORDERS_PER_PAGE);
  const totalCancelledPages = Math.ceil(cancelledOrders.length / ORDERS_PER_PAGE);

  const selectAllRouteOrders = () => {
    if (selectedOrderIds.length === paginatedRouteOrders.length) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(paginatedRouteOrders.map((o: any) => o.id));
    }
  };

  const openQuickDeliver = (order: any) => {
    const method = order.paymentMethod === "qr" || order.paymentMethod === "transfer" ? order.paymentMethod : "cash";
    setDeliverPaymentMethod(method);
    setDeliverOrderId(order.id);
  };

  const openWhatsApp = (phone: string | null | undefined, orderNumber: string) => {
    if (!phone) {
      toast.error("Este pedido no tiene un número de teléfono registrado");
      return;
    }
    const cleaned = phone.replace(/\D/g, "");
    if (!cleaned || cleaned.length < 7) {
      toast.error("El número de teléfono no es válido");
      return;
    }
    let formatted = cleaned;
    if (cleaned.length === 8) {
      formatted = "591" + cleaned;
    } else if (cleaned.startsWith("0") && cleaned.length === 9) {
      formatted = "591" + cleaned.slice(1);
    } else if (cleaned.length > 8 && !cleaned.startsWith("591")) {
      if (cleaned.length !== 11) {
        formatted = "591" + cleaned;
      }
    }
    const url = `https://wa.me/+${formatted}?text=Hola!%20Te%20contactamos%20de%20Vitalia%20sobre%20tu%20pedido%20%23${orderNumber}`;
    window.open(url, "_blank");
  };

  const paymentMethodLabel = (method?: string) => {
    if (method === "cash") return "Efectivo";
    if (method === "qr") return "QR";
    if (method === "transfer") return "Transferencia";
    return "—";
  };

  const exportSheetCsv = () => {
    if (!deliverySheet) return;

    const lines: string[] = [];
    const sep = ";";
    const q = (value: any) => `"${String(value ?? "").replaceAll('"', '""')}"`;

    lines.push(
      [
        "N",
        "Pedido",
        "Cliente",
        "Tel",
        "Hora",
        "Zona",
        "Productos",
        "Total productos",
        "Método pago",
        "Cohorte",
        "Total Bs",
        "Observaciones",
      ].map(q).join(sep)
    );

    (deliverySheet.entries || []).forEach((row: any, idx: number) => {
      const order = row.order;
      const customer = row.customer;
      const products = (row.items || [])
        .map((item: any) => `${item.productName || `Producto #${item.productId}`} x${item.quantity}`)
        .join(" | ");
      const totalProducts = (row.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0);
      const tel = customer?.phone || customer?.whatsapp || customer?.clientNumber || "";

      lines.push(
        [
          idx + 1,
          order.orderNumber || order.id,
          customer?.name || "",
          tel,
          order.deliveryTime || "",
          order.zone || "",
          products,
          totalProducts,
          paymentMethodLabel(order.paymentMethod),
          row.cohort === "new" ? "Nuevo" : "Recompra",
          ((order.totalPrice || 0) / 100).toFixed(2),
          "",
        ].map(q).join(sep)
      );
    });

    lines.push("");
    lines.push(
      q("TOTAL") + sep + q("") + sep + q("") + sep + q("") + sep + q("") + sep + q("") + sep + q("") + sep +
      q(deliverySheet.totals?.totalProducts || 0) + sep + q("") + sep + q("") + sep +
      q(((deliverySheet.totals?.totalBs || 0) / 100).toFixed(2)) + sep + q("")
    );

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hoja-reparto-${deliverySheet.deliveryPersonName || deliverySheet.deliveryPersonId}-${deliverySheet.date}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const printSheet = () => {
    if (!deliverySheet) return;

    const escapeHtml = (value: any) =>
      String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");

    const rowsHtml = (deliverySheet.entries || []).map((row: any, idx: number) => {
      const order = row.order;
      const customer = row.customer;
      const tel = customer?.phone || customer?.whatsapp || customer?.clientNumber || "";
      const productsHtml = (row.items || [])
        .map((item: any) => `${escapeHtml(item.productName || `Producto #${item.productId}`)} x${escapeHtml(item.quantity)}`)
        .join("<br/>");
      const totalProducts = (row.items || []).reduce((sum: number, item: any) => sum + Number(item.quantity || 0), 0);

      return `
        <tr>
          <td>${idx + 1}</td>
          <td>${escapeHtml(order.orderNumber || order.id)}</td>
          <td>${escapeHtml(customer?.name || "")}</td>
          <td>${escapeHtml(tel)}</td>
          <td>${escapeHtml(order.deliveryTime || "")}</td>
          <td>${escapeHtml(order.zone || "")}</td>
          <td>${productsHtml}</td>
          <td style="text-align:right">${escapeHtml(totalProducts)}</td>
          <td>${escapeHtml(paymentMethodLabel(order.paymentMethod))}</td>
          <td>${row.cohort === "new" ? "Nuevo" : "Recompra"}</td>
          <td style="text-align:right">${((order.totalPrice || 0) / 100).toFixed(2)}</td>
          <td></td>
        </tr>
      `;
    }).join("");

    const html = `
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Hoja de reparto</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 18px; color: #1e293b; }
            h1 { font-size: 16px; margin: 0 0 6px 0; font-weight: 700; }
            .meta { font-size: 12px; color: #64748b; margin-bottom: 12px; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; }
            th { background: #f8fafc; font-weight: 600; text-align: left; }
            .totals { margin-top: 12px; font-size: 11px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
            .totals div { border: 1px solid #e2e8f0; border-radius: 6px; padding: 6px 8px; background: #f8fafc; }
            @page { size: landscape; margin: 10mm; }
          </style>
        </head>
        <body>
          <h1>Hoja de reparto del día</h1>
          <div class="meta">
            Fecha: <strong>${escapeHtml(deliverySheet.date)}</strong> &nbsp;|&nbsp;
            Repartidor: <strong>${escapeHtml(deliverySheet.deliveryPersonName || `#${deliverySheet.deliveryPersonId}`)}</strong>
          </div>
          <table>
            <thead>
              <tr>
                <th style="width:32px">N°</th>
                <th style="width:85px">Pedido</th>
                <th style="width:150px">Cliente</th>
                <th style="width:95px">Tel</th>
                <th style="width:60px">Hora</th>
                <th style="width:110px">Zona</th>
                <th>Productos</th>
                <th style="width:60px; text-align:right">Cant.</th>
                <th style="width:80px">Pago</th>
                <th style="width:75px">Cohorte</th>
                <th style="width:80px; text-align:right">Total Bs</th>
                <th style="width:120px">Observaciones</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
          <div class="totals">
            <div><strong>Total Bs:</strong> ${((deliverySheet.totals?.totalBs || 0) / 100).toFixed(2)}</div>
            <div><strong>Total productos:</strong> ${deliverySheet.totals?.totalProducts || 0}</div>
            <div><strong>Nuevos / Recompra:</strong> ${deliverySheet.totals?.newCustomers || 0} / ${deliverySheet.totals?.repeatCustomers || 0}</div>
            <div><strong>Efectivo:</strong> Bs. ${((deliverySheet.totals?.cashBs || 0) / 100).toFixed(2)}</div>
            <div><strong>QR:</strong> Bs. ${((deliverySheet.totals?.qrBs || 0) / 100).toFixed(2)}</div>
            <div><strong>Transferencia:</strong> Bs. ${((deliverySheet.totals?.transferBs || 0) / 100).toFixed(2)}</div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `;

    const w = window.open("", "_blank");
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const { data: closureStatus } = trpc.finance.hasPendingClosure.useQuery();
  const isLocked = user?.role === "user" && closureStatus?.hasPending;

  if (isLocked) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] flex items-center justify-center p-4">
        <Card className="max-w-md w-full rounded-2xl border border-slate-200/80 shadow-sm bg-white p-6 text-center space-y-4">
          <div className="bg-amber-50 w-12 h-12 rounded-xl flex items-center justify-center mx-auto text-amber-600">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Aplicación Inhabilitada</h2>
            <p className="text-xs text-slate-500 mt-1">
              Para poder utilizar la aplicación, solicite la habilitación en administración tras el cierre de caja.
            </p>
          </div>
          <Link href="/repartidor/finance">
            <Button className="w-full h-9 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white">
              Ir a Cierre de Caja
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (isLoading || isLoadingDelivery) {
    return (
      <div className="min-h-screen bg-[#FAFAFC] p-6 flex items-center justify-center">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500 animate-pulse">
          <Package className="h-4 w-4 animate-spin text-emerald-600" />
          <span>Cargando pedidos...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-slate-900 p-3 sm:p-6 lg:p-8 pb-28 lg:pb-16 font-sans">
      <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">
        {/* Cabecera Minimalista */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Gestión de <span className="text-emerald-600">Pedidos</span>
              </h1>
              {branches.length > 0 && (
                <div className="flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-2.5 py-1 shadow-2xs">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Sucursal:
                  </span>
                  <select
                    value={activeBranchId}
                    onChange={(e) => setActiveBranchId(Number(e.target.value))}
                    className="bg-transparent text-xs font-semibold text-slate-800 outline-none cursor-pointer"
                  >
                    {branches.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.isMainWarehouse ? "🏢 " : "🏪 "}
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <p className="text-xs text-slate-400 hidden sm:block mt-0.5">
              Administra y monitorea las entregas diarias
            </p>
          </div>

          <div className="flex items-center gap-2">
            {user?.role === "admin" && (
              <Link href="/create-order">
                <Button className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs gap-1.5 font-semibold text-xs transition-all">
                  <Plus className="h-3.5 w-3.5" />
                  <span>Nuevo Pedido</span>
                </Button>
              </Link>
            )}
            {user?.role === "user" && (
              <Link href="/delivery-load">
                <Button className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs gap-1.5 font-semibold text-xs transition-all">
                  <Package className="h-3.5 w-3.5" />
                  <span>Ver mi carga</span>
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Barra de Filtros Compacta y Sticky en Móvil */}
        <div className="sticky top-14 md:top-0 z-20 -mx-3 px-3 sm:mx-0 sm:px-0">
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/80 p-2.5 sm:p-3 shadow-2xs space-y-2.5">
            {/* Fila principal compacta */}
            <div className="flex items-center gap-2">
              {/* Buscador */}
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <Input
                  placeholder="Buscar pedido, cliente, zona..."
                  className="h-8.5 pl-8 pr-7 text-xs rounded-xl border-slate-200/80 bg-slate-50/50 hover:bg-white focus:bg-white focus-visible:ring-1 focus-visible:ring-emerald-500"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Botones rápidos de fecha (Chips) */}
              <div className="hidden sm:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDateFilter(today)}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                    dateFilter === today
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const tomorrow = new Date();
                    tomorrow.setDate(tomorrow.getDate() + 1);
                    setDateFilter(tomorrow.toISOString().split("T")[0]);
                  }}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                    dateFilter === new Date(Date.now() + 86400000).toISOString().split("T")[0]
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Mañana
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilter("")}
                  className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                    dateFilter === ""
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Todos
                </button>
              </div>

              {/* Botón toggle de filtros avanzados */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsFiltersVisible(!isFiltersVisible)}
                className={`h-8.5 px-2.5 rounded-xl text-xs font-semibold gap-1.5 border-slate-200/80 ${
                  activeFiltersCount > 0 ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "text-slate-700"
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                <span className="hidden xs:inline">Filtros</span>
                {activeFiltersCount > 0 && (
                  <span className="h-4 w-4 rounded-full bg-emerald-600 text-white text-[10px] flex items-center justify-center font-mono">
                    {activeFiltersCount}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform duration-200 ${
                    isFiltersVisible ? "rotate-180" : ""
                  }`}
                />
              </Button>
            </div>

            {/* Chips rápidos en móvil para un toque veloz */}
            <div className="flex sm:hidden items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
              <button
                type="button"
                onClick={() => setDateFilter(today)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all ${
                  dateFilter === today
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  setDateFilter(tomorrow.toISOString().split("T")[0]);
                }}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all ${
                  dateFilter === new Date(Date.now() + 86400000).toISOString().split("T")[0]
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Mañana
              </button>
              <button
                type="button"
                onClick={() => setDateFilter("")}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-all ${
                  dateFilter === ""
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Todos
              </button>
            </div>

            {/* Panel de Filtros Desplegable */}
            {isFiltersVisible && (
              <div className="pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {/* Selector de Fecha directa */}
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Fecha Específica
                  </label>
                  <Input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="h-8.5 text-xs rounded-xl border-slate-200 bg-white"
                  />
                </div>

                {/* Filtro de Estado */}
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Estado
                  </label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="h-8.5 text-xs rounded-xl border-slate-200 bg-white">
                      <SelectValue placeholder="Estado" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos los estados</SelectItem>
                      <SelectItem value="pending">Pendientes</SelectItem>
                      <SelectItem value="assigned">Asignados</SelectItem>
                      <SelectItem value="in_transit">En ruta</SelectItem>
                      <SelectItem value="delivered">Entregados</SelectItem>
                      <SelectItem value="cancelled">Cancelados</SelectItem>
                      <SelectItem value="rescheduled">Reprogramados</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Filtro de Repartidor (Admin) */}
                {user?.role === "admin" && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Repartidor
                    </label>
                    <Select value={deliveryPersonFilter} onValueChange={setDeliveryPersonFilter}>
                      <SelectTrigger className="h-8.5 text-xs rounded-xl border-slate-200 bg-white">
                        <SelectValue placeholder="Repartidor" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Todos los repartidores</SelectItem>
                        <SelectItem value="none">Sin asignar</SelectItem>
                        {((deliveryPersons as any[]) || [])
                          .filter((u: any) => u?.role === "user")
                          .map((u: any) => (
                            <SelectItem key={u.id} value={String(u.id)}>
                              {u.name || u.username || `Usuario #${u.id}`}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Orden de Horario */}
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Orden
                  </label>
                  <Select value={sortOrder} onValueChange={(val: any) => setSortOrder(val)}>
                    <SelectTrigger className="h-8.5 text-xs rounded-xl border-slate-200 bg-white">
                      <SelectValue placeholder="Ordenar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="time_asc">Hora (Más temprano primero)</SelectItem>
                      <SelectItem value="time_desc">Hora (Más tarde primero)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Botones de acción del filtro */}
                <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between pt-1">
                  {user?.role === "admin" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsSheetOpen(true)}
                      disabled={sheetDeliveryPersonId === null}
                      className="h-8 px-2.5 rounded-lg text-xs font-semibold gap-1.5 border-slate-200 text-slate-700"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Hoja de Reparto</span>
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("all");
                      setDateFilter("");
                      setSortOrder("time_asc");
                      setDeliveryPersonFilter("all");
                    }}
                    className="h-8 px-2.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-700 hover:bg-slate-100 ml-auto gap-1"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Restablecer</span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Tabs de Segmentación Minimalistas */}
        <Tabs defaultValue="route" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <TabsList className="bg-slate-200/60 p-0.5 rounded-xl h-9 w-full sm:w-auto grid grid-cols-3 sm:flex">
              <TabsTrigger
                value="route"
                className="rounded-lg h-8 px-3 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-2xs gap-1.5"
              >
                <span>En Ruta</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-900 text-white text-[10px] font-mono">
                  {routeOrders.length}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="delivered"
                className="rounded-lg h-8 px-3 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-2xs gap-1.5"
              >
                <span>Entregados</span>
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-600 text-white text-[10px] font-mono">
                  {deliveredOrders.length}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="cancelled"
                className="rounded-lg h-8 px-3 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-2xs gap-1.5"
              >
                <span>Bajas</span>
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-mono">
                  {cancelledOrders.length}
                </span>
              </TabsTrigger>
            </TabsList>

            <p className="text-xs text-slate-400 font-medium hidden sm:block">
              Total: <strong className="text-slate-700 font-semibold">{sortedOrders.length}</strong> pedidos
            </p>
          </div>

          {/* Tab Content: En Ruta */}
          <TabsContent value="route" className="space-y-3.5 focus-visible:outline-none">
            {/* Barra de Selección Múltiple */}
            {selectedOrderIds.length > 0 && (
              <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-xl p-2.5 flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white font-mono text-xs font-semibold">
                    {selectedOrderIds.length}
                  </span>
                  <span className="text-xs font-medium text-indigo-950">
                    pedidos seleccionados
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7.5 px-2.5 text-xs text-indigo-700 hover:bg-indigo-100 rounded-lg"
                    onClick={() => setSelectedOrderIds([])}
                  >
                    Desmarcar
                  </Button>
                  <Button
                    size="sm"
                    className="h-7.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg gap-1.5"
                    onClick={() => {
                      bulkUpdateMutation.mutate({
                        orderIds: selectedOrderIds,
                        status: "delivered",
                      });
                    }}
                    disabled={bulkUpdateMutation.isPending}
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                    <span>Marcar Entregados</span>
                  </Button>
                </div>
              </div>
            )}

            {/* Checkbox Seleccionar Todos */}
            {paginatedRouteOrders.length > 0 && (
              <div className="flex items-center gap-2 px-1">
                <Checkbox
                  id="selectAll"
                  checked={
                    paginatedRouteOrders.length > 0 &&
                    selectedOrderIds.length === paginatedRouteOrders.length
                  }
                  onCheckedChange={selectAllRouteOrders}
                  className="h-4 w-4 rounded"
                />
                <label
                  htmlFor="selectAll"
                  className="text-xs font-medium cursor-pointer text-slate-500 hover:text-slate-800 select-none"
                >
                  Seleccionar todos en esta página ({paginatedRouteOrders.length})
                </label>
              </div>
            )}

            <OrderGrid
              orders={paginatedRouteOrders}
              user={user}
              openWhatsApp={openWhatsApp}
              setRescheduleOrderId={setRescheduleOrderId}
              setRescheduleData={setRescheduleData}
              setDeliverOrderId={setDeliverOrderId}
              onQuickDeliver={openQuickDeliver}
              setCancellationRequestOrderId={setCancellationRequestOrderId}
              setDismissOrderId={setDismissOrderId}
              selectedOrderIds={selectedOrderIds}
              toggleSelection={toggleSelection}
            />

            {totalRoutePages > 1 && (
              <PaginationControls
                currentPage={currentPage}
                totalPages={totalRoutePages}
                onPageChange={setCurrentPage}
              />
            )}
          </TabsContent>

          {/* Tab Content: Entregados */}
          <TabsContent value="delivered" className="space-y-3.5 focus-visible:outline-none">
            <OrderGrid
              orders={paginatedDeliveredOrders}
              user={user}
              openWhatsApp={openWhatsApp}
              setRescheduleOrderId={setRescheduleOrderId}
              setRescheduleData={setRescheduleData}
              setDeliverOrderId={setDeliverOrderId}
              onQuickDeliver={openQuickDeliver}
              setCancellationRequestOrderId={setCancellationRequestOrderId}
              setDismissOrderId={setDismissOrderId}
            />
            {totalDeliveredPages > 1 && (
              <PaginationControls
                currentPage={deliveredPage}
                totalPages={totalDeliveredPages}
                onPageChange={setDeliveredPage}
              />
            )}
          </TabsContent>

          {/* Tab Content: Bajas */}
          <TabsContent value="cancelled" className="space-y-3.5 focus-visible:outline-none">
            <OrderGrid
              orders={paginatedCancelledOrders}
              user={user}
              openWhatsApp={openWhatsApp}
              setRescheduleOrderId={setRescheduleOrderId}
              setRescheduleData={setRescheduleData}
              setDeliverOrderId={setDeliverOrderId}
              onQuickDeliver={openQuickDeliver}
              setCancellationRequestOrderId={setCancellationRequestOrderId}
              setDismissOrderId={setDismissOrderId}
            />
            {totalCancelledPages > 1 && (
              <PaginationControls
                currentPage={cancelledPage}
                totalPages={totalCancelledPages}
                onPageChange={setCancelledPage}
              />
            )}
          </TabsContent>
        </Tabs>

        {/* Diálogo: solicitar baja (repartidor) */}
        <Dialog
          open={cancellationRequestOrderId !== null}
          onOpenChange={(open) => !open && setCancellationRequestOrderId(null)}
        >
          <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Solicitar baja de pedido
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Se enviará una solicitud al administrador para cancelar la entrega.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <label className="text-xs font-semibold text-slate-700">Motivo</label>
              <Textarea
                placeholder="Ej: Cliente no responde, dirección incorrecta, etc."
                value={cancellationRequestReason}
                onChange={(e) => setCancellationRequestReason(e.target.value)}
                className="text-xs rounded-xl border-slate-200 min-h-[70px]"
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancellationRequestOrderId(null)}
                className="h-8.5 rounded-xl text-xs font-medium"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="h-8.5 rounded-xl text-xs font-semibold"
                onClick={() => {
                  if (!cancellationRequestOrderId) return;
                  requestCancellationMutation.mutate({
                    orderId: cancellationRequestOrderId,
                    reason: cancellationRequestReason,
                  });
                }}
                disabled={
                  requestCancellationMutation.isPending ||
                  cancellationRequestReason.trim().length < 3
                }
              >
                Enviar solicitud
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Diálogo: entregar pedido (repartidor) */}
        <Dialog
          open={deliverOrderId !== null}
          onOpenChange={(open) => !open && setDeliverOrderId(null)}
        >
          <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Confirmar Entrega
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Indica la forma con la que el cliente realizó el pago:
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setDeliverPaymentMethod("cash")}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                    deliverPaymentMethod === "cash"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <DollarSign className="h-5 w-5 mb-1" />
                  <span className="text-xs font-semibold">Efectivo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliverPaymentMethod("qr")}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                    deliverPaymentMethod === "qr"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <span className="font-bold text-sm mb-1">QR</span>
                  <span className="text-xs font-semibold">Pago QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliverPaymentMethod("transfer")}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-all ${
                    deliverPaymentMethod === "transfer"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-800 shadow-2xs"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <Building2 className="h-5 w-5 mb-1" />
                  <span className="text-xs font-semibold">Transfer.</span>
                </button>
              </div>

              {!openingStatus?.hasActive && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-medium">
                  Tu caja de {deliverPaymentMethod.toUpperCase()} no tiene apertura activa. Abre tu caja antes de registrar el cobro.
                </div>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeliverOrderId(null)}
                className="h-8.5 rounded-xl text-xs font-medium"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                className="h-8.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={() => {
                  const order = orders?.find((o: any) => o.id === deliverOrderId);
                  if (!order || !openingStatus?.hasActive) return;
                  recordPaymentMutation.mutate({
                    orderId: order.id,
                    amount: order.totalPrice,
                    method: deliverPaymentMethod,
                  });
                }}
                disabled={recordPaymentMutation.isPending || !openingStatus?.hasActive}
              >
                {recordPaymentMutation.isPending ? "Procesando..." : "Registrar Entrega"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Diálogo: hoja de reparto (admin) */}
        <Dialog open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <DialogContent className="max-w-4xl rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Hoja de Reparto del Día
              </DialogTitle>
            </DialogHeader>

            {sheetDeliveryPersonId === null ? (
              <div className="py-4 text-xs text-slate-500">
                Selecciona un repartidor para generar la hoja.
              </div>
            ) : isLoadingSheet || !deliverySheet ? (
              <div className="py-4 text-xs text-slate-500 animate-pulse">
                Cargando datos de la hoja...
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
                  <div className="flex items-center gap-3">
                    <span><strong>Fecha:</strong> {deliverySheet.date}</span>
                    <span><strong>Repartidor:</strong> {deliverySheet.deliveryPersonName || `#${deliverySheet.deliveryPersonId}`}</span>
                    <span><strong>Pedidos:</strong> {deliverySheet.entries.length}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => printSheet()}
                      className="h-7.5 px-2.5 text-xs rounded-lg gap-1"
                    >
                      <Printer className="h-3 w-3" />
                      <span>Imprimir</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => exportSheetCsv()}
                      className="h-7.5 px-2.5 text-xs rounded-lg gap-1"
                    >
                      <FileSpreadsheet className="h-3 w-3" />
                      <span>CSV</span>
                    </Button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200/80 max-h-72">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="px-2.5 py-2 text-left font-semibold">N°</th>
                        <th className="px-2.5 py-2 text-left font-semibold">Pedido</th>
                        <th className="px-2.5 py-2 text-left font-semibold">Cliente</th>
                        <th className="px-2.5 py-2 text-left font-semibold">Hora</th>
                        <th className="px-2.5 py-2 text-left font-semibold">Zona</th>
                        <th className="px-2.5 py-2 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {deliverySheet.entries.map((row: any, idx: number) => (
                        <tr key={row.order.id} className="hover:bg-slate-50/50">
                          <td className="px-2.5 py-1.5">{idx + 1}</td>
                          <td className="px-2.5 py-1.5 font-mono font-medium">{row.order.orderNumber}</td>
                          <td className="px-2.5 py-1.5">{row.customer?.name || "—"}</td>
                          <td className="px-2.5 py-1.5 font-mono text-slate-500">{row.order.deliveryTime || "—"}</td>
                          <td className="px-2.5 py-1.5 text-slate-500">{row.order.zone || "—"}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono font-bold text-emerald-700">
                            {formatCurrency(row.order.totalPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSheetOpen(false)}
                className="h-8.5 rounded-xl text-xs"
              >
                Cerrar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Diálogo: Dar de Baja (Admin) */}
        <Dialog open={dismissOrderId !== null} onOpenChange={(open) => !open && setDismissOrderId(null)}>
          <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Dar de baja pedido
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Los productos volverán al inventario automáticamente.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  ¿Quién cancela?
                </label>
                <div className="flex gap-1.5">
                  {(["client", "company", "system"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setCancelData((prev) => ({ ...prev, cancelledBy: opt }))}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all ${
                        cancelData.cancelledBy === opt
                          ? "bg-slate-900 text-white shadow-2xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {opt === "client" ? "Cliente" : opt === "company" ? "Empresa" : "Sistema"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Motivo de la baja *
                </label>
                <Textarea
                  placeholder="Escribe el motivo aquí..."
                  value={cancelData.reason}
                  onChange={(e) => setCancelData((prev) => ({ ...prev, reason: e.target.value }))}
                  className="text-xs rounded-xl border-slate-200 min-h-[65px]"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDismissOrderId(null)}
                className="h-8.5 rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="h-8.5 rounded-xl text-xs font-semibold"
                disabled={dismissMutation.isPending || !cancelData.reason.trim()}
                onClick={() =>
                  dismissOrderId && dismissMutation.mutate({ orderId: dismissOrderId, ...cancelData })
                }
              >
                {dismissMutation.isPending ? "Procesando..." : "Confirmar Baja"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Diálogo: Reprogramación */}
        <Dialog open={rescheduleOrderId !== null} onOpenChange={(open) => !open && setRescheduleOrderId(null)}>
          <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900">
                Reprogramar pedido
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Nueva Fecha
                  </label>
                  <Input
                    type="date"
                    value={rescheduleData.date}
                    onChange={(e) => setRescheduleData({ ...rescheduleData, date: e.target.value })}
                    className="h-8.5 text-xs rounded-xl border-slate-200"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    Nueva Hora
                  </label>
                  <Input
                    type="time"
                    value={rescheduleData.time}
                    onChange={(e) => setRescheduleData({ ...rescheduleData, time: e.target.value })}
                    className="h-8.5 text-xs rounded-xl border-slate-200"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Motivo
                </label>
                <Textarea
                  placeholder="Indica el motivo del cambio..."
                  value={rescheduleData.reason}
                  onChange={(e) => setRescheduleData({ ...rescheduleData, reason: e.target.value })}
                  className="text-xs rounded-xl border-slate-200 min-h-[65px]"
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRescheduleOrderId(null)}
                className="h-8.5 rounded-xl text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                className="h-8.5 rounded-xl text-xs font-semibold bg-orange-600 hover:bg-orange-700 text-white"
                onClick={() => {
                  if (!rescheduleOrderId) return;
                  const data = {
                    orderId: rescheduleOrderId,
                    reason: rescheduleData.reason,
                    newDate: rescheduleData.date,
                    newTime: rescheduleData.time,
                  };
                  if (user?.role === "admin") {
                    rescheduleMutation.mutate(data);
                  } else {
                    requestRescheduleMutation.mutate(data);
                  }
                }}
                disabled={
                  rescheduleMutation.isPending ||
                  requestRescheduleMutation.isPending ||
                  !rescheduleData.reason
                }
              >
                {user?.role === "admin" ? "Guardar" : "Solicitar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

// Grilla de Pedidos Optimizada para Móviles (Densidad Alta y Reducción del 70% de Scroll)
function OrderGrid({
  orders,
  user,
  openWhatsApp,
  setRescheduleOrderId,
  setRescheduleData,
  setDeliverOrderId,
  onQuickDeliver,
  setCancellationRequestOrderId,
  setDismissOrderId,
  selectedOrderIds = [],
  toggleSelection = () => {},
}: any) {
  if (orders.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-8 text-center border border-slate-200/80 shadow-2xs space-y-2">
        <Package className="h-8 w-8 text-slate-300 mx-auto" />
        <p className="text-slate-500 font-semibold text-xs">No hay pedidos en esta categoría</p>
        <p className="text-slate-400 text-[11px]">Prueba ajustando los filtros de búsqueda</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
      {orders.map((order: any) => {
        const isSelected = selectedOrderIds.includes(order.id);

        return (
          <div
            key={order.id}
            className={`group rounded-2xl border bg-white transition-all shadow-2xs hover:shadow-xs hover:border-slate-300 p-3.5 space-y-2.5 ${
              isSelected
                ? "border-emerald-500 bg-emerald-50/15 ring-1 ring-emerald-500"
                : "border-slate-200/80"
            }`}
          >
            {/* Fila 1: Checkbox, Código, Estado y Total */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {user?.role === "admin" && (
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => toggleSelection(order.id)}
                    className="h-4 w-4 rounded data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
                  />
                )}
                <span className="font-mono font-bold text-xs sm:text-sm text-slate-900 tracking-tight">
                  #{order.orderNumber}
                </span>
                <StatusBadge status={order.status} />
              </div>

              <div className="text-right flex-shrink-0">
                <span className="font-mono font-bold text-sm sm:text-base text-emerald-700">
                  {formatCurrency(order.totalPrice)}
                </span>
              </div>
            </div>

            {/* Fila 2: Cliente y Zona */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <User className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                <span className="font-semibold text-slate-800 truncate max-w-[150px] sm:max-w-[200px]">
                  {order.customerName || "Cliente"}
                </span>
              </div>
              <div className="flex items-center gap-1 text-slate-500 text-[11px] min-w-0">
                <MapPin className="h-3 w-3 text-slate-400 flex-shrink-0" />
                <span className="truncate max-w-[130px] sm:max-w-[160px]">
                  {order.zone || "Sin zona"}
                </span>
              </div>
            </div>

            {/* Fila 3: Chips de Entrega, Repartidor y Pago */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 pt-0.5">
              {/* Fecha y Hora */}
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                <CalendarIcon className="h-3 w-3 text-slate-400" />
                <span>{formatDeliveryDate(order.deliveryDate)}</span>
                {order.deliveryTime && (
                  <span className="text-slate-500 font-mono">· {order.deliveryTime}</span>
                )}
              </div>

              {/* Repartidor */}
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                <Package className="h-3 w-3 text-slate-400" />
                <span className="truncate max-w-[110px]">
                  {order.deliveryPersonName || "Sin asignar"}
                </span>
              </div>

              {/* Pago */}
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 font-medium text-[10px]">
                {order.paymentMethod === "cash"
                  ? "Efectivo"
                  : order.paymentMethod === "qr"
                  ? "QR"
                  : order.paymentMethod === "transfer"
                  ? "Transfer."
                  : "—"}
              </span>
            </div>

            {/* Alertas de solicitud de reprogramación o baja */}
            {(order.rescheduleRequested === 1 || order.cancellationRequested === 1) && (
              <div className="space-y-1 pt-0.5">
                {order.rescheduleRequested === 1 && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-orange-50 text-orange-800 border border-orange-200/70 text-[11px]">
                    <CalendarIcon className="h-3 w-3 text-orange-600 flex-shrink-0 animate-pulse" />
                    <span className="font-semibold">Reprogramación:</span>
                    <span className="italic truncate">{order.rescheduleReason || "Solicitada"}</span>
                  </div>
                )}
                {order.cancellationRequested === 1 && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200/70 text-[11px]">
                    <Trash2 className="h-3 w-3 text-rose-600 flex-shrink-0 animate-pulse" />
                    <span className="font-semibold">Baja solicitada:</span>
                    <span className="italic truncate">{order.cancellationReason || "Solicitada"}</span>
                  </div>
                )}
              </div>
            )}

            {/* Observaciones si las hay */}
            {order.notes && (
              <p className="text-[11px] text-amber-900 bg-amber-50/70 border border-amber-200/50 rounded-lg px-2.5 py-1 line-clamp-1 italic">
                <span className="font-semibold not-italic text-amber-700">Nota:</span> "{order.notes}"
              </p>
            )}

            {/* Fila 4: Acciones (Compactas y Alineadas en 1 sola fila) */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {/* Botón WhatsApp */}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 px-2.5 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 font-semibold text-xs gap-1 transition-colors"
                  onClick={() =>
                    openWhatsApp(
                      order.customerWhatsapp || order.customerPhone || order.customerNumber,
                      order.orderNumber
                    )
                  }
                  title="Escribir por WhatsApp"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline">WhatsApp</span>
                </Button>

                {/* Botón Llamar rápido (Móvil / Reparto) */}
                {(order.customerPhone || order.customerWhatsapp || order.customerNumber) && (
                  <a
                    href={`tel:${order.customerPhone || order.customerWhatsapp || order.customerNumber}`}
                    className="inline-flex items-center justify-center h-8 px-2 rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200/80 text-xs font-semibold transition-colors"
                    title="Llamar al cliente"
                  >
                    <Phone className="h-3.5 w-3.5" />
                  </a>
                )}

                {/* Botón GPS / Google Maps (1 toque para ruta) */}
                {(order.zone || order.customerAddress) && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [order.customerAddress, order.zone].filter(Boolean).join(", ")
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 h-8 px-2 rounded-lg text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/70 text-xs font-semibold transition-colors"
                    title="Abrir ubicación en Google Maps"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Mapa</span>
                  </a>
                )}

                {/* Botón Entrega Rápida (Repartidor en ruta) */}
                {user?.role === "user" &&
                  (order.status === "assigned" ||
                    order.status === "in_transit" ||
                    order.status === "rescheduled") && (
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 px-2.5 rounded-lg font-semibold text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                      onClick={() => (onQuickDeliver ? onQuickDeliver(order) : setDeliverOrderId(order.id))}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Entregar</span>
                    </Button>
                  )}

                {/* Botón Ver Detalle */}
                <Link href={`/order/${order.id}`}>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-8 px-2.5 rounded-lg font-semibold text-xs gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Detalle</span>
                  </Button>
                </Link>
              </div>

              {/* Acciones Secundarias (Editar, Reprogramar, Cancelar) */}
              <div className="flex items-center gap-1">
                {/* En desktop mostramos acciones rápidas */}
                <div className="hidden sm:flex items-center gap-1">
                  {user?.role === "admin" && (
                    <Link href={`/edit-order/${order.id}`}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7.5 px-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-xs font-medium gap-1"
                      >
                        <Edit className="h-3.5 w-3.5" />
                        <span>Editar</span>
                      </Button>
                    </Link>
                  )}
                  {user?.role === "admin" && order.status !== "cancelled" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setRescheduleOrderId(order.id);
                        if (order.rescheduleRequested === 1) {
                          setRescheduleData({
                            date: order.requestedDate || "",
                            time: order.requestedTime || "",
                            reason: order.rescheduleReason || "",
                          });
                        } else {
                          setRescheduleData({
                            date: order.deliveryDate || "",
                            time: order.deliveryTime || "",
                            reason: order.rescheduleReason || "",
                          });
                        }
                      }}
                      className="h-7.5 px-2 rounded-lg text-orange-600 hover:text-orange-700 hover:bg-orange-50 text-xs font-medium gap-1"
                    >
                      <CalendarIcon className="h-3.5 w-3.5" />
                      <span>Reprogramar</span>
                    </Button>
                  )}
                  {user?.role === "admin" && order.status !== "cancelled" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDismissOrderId(order.id)}
                      className="h-7.5 px-2 rounded-lg text-rose-600 hover:text-rose-700 hover:bg-rose-50 text-xs font-medium gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Baja</span>
                    </Button>
                  )}
                </div>

                {/* Dropdown Menu para Móvil y opciones compactas */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7.5 w-7.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                      title="Más opciones"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    className="w-44 rounded-xl shadow-lg border border-slate-200/80 bg-white p-1"
                  >
                    {user?.role === "admin" && (
                      <Link href={`/edit-order/${order.id}`}>
                        <DropdownMenuItem className="text-xs font-medium cursor-pointer rounded-lg py-1.5 flex items-center gap-2">
                          <Edit className="h-3.5 w-3.5 text-slate-500" />
                          <span>Editar pedido</span>
                        </DropdownMenuItem>
                      </Link>
                    )}

                    {user?.role === "admin" && order.status !== "cancelled" && (
                      <DropdownMenuItem
                        onClick={() => {
                          setRescheduleOrderId(order.id);
                          if (order.rescheduleRequested === 1) {
                            setRescheduleData({
                              date: order.requestedDate || "",
                              time: order.requestedTime || "",
                              reason: order.rescheduleReason || "",
                            });
                          } else {
                            setRescheduleData({
                              date: order.deliveryDate || "",
                              time: order.deliveryTime || "",
                              reason: order.rescheduleReason || "",
                            });
                          }
                        }}
                        className="text-xs font-medium cursor-pointer rounded-lg py-1.5 flex items-center gap-2 text-orange-600 focus:text-orange-700 focus:bg-orange-50"
                      >
                        <CalendarIcon className="h-3.5 w-3.5" />
                        <span>
                          {order.rescheduleRequested === 1 ? "Revisar reprogramación" : "Reprogramar"}
                        </span>
                      </DropdownMenuItem>
                    )}

                    {user?.role === "user" &&
                      order.status !== "cancelled" &&
                      order.status !== "delivered" &&
                      order.cancellationRequested !== 1 && (
                        <DropdownMenuItem
                          onClick={() => setCancellationRequestOrderId(order.id)}
                          className="text-xs font-medium cursor-pointer rounded-lg py-1.5 flex items-center gap-2 text-rose-600 focus:text-rose-700 focus:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Solicitar baja</span>
                        </DropdownMenuItem>
                      )}

                    {user?.role === "admin" && order.status !== "cancelled" && (
                      <>
                        <DropdownMenuSeparator className="my-1" />
                        <DropdownMenuItem
                          onClick={() => setDismissOrderId(order.id)}
                          className="text-xs font-medium cursor-pointer rounded-lg py-1.5 flex items-center gap-2 text-rose-600 focus:text-rose-700 focus:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Dar de baja</span>
                        </DropdownMenuItem>
                      </>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Badge de Estado Minimalista
function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string; border: string; label: string }> = {
    pending: {
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-200/80",
      label: "Pendiente",
    },
    assigned: {
      bg: "bg-blue-50",
      text: "text-blue-700",
      border: "border-blue-200/80",
      label: "Asignado",
    },
    in_transit: {
      bg: "bg-purple-50",
      text: "text-purple-700",
      border: "border-purple-200/80",
      label: "En ruta",
    },
    delivered: {
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-200/80",
      label: "Entregado",
    },
    cancelled: {
      bg: "bg-rose-50",
      text: "text-rose-700",
      border: "border-rose-200/80",
      label: "Cancelado",
    },
    rescheduled: {
      bg: "bg-orange-50",
      text: "text-orange-700",
      border: "border-orange-200/80",
      label: "Reprogramado",
    },
  };

  const current = config[status] || {
    bg: "bg-slate-50",
    text: "text-slate-600",
    border: "border-slate-200",
    label: status,
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${current.bg} ${current.text} ${current.border}`}
    >
      {current.label}
    </span>
  );
}

// Paginación Compacta
function PaginationControls({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex items-center justify-center gap-1.5 py-3">
      <Button
        variant="outline"
        size="sm"
        className="h-8 w-8 p-0 rounded-lg border-slate-200"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </Button>

      <div className="flex items-center gap-1">
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
          <Button
            key={page}
            variant={page === currentPage ? "default" : "outline"}
            size="sm"
            className={`h-8 w-8 p-0 rounded-lg text-xs font-semibold ${
              page === currentPage
                ? "bg-slate-900 text-white"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
            onClick={() => onPageChange(page)}
          >
            {page}
          </Button>
        ))}
      </div>

      <Button
        variant="outline"
        size="sm"
        className="h-8 w-8 p-0 rounded-lg border-slate-200"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}

import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Package,
  Trash,
  WalletCards,
  Printer,
  User,
  Truck,
  FileSpreadsheet,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  DollarSign,
  TrendingUp,
  Layers,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Clock,
  Phone,
  Check,
  Building2,
  QrCode,
  Banknote,
  Search,
  Lock,
  Unlock,
  Calculator,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { formatCurrency } from "@/lib/currency";

function BoxStatusIndicatorSmall({ personId, openings }: { personId: number; openings: any[] }) {
  const activeOpening = openings?.find(
    (o) => o.responsibleUserId === personId && o.status === "open"
  );

  if (activeOpening) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
        <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-tight">Abierta</span>
      </div>
    );
  } else {
    return (
      <div className="flex items-center gap-1.5">
        <span className="relative flex h-2 w-2">
          <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-300"></span>
        </span>
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Cerrada</span>
      </div>
    );
  }
}

export default function DeliveryPersons() {
  const getLocalDateInputValue = () => {
    const now = new Date();
    const offsetMs = now.getTimezoneOffset() * 60 * 1000;
    return new Date(now.getTime() - offsetMs).toISOString().split("T")[0];
  };

  const today = getLocalDateInputValue();
  const [selectedDate, setSelectedDate] = useState(today);
  const [flavorSearch, setFlavorSearch] = useState("");
  const [expandedRepartidores, setExpandedRepartidores] = useState<Record<number, boolean>>({});

  const toggleRepartidorExpand = (id: number) => {
    setExpandedRepartidores((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Queries
  const { data: deliveryPersons, refetch: refetchPersons } = trpc.users.listDeliveryPersons.useQuery();
  const { data: cashOpenings, refetch: refetchOpenings } = trpc.finance.getCashOpenings.useQuery();
  const activeOpenings = (cashOpenings as any[]) || [];

  const {
    data: logisticsData,
    isLoading: isLoadingLogistics,
    refetch: refetchLogistics,
  } = trpc.orders.getDailyLogisticsSummary.useQuery({ date: selectedDate });

  const { data: products } = trpc.inventory.getProductsWithStock.useQuery();

  // Estados de formularios y diálogos
  const [isOpen, setIsOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    name: "",
    email: "",
    role: "user",
  });

  // Estados para Cierre de Caja por Administrador
  const [closeCashDialogOpen, setCloseCashDialogOpen] = useState(false);
  const [closeAllDialogOpen, setCloseAllDialogOpen] = useState(false);
  const [selectedClosurePerson, setSelectedClosurePerson] = useState<any>(null);
  const [blindCountMode, setBlindCountMode] = useState(true);
  const [blindRevealed, setBlindRevealed] = useState(false);
  const [closureForm, setClosureForm] = useState({
    reportedCash: 0,
    reportedQr: 0,
    reportedTransfer: 0,
    expenses: 0,
    notes: "",
  });

  // Estado para gestión de carga extra
  const [loadDialogOpen, setLoadDialogOpen] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<any>(null);
  const [newLoadData, setNewLoadData] = useState({
    productId: "",
    quantity: 1,
    type: "sale" as "sale" | "sample",
    notes: "",
  });

  const [sheetDialogOpen, setSheetDialogOpen] = useState(false);

  const { data: currentExtraLoad, refetch: refetchExtraLoad } = trpc.orders.getExtraLoad.useQuery(
    { deliveryPersonId: selectedPerson?.id, date: selectedDate },
    { enabled: !!selectedPerson }
  );

  const { data: deliverySheet, isLoading: isLoadingSheet } = trpc.orders.getDeliverySheet.useQuery(
    { deliveryPersonId: selectedPerson?.id, date: selectedDate },
    { enabled: sheetDialogOpen && !!selectedPerson }
  );

  // Cantidad de repartidores con caja abierta hoy
  const openCashCount = useMemo(() => {
    if (!logisticsData?.deliveryPersonsSummary) return 0;
    return logisticsData.deliveryPersonsSummary.filter((r) => r.id > 0 && r.cashBoxOpen).length;
  }, [logisticsData?.deliveryPersonsSummary]);

  // Lista de choferes con caja abierta
  const openCashDrivers = useMemo(() => {
    if (!logisticsData?.deliveryPersonsSummary) return [];
    return logisticsData.deliveryPersonsSummary.filter((r) => r.id > 0 && r.cashBoxOpen);
  }, [logisticsData?.deliveryPersonsSummary]);

  // Manejador para abrir modal de cierre de un repartidor
  const handleOpenCloseModal = (rep: any) => {
    setSelectedClosurePerson(rep);
    setBlindRevealed(false);
    setClosureForm({
      reportedCash: blindCountMode ? 0 : Number(rep.cashAmount || 0),
      reportedQr: Number(rep.qrTransferAmount || 0),
      reportedTransfer: 0,
      expenses: 0,
      notes: "Rendición de entregas del día",
    });
    setCloseCashDialogOpen(true);
  };

  // Mutaciones de Caja por Administrador
  const adminCloseCashMutation = trpc.finance.adminCloseUserCash.useMutation({
    onSuccess: () => {
      toast.success("Caja cerrada y liquidada correctamente");
      refetchLogistics();
      refetchOpenings();
      setCloseCashDialogOpen(false);
      setSelectedClosurePerson(null);
    },
    onError: (err) => toast.error(err.message || "Error al cerrar caja"),
  });

  const adminCloseAllCashesMutation = trpc.finance.adminCloseAllOpenCashes.useMutation({
    onSuccess: (data) => {
      toast.success(`Se cerraron ${data.closedCount} cajas de repartidores exitosamente`);
      refetchLogistics();
      refetchOpenings();
      setCloseAllDialogOpen(false);
    },
    onError: (err) => toast.error(err.message || "Error al cerrar cajas masivamente"),
  });

  // Mutaciones
  const assignLoadMutation = trpc.orders.assignExtraLoad.useMutation({
    onSuccess: () => {
      toast.success("Carga extra asignada correctamente");
      setNewLoadData({ productId: "", quantity: 1, type: "sale", notes: "" });
      refetchExtraLoad();
      refetchLogistics();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateLoadStatusMutation = trpc.orders.updateExtraLoadStatus.useMutation({
    onSuccess: () => {
      toast.success("Estado actualizado");
      refetchExtraLoad();
      refetchLogistics();
    },
    onError: (err) => toast.error(err.message),
  });

  const openCashMutation = trpc.finance.openCashRegister.useMutation({
    onSuccess: () => {
      toast.success("Caja aperturada correctamente con Bs. 0.00");
      refetchLogistics();
    },
    onError: (err) => toast.error(err.message),
  });

  const createMutation = trpc.users.createDeliveryPerson.useMutation({
    onSuccess: () => {
      toast.success("Repartidor creado exitosamente");
      setFormData({ username: "", password: "", name: "", email: "", role: "user" });
      setIsOpen(false);
      refetchPersons();
      refetchLogistics();
    },
    onError: (error: any) => {
      toast.error(error.message || "Error al crear repartidor");
    },
  });

  const updateMutation = trpc.users.updateDeliveryPerson.useMutation({
    onSuccess: () => {
      toast.success("Repartidor actualizado exitosamente");
      setFormData({ username: "", password: "", name: "", email: "", role: "user" });
      setEditingId(null);
      setIsOpen(false);
      refetchPersons();
      refetchLogistics();
    },
    onError: (error: any) => {
      toast.error(error.message || "Error al actualizar repartidor");
    },
  });

  const deleteMutation = trpc.users.deleteDeliveryPerson.useMutation({
    onSuccess: () => {
      toast.success("Repartidor eliminado exitosamente");
      refetchPersons();
      refetchLogistics();
    },
    onError: (error: any) => {
      toast.error(error.message || "Error al eliminar repartidor");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("El nombre es requerido");
      return;
    }

    if (editingId) {
      updateMutation.mutate({
        id: editingId,
        name: formData.name,
        email: formData.email || undefined,
        password: formData.password || undefined,
      });
    } else {
      if (!formData.username.trim()) {
        toast.error("El usuario es requerido");
        return;
      }
      if (!formData.password.trim()) {
        toast.error("La contraseña es requerida");
        return;
      }

      createMutation.mutate({
        username: formData.username,
        password: formData.password,
        name: formData.name,
        email: formData.email || undefined,
      });
    }
  };

  const handleEdit = (person: any) => {
    setEditingId(person.id);
    setFormData({
      username: person.username || "",
      password: "",
      name: person.name || "",
      email: person.email || "",
      role: person.role || "user",
    });
    setIsOpen(true);
  };

  const handleDelete = (id: number) => {
    if (confirm("¿Estás seguro de que deseas eliminar este repartidor?")) {
      deleteMutation.mutate({ id });
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setEditingId(null);
    setFormData({ username: "", password: "", name: "", email: "", role: "user" });
  };

  // Filtrado de sabores
  const filteredFlavors = useMemo(() => {
    if (!logisticsData?.flavorsSummary) return [];
    if (!flavorSearch.trim()) return logisticsData.flavorsSummary;
    const term = flavorSearch.toLowerCase();
    return logisticsData.flavorsSummary.filter(
      (f) =>
        f.productName.toLowerCase().includes(term) ||
        f.productCode.toLowerCase().includes(term) ||
        (f.category && f.category.toLowerCase().includes(term))
    );
  }, [logisticsData?.flavorsSummary, flavorSearch]);

  // Exportar a Excel (CSV con UTF-8 BOM)
  const handleExportCsv = () => {
    if (!logisticsData) {
      toast.error("No hay datos disponibles para exportar");
      return;
    }

    const sep = ";";
    const q = (v: any) => `"${String(v ?? "").replaceAll('"', '""')}"`;
    const lines: string[] = [];

    // 1. TÍTULO Y METADATOS
    lines.push([q("VITALIA - CONTROL LOGÍSTICO Y DESPACHO DE RUTAS")].join(sep));
    lines.push([q("Fecha de Despacho:"), q(selectedDate)].join(sep));
    lines.push([q("Generado:"), q(new Date().toLocaleString())].join(sep));
    lines.push("");

    // 2. RESUMEN DE INDICADORES
    lines.push([q("RESUMEN GENERAL DEL DÍA")].join(sep));
    lines.push(
      [
        q("Total Pedidos"),
        q("Pedidos Asignados"),
        q("Pedidos Sin Asignar"),
        q("Total Botellas/Uds"),
        q("Total Recaudación Bs"),
        q("Efectivo Esperado Bs"),
        q("QR / Transferencia Bs"),
      ].join(sep)
    );
    lines.push(
      [
        q(logisticsData.kpis.totalOrders),
        q(logisticsData.kpis.assignedOrders),
        q(logisticsData.kpis.unassignedOrders),
        q(logisticsData.kpis.totalUnits),
        q(logisticsData.kpis.totalAmount.toFixed(2)),
        q(logisticsData.kpis.cashExpected.toFixed(2)),
        q((logisticsData.kpis.qrExpected + logisticsData.kpis.transferExpected).toFixed(2)),
      ].join(sep)
    );
    lines.push("");

    // 3. CONSOLIDADO DE SABORES / PRODUCTOS
    lines.push([q("CONSOLIDADO GENERAL DE SABORES / PRODUCTOS A DESPACHAR (PACKING LIST)")].join(sep));
    lines.push(
      [
        q("N°"),
        q("Código"),
        q("Sabor / Producto"),
        q("Categoría"),
        q("Cantidad Demandada Hoy"),
        q("Stock en Bodega"),
        q("Estado Stock"),
        q("Déficit Faltante"),
        q("Desglose por Repartidores"),
      ].join(sep)
    );

    logisticsData.flavorsSummary.forEach((flavor, idx) => {
      const breakdown = flavor.byDeliveryPerson
        .map((p) => `${p.deliveryPersonName}: ${p.quantity} uds`)
        .join(" | ");

      lines.push(
        [
          q(idx + 1),
          q(flavor.productCode),
          q(flavor.productName),
          q(flavor.category || "General"),
          q(flavor.totalQuantity),
          q(flavor.currentStock),
          q(flavor.stockStatus === "ok" ? "SUFICIENTE" : "DÉFICIT EN BODEGA"),
          q(flavor.deficitQuantity > 0 ? flavor.deficitQuantity : 0),
          q(breakdown),
        ].join(sep)
      );
    });
    lines.push("");

    // 4. RESUMEN POR REPARTIDOR
    lines.push([q("DESGLOSE POR REPARTIDOR")].join(sep));
    lines.push(
      [
        q("Repartidor"),
        q("Usuario"),
        q("Estado Caja"),
        q("Pedidos"),
        q("Botellas / Uds"),
        q("Zonas Cubiertas"),
        q("Total a Cobrar Bs"),
        q("Efectivo Bs"),
        q("QR / Transf. Bs"),
        q("Sabores Asignados"),
      ].join(sep)
    );

    logisticsData.deliveryPersonsSummary.forEach((rep) => {
      const flavorsText = rep.flavors.map((f) => `${f.quantity}x ${f.productName}`).join(" | ");
      lines.push(
        [
          q(rep.name),
          q(rep.username),
          q(rep.cashBoxOpen ? "Abierta" : "Cerrada"),
          q(rep.ordersCount),
          q(rep.totalUnits),
          q(rep.zones.join(", ") || "—"),
          q(rep.totalAmount.toFixed(2)),
          q(rep.cashAmount.toFixed(2)),
          q(rep.qrTransferAmount.toFixed(2)),
          q(flavorsText),
        ].join(sep)
      );
    });
    lines.push("");

    // 5. MANIFIESTO DETALLADO DE PEDIDOS
    lines.push([q("DETALLE COMPLETO DE PEDIDOS DEL DÍA")].join(sep));
    lines.push(
      [
        q("Pedido"),
        q("Repartidor"),
        q("Cliente"),
        q("Teléfono"),
        q("Zona / Dirección"),
        q("Hora"),
        q("Productos / Sabores"),
        q("Cant. Uds"),
        q("Forma de Pago"),
        q("Monto Bs"),
        q("Estado"),
      ].join(sep)
    );

    logisticsData.deliveryPersonsSummary.forEach((rep) => {
      rep.orders.forEach((ord) => {
        lines.push(
          [
            q(ord.orderNumber),
            q(rep.name),
            q(ord.customerName),
            q(ord.customerPhone),
            q(ord.zone),
            q(ord.deliveryTime),
            q(ord.itemsSummary),
            q(ord.units),
            q(ord.paymentMethod.toUpperCase()),
            q(((ord.totalPrice || 0) / 100).toFixed(2)),
            q(ord.status),
          ].join(sep)
        );
      });
    });

    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vitalia_despacho_repartidores_${selectedDate}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    toast.success("Archivo Excel (CSV) exportado correctamente", {
      description: `vitalia_despacho_repartidores_${selectedDate}.csv`,
    });
  };

  // Imprimir Hoja de Despacho Logística (Packing List General)
  const handlePrintDispatch = () => {
    if (!logisticsData) {
      toast.error("No hay datos de logística para imprimir");
      return;
    }

    const escapeHtml = (val: any) =>
      String(val ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");

    // Filas de Sabores
    const flavorsRows = logisticsData.flavorsSummary
      .map((f, i) => {
        const breakdown = f.byDeliveryPerson
          .map((p) => `<strong>${escapeHtml(p.deliveryPersonName)}:</strong> ${p.quantity}`)
          .join(" &nbsp;|&nbsp; ");

        return `
          <tr>
            <td style="text-align:center;">${i + 1}</td>
            <td style="font-family:monospace; font-weight:bold;">${escapeHtml(f.productCode)}</td>
            <td style="font-weight:bold;">${escapeHtml(f.productName)}</td>
            <td style="text-align:right; font-size:13px; font-weight:bold; color:#047857;">${f.totalQuantity} uds</td>
            <td style="text-align:right;">${f.currentStock} uds</td>
            <td style="font-size:10px;">${breakdown}</td>
            <td style="text-align:center; font-size:14px;">[ &nbsp; ]</td>
          </tr>
        `;
      })
      .join("");

    // Filas de Repartidores
    const repsRows = logisticsData.deliveryPersonsSummary
      .map((r) => {
        const flavorsText = r.flavors
          .map((f) => `${f.quantity}x ${escapeHtml(f.productName)}`)
          .join(", ");

        return `
          <tr>
            <td style="font-weight:bold;">${escapeHtml(r.name)}</td>
            <td>${escapeHtml(r.zones.join(", ") || "Sin zona")}</td>
            <td style="text-align:center; font-weight:bold;">${r.ordersCount}</td>
            <td style="text-align:right; font-weight:bold; color:#047857;">${r.totalUnits} uds</td>
            <td style="font-size:10px;">${flavorsText || "—"}</td>
            <td style="text-align:right; font-family:monospace;">Bs. ${r.cashAmount.toFixed(2)}</td>
            <td style="text-align:right; font-family:monospace;">Bs. ${r.qrTransferAmount.toFixed(2)}</td>
            <td style="text-align:right; font-family:monospace; font-weight:bold;">Bs. ${r.totalAmount.toFixed(2)}</td>
            <td style="width:100px; border-bottom:1px dotted #999;">&nbsp;</td>
          </tr>
        `;
      })
      .join("");

    // Filas de Pedidos Detallados
    let orderIndex = 0;
    const ordersRows = logisticsData.deliveryPersonsSummary
      .flatMap((r) =>
        r.orders.map((o) => {
          orderIndex++;
          return `
            <tr>
              <td style="text-align:center;">${orderIndex}</td>
              <td style="font-family:monospace; font-weight:bold;">${escapeHtml(o.orderNumber)}</td>
              <td><strong>${escapeHtml(r.name)}</strong></td>
              <td>${escapeHtml(o.customerName)}</td>
              <td style="font-family:monospace;">${escapeHtml(o.customerPhone)}</td>
              <td>${escapeHtml(o.zone)}</td>
              <td style="font-family:monospace;">${escapeHtml(o.deliveryTime)}</td>
              <td style="font-size:10px;">${escapeHtml(o.itemsSummary)}</td>
              <td style="text-align:center; text-transform:uppercase; font-size:10px;">${escapeHtml(o.paymentMethod)}</td>
              <td style="text-align:right; font-family:monospace; font-weight:bold;">Bs. ${((o.totalPrice || 0) / 100).toFixed(2)}</td>
              <td style="width:90px; border-bottom:1px dotted #999;">&nbsp;</td>
            </tr>
          `;
        })
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Hoja General de Despacho - ${selectedDate}</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
              margin: 14px;
              color: #0f172a;
              font-size: 11px;
            }
            .header {
              border-bottom: 2px solid #0f172a;
              padding-bottom: 8px;
              margin-bottom: 12px;
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
            }
            .title {
              font-size: 18px;
              font-weight: 800;
              letter-spacing: -0.5px;
              margin: 0;
              color: #047857;
            }
            .meta {
              font-size: 11px;
              color: #64748b;
            }
            .kpis {
              display: grid;
              grid-template-columns: repeat(4, 1fr);
              gap: 8px;
              margin-bottom: 14px;
            }
            .kpi-box {
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 8px 10px;
              background: #f8fafc;
            }
            .kpi-title {
              font-size: 9px;
              font-weight: bold;
              text-transform: uppercase;
              color: #64748b;
              margin-bottom: 2px;
            }
            .kpi-val {
              font-size: 16px;
              font-weight: 800;
              color: #0f172a;
              font-family: monospace;
            }
            .section-title {
              font-size: 12px;
              font-weight: bold;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              margin: 14px 0 6px 0;
              padding-bottom: 3px;
              border-bottom: 1px solid #cbd5e1;
              color: #1e293b;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              font-size: 10px;
              margin-bottom: 14px;
            }
            th, td {
              border: 1px solid #cbd5e1;
              padding: 5px 6px;
              vertical-align: top;
            }
            th {
              background: #f1f5f9;
              font-weight: 700;
              text-align: left;
              text-transform: uppercase;
              font-size: 9px;
            }
            @page {
              size: landscape;
              margin: 10mm;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">🌿 VITALIA - CONTROL GENERAL DE DESPACHO Y RUTAS</h1>
              <div class="meta">
                Fecha de Operación: <strong>${escapeHtml(selectedDate)}</strong> &nbsp;|&nbsp;
                Emisión: <strong>${new Date().toLocaleTimeString()}</strong>
              </div>
            </div>
            <div style="text-align:right;">
              <span style="font-size:10px; background:#e2e8f0; padding:3px 8px; border-radius:4px; font-weight:bold;">
                LOGÍSTICA DIARIA
              </span>
            </div>
          </div>

          <div class="kpis">
            <div class="kpi-box">
              <div class="kpi-title">Pedidos Totales</div>
              <div class="kpi-val">${logisticsData.kpis.totalOrders} <span style="font-size:10px; font-weight:normal; color:#64748b;">(${logisticsData.kpis.assignedOrders} asig. / ${logisticsData.kpis.unassignedOrders} s/asig)</span></div>
            </div>
            <div class="kpi-box">
              <div class="kpi-title">Total Sabores / Botellas</div>
              <div class="kpi-val" style="color:#047857;">${logisticsData.kpis.totalUnits} uds</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-title">Efectivo en Calle a Rendir</div>
              <div class="kpi-val">Bs. ${logisticsData.kpis.cashExpected.toFixed(2)}</div>
            </div>
            <div class="kpi-box">
              <div class="kpi-title">Total Recaudación del Día</div>
              <div class="kpi-val">Bs. ${logisticsData.kpis.totalAmount.toFixed(2)}</div>
            </div>
          </div>

          <div class="section-title">1. CONSOLIDADO DE SABORES / PRODUCTOS PARA ALMACÉN (PACKING LIST)</div>
          <table>
            <thead>
              <tr>
                <th style="width:25px; text-align:center;">N°</th>
                <th style="width:110px;">Código</th>
                <th>Sabor / Producto</th>
                <th style="width:85px; text-align:right;">Demanda Hoy</th>
                <th style="width:80px; text-align:right;">Stock Bodega</th>
                <th>Desglose por Repartidor</th>
                <th style="width:60px; text-align:center;">Almacén</th>
              </tr>
            </thead>
            <tbody>
              ${flavorsRows || '<tr><td colspan="7" style="text-align:center; padding:12px;">No hay productos programados para esta fecha.</td></tr>'}
            </tbody>
          </table>

          <div class="section-title">2. ASIGNACIÓN Y CARGA POR REPARTIDOR</div>
          <table>
            <thead>
              <tr>
                <th>Repartidor</th>
                <th>Zonas</th>
                <th style="text-align:center; width:45px;">Ped.</th>
                <th style="text-align:right; width:65px;">Total Uds</th>
                <th>Sabores que Carga</th>
                <th style="text-align:right; width:75px;">Efectivo</th>
                <th style="text-align:right; width:75px;">QR/Transf</th>
                <th style="text-align:right; width:75px;">Total Bs</th>
                <th style="text-align:center; width:90px;">Firma Salida</th>
              </tr>
            </thead>
            <tbody>
              ${repsRows}
            </tbody>
          </table>

          <div class="section-title">3. MANIFIESTO DETALLADO DE ENTREGAS POR RUTA</div>
          <table>
            <thead>
              <tr>
                <th style="width:20px; text-align:center;">N°</th>
                <th style="width:75px;">Pedido</th>
                <th>Repartidor</th>
                <th>Cliente</th>
                <th style="width:75px;">Teléfono</th>
                <th>Zona</th>
                <th style="width:45px;">Hora</th>
                <th>Productos</th>
                <th style="width:45px; text-align:center;">Pago</th>
                <th style="width:65px; text-align:right;">Monto Bs</th>
                <th style="width:85px; text-align:center;">Firma Cliente</th>
              </tr>
            </thead>
            <tbody>
              ${ordersRows || '<tr><td colspan="11" style="text-align:center; padding:12px;">No hay pedidos registrados para esta fecha.</td></tr>'}
            </tbody>
          </table>

          <script>
            window.onload = () => { window.print(); };
          </script>
        </body>
      </html>
    `;

    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Por favor habilita las ventanas emergentes (popups) para imprimir");
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const kpis = logisticsData?.kpis || {
    totalOrders: 0,
    assignedOrders: 0,
    unassignedOrders: 0,
    deliveredOrders: 0,
    inRouteOrders: 0,
    totalUnits: 0,
    totalAmount: 0,
    cashExpected: 0,
    qrExpected: 0,
    transferExpected: 0,
    settledTotalAmount: 0,
    settledCashAmount: 0,
  };

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-slate-900 p-4 sm:p-6 lg:p-8 pb-28 lg:pb-16 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Cabecera Principal con Controles de Despacho */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Truck className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Gestión de <span className="text-emerald-600">Repartidores & Despacho</span>
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Centro logístico diario: pedidos totales, consolidado de sabores y carga por repartidor.
            </p>
          </div>

          {/* Barra de Filtro de Fecha y Acciones de Salida */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Controles de Fecha */}
            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
              <button
                type="button"
                onClick={() => setSelectedDate(today)}
                className={`h-7.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                  selectedDate === today
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  setSelectedDate(tomorrow.toISOString().split("T")[0]);
                }}
                className={`h-7.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
                  selectedDate === new Date(Date.now() + 86400000).toISOString().split("T")[0]
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Mañana
              </button>
              <div className="flex items-center gap-1 pl-1 border-l border-slate-200">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-7 w-32 border-none bg-transparent p-0 text-xs font-semibold focus-visible:ring-0"
                />
              </div>
            </div>

            {/* Botón Refrescar */}
            <Button
              variant="outline"
              size="icon"
              onClick={() => {
                refetchLogistics();
                refetchPersons();
                toast.success("Datos logísticos actualizados");
              }}
              className="h-9 w-9 rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
              title="Actualizar datos"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingLogistics ? "animate-spin" : ""}`} />
            </Button>

            {/* Botón Imprimir Hoja de Despacho */}
            <Button
              type="button"
              variant="outline"
              onClick={handlePrintDispatch}
              className="h-9 px-3 rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold gap-1.5 shadow-2xs"
            >
              <Printer className="h-4 w-4 text-emerald-600" />
              <span>Imprimir Despacho</span>
            </Button>

            {/* Botón Exportar Excel */}
            <Button
              type="button"
              variant="outline"
              onClick={handleExportCsv}
              className="h-9 px-3 rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold gap-1.5 shadow-2xs"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              <span>Exportar Excel</span>
            </Button>

            {/* Botón Cerrar Cajas del Día (si hay cajas abiertas) */}
            {openCashCount > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setCloseAllDialogOpen(true)}
                className="h-9 px-3 rounded-xl border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold gap-1.5 shadow-2xs transition-all animate-pulse"
                title="Cerrar y liquidar todas las cajas abiertas de la jornada"
              >
                <Lock className="h-4 w-4 text-amber-700" />
                <span>Cerrar Cajas ({openCashCount})</span>
              </Button>
            )}

            {/* Botón Nuevo Repartidor */}
            <Dialog open={isOpen} onOpenChange={setIsOpen}>
              <DialogTrigger asChild>
                <Button className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold gap-1.5 shadow-xs">
                  <Plus className="h-4 w-4" />
                  <span>Nuevo Repartidor</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5">
                <DialogHeader>
                  <DialogTitle className="text-base font-bold text-slate-900">
                    {editingId ? "Editar Repartidor" : "Crear Nuevo Repartidor"}
                  </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
                  {!editingId && (
                    <div className="space-y-1">
                      <Label htmlFor="username" className="text-xs font-semibold text-slate-600">
                        Usuario *
                      </Label>
                      <Input
                        id="username"
                        type="text"
                        placeholder="Nombre de usuario"
                        value={formData.username}
                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                        disabled={editingId !== null}
                        className="h-9 text-xs rounded-xl"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <Label htmlFor="name" className="text-xs font-semibold text-slate-600">
                      Nombre Completo *
                    </Label>
                    <Input
                      id="name"
                      type="text"
                      placeholder="Ej: Cristian Huanca"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="email" className="text-xs font-semibold text-slate-600">
                      Correo Electrónico (Opcional)
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="repartidor@vitalia.bo"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="h-9 text-xs rounded-xl"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="password" className="text-xs font-semibold text-slate-600">
                      {editingId ? "Nueva Contraseña (dejar en blanco para no cambiar)" : "Contraseña *"}
                    </Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Contraseña"
                        value={formData.password}
                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                        className="h-9 text-xs rounded-xl pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="role" className="text-xs font-semibold text-slate-600">
                      Rol de Usuario
                    </Label>
                    <Select
                      value={formData.role}
                      onValueChange={(value) => setFormData({ ...formData, role: value })}
                    >
                      <SelectTrigger className="h-9 text-xs rounded-xl">
                        <SelectValue placeholder="Selecciona un rol" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">Repartidor de Ruta</SelectItem>
                        <SelectItem value="admin">Administrador</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleClose}
                      className="flex-1 h-9 rounded-xl text-xs"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={createMutation.isPending || updateMutation.isPending}
                      className="flex-1 h-9 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      {editingId ? "Actualizar" : "Crear Repartidor"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Panel de Alertas Logísticas Predictivas */}
        {logisticsData?.alerts && (
          <div className="space-y-2">
            {/* Alerta 1: Pedidos Sin Asignar */}
            {logisticsData.alerts.unassignedOrdersCount > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="text-xs">
                    <strong className="font-bold text-amber-950">
                      Atención: Hay {logisticsData.alerts.unassignedOrdersCount}{" "}
                      {logisticsData.alerts.unassignedOrdersCount === 1 ? "pedido" : "pedidos"} para hoy sin repartidor asignado.
                    </strong>
                    <p className="text-amber-800 text-[11px] mt-0.5">
                      Asigna estos pedidos a un chofer para que pueda cargarlos y coordinar la entrega a tiempo.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Alerta 2: Déficit de Stock en Sabores */}
            {logisticsData.alerts.productsWithDeficit.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200/80 text-rose-900 flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center flex-shrink-0">
                    <Package className="h-4 w-4" />
                  </div>
                  <div className="text-xs">
                    <strong className="font-bold text-rose-950">
                      Alerta de Producción / Almacén: Stock insuficiente para cubrir la demanda de hoy en:
                    </strong>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {logisticsData.alerts.productsWithDeficit.map((def) => (
                        <span
                          key={def.productId}
                          className="px-2 py-0.5 rounded-md bg-white border border-rose-200 text-rose-700 text-[11px] font-semibold font-mono"
                        >
                          {def.productName}: Faltan {def.deficitQuantity} uds (Stock: {def.currentStock} / Pedidos: {def.totalQuantity})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tarjetas de Métricas Globales de Despacho (KPIs) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* KPI 1: Pedidos Totales de Hoy */}
          <Card className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Pedidos de Hoy
              </span>
              <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Package className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <span className="text-2xl font-bold font-mono tracking-tight text-slate-900">
                {kpis.totalOrders}
              </span>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                <span className="text-emerald-700 font-semibold">{kpis.deliveredOrders || 0} entregados</span>
                <span>•</span>
                <span className={kpis.inRouteOrders > 0 ? "text-blue-600 font-semibold" : "text-slate-400"}>
                  {kpis.inRouteOrders || 0} en ruta
                </span>
                {kpis.unassignedOrders > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-amber-600 font-bold">{kpis.unassignedOrders} sin asignar</span>
                  </>
                )}
              </div>
            </div>
          </Card>

          {/* KPI 2: Total Sabores / Botellas a Despachar */}
          <Card className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Total Sabores / Uds
              </span>
              <div className="h-7 w-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Layers className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <span className="text-2xl font-bold font-mono tracking-tight text-emerald-700">
                {kpis.totalUnits} <span className="text-xs font-semibold text-emerald-600 font-sans">uds.</span>
              </span>
              <p className="text-[11px] text-slate-400 mt-1">
                {logisticsData?.flavorsSummary.length || 0} sabores/variedades a cargar
              </p>
            </div>
          </Card>

          {/* KPI 3: Efectivo a Rendir en Caja */}
          <Card className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Efectivo en Calle
              </span>
              <div className="h-7 w-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Banknote className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <span className="text-2xl font-bold font-mono tracking-tight text-slate-900">
                Bs. {kpis.cashExpected.toFixed(2)}
              </span>
              <p className="text-[11px] text-slate-400 mt-1">
                {kpis.settledCashAmount > 0 ? (
                  <span className="text-emerald-700 font-semibold">
                    Rendido en caja: Bs. {kpis.settledCashAmount.toFixed(2)} ✓
                  </span>
                ) : (
                  "Monto físico pendiente a rendir"
                )}
              </p>
            </div>
          </Card>

          {/* KPI 4: Total Recaudación Estimada */}
          <Card className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Total a Recaudar
              </span>
              <div className="h-7 w-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                <DollarSign className="h-3.5 w-3.5" />
              </div>
            </div>
            <div>
              <span className="text-2xl font-bold font-mono tracking-tight text-slate-900">
                Bs. {kpis.totalAmount.toFixed(2)}
              </span>
              <p className="text-[11px] text-slate-400 mt-1">
                {kpis.settledTotalAmount > 0 ? (
                  <span className="text-emerald-700 font-semibold">
                    Liquidado hoy: Bs. {kpis.settledTotalAmount.toFixed(2)} ✓
                  </span>
                ) : (
                  `QR/Transf: Bs. ${(kpis.qrExpected + kpis.transferExpected).toFixed(2)}`
                )}
              </p>
            </div>
          </Card>
        </div>

        {/* Pestañas Principales */}
        <Tabs defaultValue="logistics" className="space-y-6">
          <TabsList className="bg-slate-200/70 p-0.5 rounded-xl h-10 w-full sm:w-auto grid grid-cols-2 sm:flex">
            <TabsTrigger
              value="logistics"
              className="rounded-lg h-9 px-5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-2xs gap-2"
            >
              <Truck className="h-4 w-4 text-emerald-600" />
              <span>Centro de Despacho & Rutas ({kpis.totalOrders})</span>
            </TabsTrigger>
            <TabsTrigger
              value="team"
              className="rounded-lg h-9 px-5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-2xs gap-2"
            >
              <User className="h-4 w-4 text-blue-600" />
              <span>Equipo de Repartidores ({deliveryPersons?.length || 0})</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: CENTRO DE DESPACHO Y LOGÍSTICA (REQUERIMIENTO PRINCIPAL) */}
          <TabsContent value="logistics" className="space-y-6 focus-visible:outline-none">
            {/* SECCIÓN A: CONSOLIDADO GENERAL DE SABORES / PRODUCTOS */}
            <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-7 w-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs">
                    🧴
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <span>Total Sabores / Productos a Despachar Hoy</span>
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full font-mono">
                        {kpis.totalUnits} uds. en total
                      </span>
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Packing List para Almacén / Bodega: revisa cantidades y stock antes de cargar los vehículos.
                    </p>
                  </div>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                  <Input
                    placeholder="Filtrar por sabor o código..."
                    value={flavorSearch}
                    onChange={(e) => setFlavorSearch(e.target.value)}
                    className="h-8.5 text-xs pl-8 rounded-xl border-slate-200/80 bg-slate-50/50"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-slate-50/70 border-b border-slate-200/80">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-12 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        N°
                      </TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Sabor / Producto
                      </TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Categoría
                      </TableHead>
                      <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Demanda Hoy
                      </TableHead>
                      <TableHead className="text-right text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Stock Bodega
                      </TableHead>
                      <TableHead className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Disponibilidad
                      </TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Carga por Repartidor
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredFlavors.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="h-32 text-center text-slate-400 text-xs">
                          {logisticsData?.flavorsSummary.length === 0
                            ? `No hay productos programados para despacho en la fecha ${selectedDate}.`
                            : "No se encontraron sabores con ese filtro de búsqueda."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredFlavors.map((flavor, idx) => (
                        <TableRow key={flavor.productId} className="hover:bg-slate-50/50 text-xs">
                          <TableCell className="text-center font-mono text-slate-400">{idx + 1}</TableCell>
                          <TableCell>
                            <div>
                              <strong className="font-bold text-slate-900 block">{flavor.productName}</strong>
                              <span className="font-mono text-[10px] text-slate-400">{flavor.productCode}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-slate-500 capitalize">{flavor.category || "General"}</TableCell>
                          <TableCell className="text-right">
                            <span className="font-mono font-bold text-sm text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200/50">
                              {flavor.totalQuantity} uds.
                            </span>
                          </TableCell>
                          <TableCell className="text-right font-mono font-medium text-slate-700">
                            {flavor.currentStock} uds.
                          </TableCell>
                          <TableCell className="text-center">
                            {flavor.stockStatus === "ok" ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Stock OK</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200/60 px-2 py-0.5 rounded-full">
                                <AlertTriangle className="h-3 w-3" />
                                <span>Déficit: -{flavor.deficitQuantity}</span>
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1.5">
                              {flavor.byDeliveryPerson.map((dp) => (
                                <span
                                  key={dp.deliveryPersonId}
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                    dp.deliveryPersonId === 0
                                      ? "bg-amber-50 text-amber-800 border-amber-200"
                                      : "bg-slate-100 text-slate-700 border-slate-200"
                                  }`}
                                >
                                  <span>{dp.deliveryPersonName}:</span>
                                  <strong className="font-mono font-bold">{dp.quantity}</strong>
                                </span>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>

            {/* SECCIÓN B: DESGLOSE Y ASIGNACIÓN POR REPARTIDOR */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Truck className="h-4 w-4 text-emerald-600" />
                    <span>Rutas y Carga por Repartidor</span>
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Desglose detallado de pedidos, zonas, dinero a cobrar y botellas que lleva cada chofer.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {logisticsData?.deliveryPersonsSummary.map((rep) => {
                  const isExpanded = !!expandedRepartidores[rep.id];
                  const isUnassigned = rep.id === 0;

                  return (
                    <Card
                      key={rep.id}
                      className={`rounded-2xl border transition-all shadow-2xs overflow-hidden ${
                        isUnassigned
                          ? "border-amber-300 bg-amber-50/20"
                          : "border-slate-200/80 bg-white hover:border-slate-300"
                      }`}
                    >
                      {/* Cabecera del Repartidor */}
                      <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className={`h-10 w-10 rounded-xl flex items-center justify-center font-bold ${
                                isUnassigned
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {isUnassigned ? <AlertTriangle className="h-5 w-5" /> : <User className="h-5 w-5" />}
                            </div>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                                <span>{rep.name}</span>
                                {isUnassigned && (
                                  <Badge variant="outline" className="text-[10px] bg-amber-100 text-amber-800 border-amber-300">
                                    ¡Requiere Asignación!
                                  </Badge>
                                )}
                                {!isUnassigned && (rep as any).cashSettled && (rep as any).settledAmount > 0 && (
                                  <Badge variant="outline" className="text-[10px] bg-emerald-50 text-emerald-700 border-emerald-200">
                                    Caja Rendida ✓
                                  </Badge>
                                )}
                              </h3>
                              <p className="text-[11px] text-slate-400">
                                {isUnassigned ? "Pedidos pendientes de asignar chofer" : `@${rep.username}`}
                              </p>
                            </div>
                          </div>

                          <div className="text-right">
                            <span className="font-mono text-base font-bold text-slate-900 block">
                              Bs. {rep.totalAmount.toFixed(2)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {(rep as any).settledAmount > 0
                                ? `Rendido: Bs. ${(rep as any).settledAmount.toFixed(2)}`
                                : "Total a cobrar"}
                            </span>
                          </div>
                        </div>

                        {/* Métricas del Repartidor */}
                        <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                          <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                              Pedidos
                            </span>
                            <span className="font-mono text-sm font-bold text-slate-900">
                              {rep.ordersCount}
                            </span>
                          </div>
                          <div className="p-2 rounded-xl bg-emerald-50/70 border border-emerald-100">
                            <span className="text-[10px] font-semibold text-emerald-700 uppercase block">
                              Botellas / Uds
                            </span>
                            <span className="font-mono text-sm font-bold text-emerald-700">
                              {rep.totalUnits} uds.
                            </span>
                          </div>
                          <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                              Efectivo a Rendir
                            </span>
                            <span className="font-mono text-sm font-bold text-slate-900">
                              Bs. {rep.cashAmount.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {/* Zonas que visita */}
                        {rep.zones.length > 0 && (
                          <div className="flex items-center gap-1.5 text-xs text-slate-600 pt-0.5">
                            <MapPin className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                            <div className="flex flex-wrap gap-1">
                              {rep.zones.map((z) => (
                                <span
                                  key={z}
                                  className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-medium text-slate-700"
                                >
                                  {z}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Resumen de Sabores que lleva */}
                        {rep.flavors.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                              Sabores a Cargar en Vehículo:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {rep.flavors.map((fl) => (
                                <span
                                  key={fl.productId}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/60 text-emerald-800 text-[11px] font-medium font-mono"
                                >
                                  <span>{fl.productName}:</span>
                                  <strong className="font-bold">{fl.quantity}</strong>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Lista de Pedidos Colapsable */}
                      {rep.orders.length > 0 && (
                        <div>
                          <button
                            type="button"
                            onClick={() => toggleRepartidorExpand(rep.id)}
                            className="w-full px-4 py-2 bg-slate-50/70 hover:bg-slate-100 text-xs font-semibold text-slate-600 flex items-center justify-between transition-colors border-b border-slate-100"
                          >
                            <span>
                              {isExpanded ? "Ocultar lista de pedidos" : `Ver ${rep.ordersCount} pedidos asignados`}
                            </span>
                            {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>

                          {isExpanded && (
                            <div className="p-3 divide-y divide-slate-100 max-h-60 overflow-y-auto">
                              {rep.orders.map((ord: any) => (
                                <div key={ord.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between text-xs gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <strong className="font-mono text-slate-900 font-bold">{ord.orderNumber}</strong>
                                      <span className="text-slate-600 font-medium truncate max-w-[120px]">{ord.customerName}</span>
                                    </div>
                                    <p className="text-[10px] text-slate-400 truncate">
                                      {ord.zone} • {ord.deliveryTime} • {ord.itemsSummary}
                                    </p>
                                  </div>
                                  <div className="text-right flex-shrink-0">
                                    <span className="font-mono font-bold text-slate-900 block">
                                      Bs. {((ord.totalPrice || 0) / 100).toFixed(2)}
                                    </span>
                                    <span className="text-[10px] text-slate-400 uppercase">{ord.paymentMethod}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Botones de Acción */}
                      {!isUnassigned && (
                        <div className="p-3 bg-slate-50/40 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <BoxStatusIndicatorSmall personId={rep.id} openings={activeOpenings} />
                            {!rep.cashBoxOpen ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  openCashMutation.mutate({
                                    openingAmount: 0,
                                    paymentMethod: "cash",
                                    openingDate: selectedDate,
                                    responsibleUserId: rep.id,
                                    notes: "Apertura rápida desde despacho",
                                  });
                                }}
                                disabled={openCashMutation.isPending}
                                className="h-7 px-2 text-[10px] font-bold text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                              >
                                <Unlock className="h-3 w-3 mr-1" />
                                Abrir Caja
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleOpenCloseModal(rep)}
                                disabled={adminCloseCashMutation.isPending}
                                className="h-7 px-2 text-[10px] font-bold text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100"
                              >
                                <Lock className="h-3 w-3 mr-1" />
                                Cerrar Caja
                              </Button>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const foundPerson = deliveryPersons?.find((p) => p.id === rep.id);
                                setSelectedPerson(foundPerson || { id: rep.id, name: rep.name });
                                setSheetDialogOpen(true);
                              }}
                              className="h-7.5 px-2.5 rounded-lg text-xs font-semibold gap-1 text-slate-700 border-slate-200"
                            >
                              <Package className="h-3.5 w-3.5" />
                              <span>Hoja de Carga</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const foundPerson = deliveryPersons?.find((p) => p.id === rep.id);
                                setSelectedPerson(foundPerson || { id: rep.id, name: rep.name });
                                setLoadDialogOpen(true);
                              }}
                              className="h-7.5 px-2.5 rounded-lg text-xs font-semibold gap-1 text-slate-700 border-slate-200"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>+ Extra</span>
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          </TabsContent>

          {/* TAB 2: EQUIPO DE REPARTIDORES (ADMINISTRACIÓN DE PERSONAL) */}
          <TabsContent value="team" className="space-y-4 focus-visible:outline-none">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {!deliveryPersons || deliveryPersons.length === 0 ? (
                <Card className="col-span-full border-dashed border-2 bg-slate-50/50 p-8 text-center text-slate-400">
                  <User className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                  <p className="font-semibold text-xs">No hay repartidores registrados</p>
                </Card>
              ) : (
                deliveryPersons.map((person) => (
                  <Card
                    key={person.id}
                    className="group rounded-2xl border border-slate-200/80 bg-white hover:border-slate-300 shadow-2xs transition-all overflow-hidden"
                  >
                    <div className={`h-1.5 w-full ${person.role === "admin" ? "bg-indigo-500" : "bg-emerald-500"}`} />
                    <CardHeader className="p-4 pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className={`h-11 w-11 rounded-xl flex items-center justify-center font-bold ${
                              person.role === "admin"
                                ? "bg-indigo-50 text-indigo-600"
                                : "bg-emerald-50 text-emerald-600"
                            }`}
                          >
                            <User className="h-5 w-5" />
                          </div>
                          <div>
                            <CardTitle className="text-sm font-bold text-slate-900">{person.name}</CardTitle>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Badge variant="secondary" className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0">
                                {person.role === "admin" ? "Administrador" : "Repartidor"}
                              </Badge>
                              <span className="text-[11px] text-slate-400 font-mono">@{person.username}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-slate-400 hover:text-slate-700"
                            onClick={() => handleEdit(person)}
                            title="Editar"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-slate-400 hover:text-rose-600"
                            onClick={() => handleDelete(person.id)}
                            title="Eliminar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="p-4 pt-0 space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col justify-between">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Caja</span>
                          <div className="flex items-center justify-between gap-1 mt-1">
                            <BoxStatusIndicatorSmall personId={person.id} openings={activeOpenings} />
                            {activeOpenings.some((o: any) => o.responsibleUserId === person.id && o.status === "open") ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  const summaryRep = logisticsData?.deliveryPersonsSummary.find((s) => s.id === person.id);
                                  handleOpenCloseModal(summaryRep || { id: person.id, name: person.name, cashAmount: 0, qrTransferAmount: 0, ordersCount: 0, totalUnits: 0 });
                                }}
                                className="h-6 px-1.5 text-[9px] font-bold text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100"
                              >
                                <Lock className="h-2.5 w-2.5 mr-0.5" />
                                Cerrar
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  openCashMutation.mutate({
                                    openingAmount: 0,
                                    paymentMethod: "cash",
                                    openingDate: selectedDate,
                                    responsibleUserId: person.id,
                                    notes: "Apertura rápida desde despacho",
                                  });
                                }}
                                className="h-6 px-1.5 text-[9px] font-bold text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                              >
                                <Unlock className="h-2.5 w-2.5 mr-0.5" />
                                Abrir
                              </Button>
                            )}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Último Acceso</span>
                          <span className="font-semibold text-slate-700 text-[11px]">
                            {person.lastSignedIn ? new Date(person.lastSignedIn).toLocaleDateString() : "Nunca"}
                          </span>
                        </div>
                      </div>

                      <div className="pt-1 flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 h-8 rounded-xl text-xs font-semibold gap-1.5"
                          onClick={() => {
                            setSelectedPerson(person);
                            setSheetDialogOpen(true);
                          }}
                        >
                          <Package className="h-3.5 w-3.5" />
                          <span>Carga</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 h-8 rounded-xl text-xs font-semibold gap-1.5"
                          onClick={() => {
                            setSelectedPerson(person);
                            setLoadDialogOpen(true);
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Extra</span>
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Diálogo de Carga Extra */}
        <Dialog open={loadDialogOpen} onOpenChange={setLoadDialogOpen}>
          <DialogContent className="max-w-xl rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Package className="h-5 w-5 text-emerald-600" />
                <span>Asignar Carga Extra: {selectedPerson?.name}</span>
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-3">
                <p className="text-xs font-bold text-slate-800">Nuevo Item Extra para Ruta</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-slate-600">Producto / Sabor</Label>
                    <Select
                      value={newLoadData.productId}
                      onValueChange={(val) => setNewLoadData({ ...newLoadData, productId: val })}
                    >
                      <SelectTrigger className="h-9 text-xs rounded-xl bg-white">
                        <SelectValue placeholder="Seleccionar producto" />
                      </SelectTrigger>
                      <SelectContent>
                        {products?.map((p) => (
                          <SelectItem key={p.id} value={p.id.toString()}>
                            {p.name} (Stock: {p.stock})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label className="text-xs text-slate-600">Cantidad</Label>
                    <Input
                      type="number"
                      min="1"
                      value={newLoadData.quantity}
                      onChange={(e) =>
                        setNewLoadData({ ...newLoadData, quantity: parseInt(e.target.value) || 1 })
                      }
                      className="h-9 text-xs rounded-xl bg-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!newLoadData.productId) {
                        toast.error("Selecciona un producto");
                        return;
                      }
                      assignLoadMutation.mutate({
                        deliveryPersonId: selectedPerson.id,
                        productId: parseInt(newLoadData.productId),
                        quantity: newLoadData.quantity,
                        type: newLoadData.type,
                        date: selectedDate,
                        notes: newLoadData.notes,
                      });
                    }}
                    disabled={assignLoadMutation.isPending}
                    className="h-8.5 px-4 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Asignar Carga</span>
                  </Button>
                </div>
              </div>

              {/* Lista de Carga Extra Asignada */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-800">Carga Extra para {selectedDate}:</p>
                {!currentExtraLoad || currentExtraLoad.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No hay carga extra asignada para esta fecha.</p>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {currentExtraLoad.map((item: any) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between text-xs"
                      >
                        <div>
                          <strong className="font-semibold text-slate-900">{item.productName}</strong>
                          <span className="text-slate-500 font-mono text-[11px] block">
                            Cantidad: {item.quantity} uds. • {item.type === "sale" ? "Venta en ruta" : "Muestra"}
                          </span>
                        </div>
                        {item.status === "loaded" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-rose-500 hover:bg-rose-50 rounded-lg"
                            onClick={() => updateLoadStatusMutation.mutate({ id: item.id, status: "returned" })}
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Diálogo de Hoja de Carga del Repartidor */}
        <Dialog open={sheetDialogOpen} onOpenChange={setSheetDialogOpen}>
          <DialogContent className="max-w-3xl rounded-2xl bg-white border border-slate-200/80 p-5 max-h-[85vh] overflow-y-auto">
            <DialogHeader className="flex flex-row items-center justify-between pr-6">
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Package className="h-5 w-5 text-emerald-600" />
                  <span>Hoja de Carga: {selectedPerson?.name}</span>
                </DialogTitle>
                <p className="text-xs text-slate-400 mt-0.5">Fecha: {selectedDate}</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => window.print()} className="h-8 gap-1.5 text-xs">
                <Printer className="h-3.5 w-3.5" />
                <span>Imprimir</span>
              </Button>
            </DialogHeader>

            {isLoadingSheet ? (
              <div className="py-8 text-center text-xs text-slate-400 animate-pulse">
                Cargando hoja de reparto...
              </div>
            ) : !deliverySheet || deliverySheet.entries.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 italic">
                No hay pedidos asignados a este repartidor para la fecha seleccionada.
              </div>
            ) : (
              <div className="space-y-4 py-2">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between text-xs">
                  <span><strong>Total Pedidos:</strong> {deliverySheet.entries.length}</span>
                  <span><strong>Total Uds:</strong> {deliverySheet.totals.totalProducts}</span>
                  <span><strong>Total Bs:</strong> {formatCurrency(deliverySheet.totals.totalBs)}</span>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <Table className="text-xs">
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead>N°</TableHead>
                        <TableHead>Pedido</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Zona</TableHead>
                        <TableHead>Productos</TableHead>
                        <TableHead className="text-right">Monto</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {deliverySheet.entries.map((entry: any, i: number) => (
                        <TableRow key={entry.order.id}>
                          <TableCell className="font-mono text-slate-400">{i + 1}</TableCell>
                          <TableCell className="font-mono font-bold">{entry.order.orderNumber}</TableCell>
                          <TableCell>{entry.customer?.name || "—"}</TableCell>
                          <TableCell>{entry.order.zone || "—"}</TableCell>
                          <TableCell className="text-[11px]">
                            {entry.items.map((it: any) => `${it.quantity}x ${it.productName}`).join(", ")}
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-emerald-700">
                            {formatCurrency(entry.order.totalPrice)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Diálogo de Cierre y Arqueo Individual de Caja */}
        <Dialog open={closeCashDialogOpen} onOpenChange={setCloseCashDialogOpen}>
          <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Lock className="h-5 w-5 text-rose-600" />
                <span>Cierre y Rendición de Caja</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Repartidor: <strong className="text-slate-900">{selectedClosurePerson?.name}</strong> • Fecha: <strong className="font-mono text-slate-900">{selectedDate}</strong>
              </DialogDescription>
            </DialogHeader>

            {selectedClosurePerson && (() => {
              const expectedCash = Number(selectedClosurePerson.cashAmount || 0);
              const expectedQr = Number(selectedClosurePerson.qrTransferAmount || 0);
              const reportedCash = Number(closureForm.reportedCash || 0);
              const expenses = Number(closureForm.expenses || 0);
              const totalRendido = reportedCash + expenses;
              const diff = totalRendido - expectedCash;
              const isMasked = blindCountMode && !blindRevealed;

              return (
                <div className="space-y-4 py-2">
                  {/* Modo Arqueo Ciego */}
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs">
                    <span className="font-bold text-amber-900">
                      {isMasked ? "Arqueo Ciego activo (ingrese lo contado primero)" : "Esperado revelado para conciliación"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !blindCountMode;
                        setBlindCountMode(next);
                        if (!next) setBlindRevealed(true);
                      }}
                      className="text-[11px] font-bold underline text-amber-800 hover:text-amber-950"
                    >
                      {blindCountMode ? "Desactivar ciego" : "Activar ciego"}
                    </button>
                  </div>

                  {/* Tarjetas de Resumen de Entregas */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Efectivo Esperado
                      </span>
                      <span className="font-mono text-base font-bold text-slate-900">
                        {isMasked ? "Bs. ••••" : `Bs. ${expectedCash.toFixed(2)}`}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {selectedClosurePerson.ordersCount} pedidos ({selectedClosurePerson.totalUnits} uds)
                      </span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        QR / Transferencia
                      </span>
                      <span className="font-mono text-base font-bold text-emerald-700">
                        {isMasked ? "Bs. ••••" : `Bs. ${expectedQr.toFixed(2)}`}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Cobrado digitalmente
                      </span>
                    </div>
                  </div>

                  {/* Formulario de Arqueo */}
                  <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50/70 border border-slate-200/80">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-semibold text-slate-700">
                          Efectivo Físico Recibido (Bs.) *
                        </Label>
                        {!isMasked && (
                          <button
                            type="button"
                            onClick={() => setClosureForm({ ...closureForm, reportedCash: expectedCash })}
                            className="text-[10px] text-emerald-600 hover:text-emerald-700 font-bold underline"
                          >
                            Usar esperado (Bs. {expectedCash.toFixed(2)})
                          </button>
                        )}
                      </div>
                      <Input
                        type="number"
                        step="0.10"
                        min="0"
                        value={closureForm.reportedCash}
                        onChange={(e) => setClosureForm({ ...closureForm, reportedCash: parseFloat(e.target.value) || 0 })}
                        className="h-9 text-xs font-mono font-bold bg-white rounded-xl"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        Gastos en Ruta / Combustible (Bs.) (Opcional)
                      </Label>
                      <Input
                        type="number"
                        step="0.10"
                        min="0"
                        value={closureForm.expenses}
                        onChange={(e) => setClosureForm({ ...closureForm, expenses: parseFloat(e.target.value) || 0 })}
                        placeholder="0.00"
                        className="h-9 text-xs font-mono bg-white rounded-xl"
                      />
                      <span className="text-[10px] text-slate-400">
                        Se suma al efectivo rendido para cuadrar el total de ventas.
                      </span>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs font-semibold text-slate-700">
                        Observaciones / Notas de Rendición
                      </Label>
                      <Input
                        type="text"
                        value={closureForm.notes}
                        onChange={(e) => setClosureForm({ ...closureForm, notes: e.target.value })}
                        placeholder="Ej: Entregó completo en almacén central"
                        className="h-9 text-xs bg-white rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Semáforo de Cuadre */}
                  {isMasked ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setBlindRevealed(true)}
                      className="w-full h-9 rounded-xl text-xs font-bold border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900"
                    >
                      Verificar Conteo y Revelar Cuadre del Sistema
                    </Button>
                  ) : (
                    <div className="p-3 rounded-xl border text-xs">
                      {Math.abs(diff) < 0.01 ? (
                        <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
                          <span>Arqueo Cuadrado Perfecto: El efectivo recibido coincide con las entregas.</span>
                        </div>
                      ) : diff < 0 ? (
                        <div className="flex items-center gap-2 text-rose-700 font-semibold">
                          <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                          <span>Faltante en Caja: Faltan Bs. {Math.abs(diff).toFixed(2)} por rendir.</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-blue-700 font-semibold">
                          <AlertCircle className="h-4 w-4 flex-shrink-0" />
                          <span>Sobrante en Caja: Hay un excedente de Bs. {diff.toFixed(2)}.</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Botones de Acción */}
                  <div className="flex items-center gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCloseCashDialogOpen(false)}
                      className="flex-1 h-9 rounded-xl text-xs"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      disabled={adminCloseCashMutation.isPending}
                      onClick={() => {
                        adminCloseCashMutation.mutate({
                          userId: selectedClosurePerson.id,
                          date: selectedDate,
                          reportedCash: closureForm.reportedCash,
                          reportedQr: closureForm.reportedQr,
                          reportedTransfer: 0,
                          expenses: closureForm.expenses,
                          expectedCash: expectedCash,
                          expectedQr: expectedQr,
                          expectedTransfer: 0,
                          notes: closureForm.notes,
                        });
                      }}
                      className="flex-1 h-9 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white gap-1.5"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>{adminCloseCashMutation.isPending ? "Cerrando..." : "Cerrar y Liquidar"}</span>
                    </Button>
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        </Dialog>

        {/* Diálogo de Cierre Masivo de Cajas del Día */}
        <Dialog open={closeAllDialogOpen} onOpenChange={setCloseAllDialogOpen}>
          <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5">
            <DialogHeader>
              <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Lock className="h-5 w-5 text-amber-600" />
                <span>Cierre de Jornada: Todas las Cajas Abiertas</span>
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500">
                Se liquidarán y cerrarán las cajas abiertas de los repartidores para la fecha <strong className="font-mono text-slate-900">{selectedDate}</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-2 text-xs">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                <span className="font-bold text-amber-950 block">
                  Repartidores con caja abierta a cerrar ({openCashDrivers.length}):
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {openCashDrivers.map((driver) => (
                    <div
                      key={driver.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-white border border-amber-200/60"
                    >
                      <div>
                        <strong className="font-semibold text-slate-900 block">{driver.name}</strong>
                        <span className="text-[10px] text-slate-400">
                          {driver.ordersCount} pedidos • {driver.totalUnits} uds.
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-900 block">
                          Bs. {driver.cashAmount.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-emerald-600">Efectivo esperado</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex justify-between items-center">
                <span className="font-semibold text-slate-600">Total Efectivo a Liquidar:</span>
                <span className="font-mono text-base font-bold text-emerald-700">
                  Bs. {openCashDrivers.reduce((acc, d) => acc + (d.cashAmount || 0), 0).toFixed(2)}
                </span>
              </div>

              <p className="text-[11px] text-slate-500 italic">
                Al confirmar, el sistema registrará los ingresos de ventas de las entregas y cerrará las cajas para impedir nuevas operaciones no auditadas.
              </p>

              <div className="flex items-center gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCloseAllDialogOpen(false)}
                  className="flex-1 h-9 rounded-xl text-xs"
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  disabled={adminCloseAllCashesMutation.isPending}
                  onClick={() => {
                    adminCloseAllCashesMutation.mutate({
                      date: selectedDate,
                      notes: "Cierre masivo de fin de jornada por administrador",
                    });
                  }}
                  className="flex-1 h-9 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white gap-1.5"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{adminCloseAllCashesMutation.isPending ? "Procesando..." : "Confirmar Cierre Masivo"}</span>
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

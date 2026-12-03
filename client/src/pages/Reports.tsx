import { useMemo, useState } from "react";
import { trpc } from "../utils/trpc";
import { format, subDays, startOfMonth } from "date-fns";
import * as XLSX from "xlsx";
import {
  generateOrdersPDF,
  generateSalesPDF,
  generateInventoryPDF,
  generateFinancePDF,
  generateCustomersPDF,
  generateInventoryMovementsPDF,
  generateAuditPDF,
  generatePurchasesPDF,
} from "../utils/pdfReports";
import { formatCurrency } from "@/lib/currency";
import {
  Activity,
  Calendar,
  DollarSign,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Package,
  Search,
  ShoppingBag,
  Users,
} from "lucide-react";

type ReportId =
  | "orders"
  | "sales"
  | "purchases"
  | "inventory"
  | "movements"
  | "finance"
  | "customers"
  | "audit";

const FINANCE_CATEGORY_LABELS: Record<string, string> = {
  sale: "Venta",
  sale_local: "Venta Local",
  sale_delivery: "Venta Delivery",
  order_delivery: "Pedido Entregado",
  ar_payment: "Cobro CXC",
  donation: "Donación",
  loan: "Préstamo",
  gift: "Aporte / Regalo",
  other_income: "Otros Ingresos / Capital",
  purchase: "Compra",
  ap_payment: "Pago a Proveedor",
  sale_cancellation: "Anulación Venta",
  fuel: "Combustible",
  subsistence: "Viáticos",
  facebook_ads: "Facebook Ads",
  google_ads: "Google Ads",
  transfer_between_registers: "Traspaso Cajas",
};

export default function Reports() {
  const todayStr = format(new Date(), "yyyy-MM-dd");
  const [dateRange, setDateRange] = useState({
    startDate: format(subDays(new Date(), 30), "yyyy-MM-dd"),
    endDate: todayStr,
  });
  const [selectedReport, setSelectedReport] = useState<ReportId>("orders");
  const [previewSearch, setPreviewSearch] = useState("");

  const applyPreset = (preset: "today" | "7d" | "month" | "all") => {
    const now = new Date();
    const end = format(now, "yyyy-MM-dd");
    if (preset === "today") setDateRange({ startDate: end, endDate: end });
    else if (preset === "7d") setDateRange({ startDate: format(subDays(now, 7), "yyyy-MM-dd"), endDate: end });
    else if (preset === "month") setDateRange({ startDate: format(startOfMonth(now), "yyyy-MM-dd"), endDate: end });
    else setDateRange({ startDate: "2020-01-01", endDate: end });
  };

  // Queries para obtener datos
  const ordersQuery = trpc.reports.ordersReport.useQuery({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });
  const salesQuery = trpc.reports.salesReport.useQuery({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });
  const purchasesQuery = trpc.reports.purchasesReport.useQuery({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });
  const inventoryQuery = trpc.reports.inventoryReport.useQuery();
  const movementsQuery = trpc.reports.inventoryMovementsReport.useQuery({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });
  const financeQuery = trpc.reports.financeReport.useQuery({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  });
  const customersQuery = trpc.reports.customersReport.useQuery();
  const auditQuery = trpc.audit.list.useQuery({
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    limit: 200,
  });

  const isLoading =
    ordersQuery.isLoading ||
    salesQuery.isLoading ||
    purchasesQuery.isLoading ||
    inventoryQuery.isLoading ||
    movementsQuery.isLoading ||
    financeQuery.isLoading ||
    customersQuery.isLoading ||
    auditQuery.isLoading;

  const exportRowsToExcel = (rows: Record<string, any>[], sheetName: string, filePrefix: string) => {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
    XLSX.writeFile(wb, `${filePrefix}-${format(new Date(), "yyyy-MM-dd")}.xlsx`);
  };

  // Funciones de descarga PDF
  const downloadOrdersReport = () => {
    if (ordersQuery.data) {
      generateOrdersPDF(ordersQuery.data, dateRange).save(`reporte-pedidos-${todayStr}.pdf`);
    }
  };
  const downloadSalesReport = () => {
    if (salesQuery.data) {
      generateSalesPDF(salesQuery.data, dateRange).save(`reporte-ventas-${todayStr}.pdf`);
    }
  };
  const downloadPurchasesReport = () => {
    if (purchasesQuery.data) {
      generatePurchasesPDF(purchasesQuery.data, dateRange).save(`reporte-compras-${todayStr}.pdf`);
    }
  };
  const downloadInventoryReport = () => {
    if (inventoryQuery.data) {
      generateInventoryPDF(inventoryQuery.data.products, inventoryQuery.data.inventory).save(
        `reporte-inventario-${todayStr}.pdf`
      );
    }
  };
  const downloadMovementsReport = () => {
    if (movementsQuery.data) {
      generateInventoryMovementsPDF(movementsQuery.data.movements, movementsQuery.data.products).save(
        `reporte-movimientos-${todayStr}.pdf`
      );
    }
  };
  const downloadFinanceReport = () => {
    if (financeQuery.data) {
      generateFinancePDF(financeQuery.data.transactions, financeQuery.data.closures).save(
        `reporte-financiero-${todayStr}.pdf`
      );
    }
  };
  const downloadCustomersReport = () => {
    if (customersQuery.data) {
      generateCustomersPDF(customersQuery.data).save(`reporte-clientes-${todayStr}.pdf`);
    }
  };
  const downloadAuditReport = () => {
    if (auditQuery.data) {
      generateAuditPDF(auditQuery.data).save(`reporte-auditoria-${todayStr}.pdf`);
    }
  };

  const downloadFiscalBookExcel = () => {
    const wb = XLSX.utils.book_new();
    const salesRows = (salesQuery.data || [])
      .filter((s: any) => s.status !== "cancelled")
      .map((s: any) => {
        const totalBs = Number((s.total || 0) / 100);
        const ivaDebito = totalBs * 0.13;
        const it = totalBs * 0.03;
        return {
          Fecha: format(new Date(s.createdAt), "dd/MM/yyyy"),
          "N° Documento / Venta": s.saleNumber,
          "NIT / CI": s.customerTaxId || "0",
          "Razón Social / Cliente": s.customerName || s.customer?.name || "SIN NOMBRE",
          "Método Pago": s.paymentMethod || "cash",
          "Importe Total (Bs.)": Number(totalBs.toFixed(2)),
          "IVA Débito Fiscal 13% (Bs.)": Number(ivaDebito.toFixed(2)),
          "IT 3% (Bs.)": Number(it.toFixed(2)),
          "Venta Neta sin IVA (Bs.)": Number((totalBs - ivaDebito).toFixed(2)),
        };
      });
    const purchaseRows = (purchasesQuery.data || [])
      .filter((p: any) => p.status !== "cancelled")
      .map((p: any) => {
        const totalBs = Number((p.totalAmount || 0) / 100);
        const ivaCredito = totalBs * 0.13;
        return {
          Fecha: format(new Date(p.createdAt || p.orderDate), "dd/MM/yyyy"),
          "N° Nota / Compra": p.purchaseNumber,
          Proveedor: p.supplierName || "Proveedor Desconocido",
          "Método Pago": p.paymentMethod || "cash",
          Estado: p.status,
          "Importe Total (Bs.)": Number(totalBs.toFixed(2)),
          "IVA Crédito Fiscal 13% (Bs.)": Number(ivaCredito.toFixed(2)),
          "Costo Neto sin IVA (Bs.)": Number((totalBs - ivaCredito).toFixed(2)),
        };
      });
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(salesRows.length ? salesRows : [{ Info: "Sin ventas en el período" }]),
      "Libro Ventas IVA-IT"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(purchaseRows.length ? purchaseRows : [{ Info: "Sin compras en el período" }]),
      "Libro Compras IVA"
    );
    XLSX.writeFile(wb, `libro-fiscal-iva-it-${dateRange.startDate}-${dateRange.endDate}.xlsx`);
  };

  // Funciones de descarga Excel
  const downloadExcelById = (id: ReportId) => {
    if (id === "orders" && ordersQuery.data) {
      exportRowsToExcel(
        ordersQuery.data.map((o: any) => ({
          "N° Pedido": o.orderNumber,
          Cliente: o.customer?.name || o.customerName || "N/A",
          Fecha: format(new Date(o.createdAt), "dd/MM/yyyy HH:mm"),
          Zona: o.zone || "-",
          Estado: o.status,
          Pago: o.paymentMethod || "-",
          "Total (Bs.)": Number((o.totalPrice || 0) / 100).toFixed(2),
        })),
        "Pedidos",
        "reporte-pedidos"
      );
    } else if (id === "sales" && salesQuery.data) {
      exportRowsToExcel(
        salesQuery.data.map((s: any) => ({
          "N° Venta": s.saleNumber,
          Cliente: s.customerName || s.customer?.name || "Anónimo",
          Fecha: format(new Date(s.createdAt), "dd/MM/yyyy HH:mm"),
          Canal: s.saleChannel === "delivery" ? "Delivery" : "Local",
          Método: s.paymentMethod,
          "Total (Bs.)": Number((s.total || 0) / 100).toFixed(2),
        })),
        "Ventas",
        "reporte-ventas"
      );
    } else if (id === "purchases" && purchasesQuery.data) {
      exportRowsToExcel(
        purchasesQuery.data.map((p: any) => ({
          "N° Compra": p.purchaseNumber,
          Proveedor: p.supplierName || "Proveedor Desconocido",
          Fecha: format(new Date(p.createdAt), "dd/MM/yyyy HH:mm"),
          Pago: p.paymentMethod,
          Estado: p.status,
          "Total (Bs.)": Number((p.totalAmount || 0) / 100).toFixed(2),
        })),
        "Compras",
        "reporte-compras"
      );
    } else if (id === "inventory" && inventoryQuery.data) {
      const invByProd = new Map<number, { qty: number; min: number }>();
      for (const inv of inventoryQuery.data.inventory as any[]) {
        const prev = invByProd.get(inv.productId) || { qty: 0, min: inv.minStock ?? 5 };
        invByProd.set(inv.productId, { qty: prev.qty + (inv.quantity || 0), min: inv.minStock ?? prev.min });
      }
      exportRowsToExcel(
        (inventoryQuery.data.products as any[]).map((p: any) => {
          const st = invByProd.get(p.id) || { qty: 0, min: 5 };
          return {
            Código: p.code,
            Producto: p.name,
            Categoría: p.category,
            "Stock Actual": st.qty,
            "Stock Mínimo": st.min,
            "Precio Compra (Bs.)": Number((p.price || 0) / 100).toFixed(2),
            "Precio Venta (Bs.)": Number((p.salePrice || 0) / 100).toFixed(2),
          };
        }),
        "Inventario",
        "reporte-inventario"
      );
    } else if (id === "movements" && movementsQuery.data) {
      const prods = movementsQuery.data.products as any[];
      exportRowsToExcel(
        (movementsQuery.data.movements as any[]).map((m: any) => ({
          Fecha: format(new Date(m.createdAt), "dd/MM/yyyy HH:mm"),
          Producto: prods.find((p) => p.id === m.productId)?.name || `#${m.productId}`,
          Tipo: m.type,
          Cantidad: m.quantity,
          Motivo: m.reason || "-",
          Notas: m.notes || "-",
        })),
        "Movimientos",
        "reporte-movimientos"
      );
    } else if (id === "finance" && financeQuery.data) {
      exportRowsToExcel(
        (financeQuery.data.transactions as any[]).map((t: any) => ({
          Fecha: format(new Date(t.createdAt), "dd/MM/yyyy HH:mm"),
          Tipo: t.type === "income" ? "Ingreso" : "Egreso",
          Categoría: FINANCE_CATEGORY_LABELS[t.category] || t.category,
          Método: t.paymentMethod || "cash",
          "Monto (Bs.)": Number((t.amount || 0) / 100).toFixed(2),
          Notas: t.notes || "-",
        })),
        "Finanzas",
        "reporte-finanzas"
      );
    } else if (id === "customers" && customersQuery.data) {
      exportRowsToExcel(
        (customersQuery.data as any[]).map((c: any) => ({
          Código: c.clientNumber,
          Nombre: c.name,
          Celular: c.phone || c.whatsapp || c.clientNumber || "-",
          Zona: c.zone || c.zona || "-",
          Tipo: c.customerType === "wholesale" ? "Mayorista" : "Minorista",
          Canal: c.sourceChannel || "-",
        })),
        "Clientes",
        "reporte-clientes"
      );
    } else if (id === "audit" && auditQuery.data) {
      exportRowsToExcel(
        (auditQuery.data as any[]).map((a: any) => ({
          Fecha: format(new Date(a.createdAt), "dd/MM/yyyy HH:mm"),
          Entidad: a.entityType,
          Acción: a.action,
          ID: a.entityId,
          Descripción: a.description || "-",
        })),
        "Auditoria",
        "reporte-auditoria"
      );
    }
  };

  const reportTypes: {
    id: ReportId;
    name: string;
    icon: any;
    description: string;
    onDownload: () => void;
    dataCount: number;
  }[] = [
    {
      id: "orders",
      name: "Pedidos",
      icon: FileText,
      description: "Pedidos de reparto, estado y cobros",
      onDownload: downloadOrdersReport,
      dataCount: ordersQuery.data?.length || 0,
    },
    {
      id: "sales",
      name: "Ventas POS",
      icon: DollarSign,
      description: "Ventas directas y cobranzas en tienda",
      onDownload: downloadSalesReport,
      dataCount: salesQuery.data?.length || 0,
    },
    {
      id: "purchases",
      name: "Compras e Insumos",
      icon: ShoppingBag,
      description: "Entradas de materia prima y proveedores",
      onDownload: downloadPurchasesReport,
      dataCount: purchasesQuery.data?.length || 0,
    },
    {
      id: "finance",
      name: "Finanzas y Cajas",
      icon: Calendar,
      description: "Ingresos, donaciones, egresos y cierres",
      onDownload: downloadFinanceReport,
      dataCount: financeQuery.data?.transactions.length || 0,
    },
    {
      id: "inventory",
      name: "Inventario",
      icon: Package,
      description: "Stock valorizado y alertas de reposición",
      onDownload: downloadInventoryReport,
      dataCount: inventoryQuery.data?.products.length || 0,
    },
    {
      id: "movements",
      name: "Movimientos (Kardex)",
      icon: Activity,
      description: "Historial de entradas, salidas y mermas",
      onDownload: downloadMovementsReport,
      dataCount: movementsQuery.data?.movements.length || 0,
    },
    {
      id: "customers",
      name: "Clientes",
      icon: Users,
      description: "Base de clientes, zonas y segmentos",
      onDownload: downloadCustomersReport,
      dataCount: customersQuery.data?.length || 0,
    },
    {
      id: "audit",
      name: "Auditoría",
      icon: History,
      description: "Historial de cambios del sistema",
      onDownload: downloadAuditReport,
      dataCount: auditQuery.data?.length || 0,
    },
  ];

  const activeReportMeta = reportTypes.find((r) => r.id === selectedReport)!;

  // Resúmenes ejecutivos del reporte seleccionado
  const financeStats = useMemo(() => {
    const txs = (financeQuery.data?.transactions || []) as any[];
    const operatingIncome = txs
      .filter((t) => t.type === "income" && ["sale", "sale_local", "sale_delivery", "order_delivery", "ar_payment"].includes(t.category))
      .reduce((s, t) => s + (t.amount || 0), 0);
    const nonOperatingIncome = txs
      .filter((t) => t.type === "income" && ["donation", "loan", "gift", "other_income"].includes(t.category))
      .reduce((s, t) => s + (t.amount || 0), 0);
    const expenses = txs
      .filter((t) => t.type === "expense" && !["transfer", "transfer_between_registers"].includes(t.category))
      .reduce((s, t) => s + (t.amount || 0), 0);
    return { operatingIncome, nonOperatingIncome, expenses, net: operatingIncome + nonOperatingIncome - expenses };
  }, [financeQuery.data]);

  const inventoryByProduct = useMemo(() => {
    const map = new Map<number, { qty: number; min: number }>();
    for (const inv of (inventoryQuery.data?.inventory || []) as any[]) {
      const prev = map.get(inv.productId) || { qty: 0, min: inv.minStock ?? 5 };
      map.set(inv.productId, { qty: prev.qty + Number(inv.quantity || 0), min: inv.minStock ?? prev.min });
    }
    return map;
  }, [inventoryQuery.data]);

  const q = previewSearch.trim().toLowerCase();

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6 pb-20 md:pb-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
            Centro de <span className="text-teal-600">Reportes</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Consulta previa en vivo, auditoría contable y exportación en PDF o Excel
          </p>
        </div>
      </div>

      {/* Filtros y Atajos de Período */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Fecha Inicio</label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange((prev) => ({ ...prev, startDate: e.target.value }))}
              className="border rounded-lg px-3 py-2 text-sm w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-500 mb-1">Fecha Fin</label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange((prev) => ({ ...prev, endDate: e.target.value }))}
              className="border rounded-lg px-3 py-2 text-sm w-full"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400 mr-1">Rango rápido:</span>
          {[
            { id: "today", label: "Hoy" },
            { id: "7d", label: "7 Días" },
            { id: "month", label: "Este Mes" },
            { id: "all", label: "Todo" },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id as any)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border bg-slate-50 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700 transition-colors"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tarjetas de Reportes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {reportTypes.map((report) => {
          const isSelected = selectedReport === report.id;
          return (
            <div
              key={report.id}
              className={`bg-white rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between ${
                isSelected ? "border-teal-600 ring-2 ring-teal-100 shadow-sm" : "border-slate-200 hover:border-teal-300"
              }`}
              onClick={() => {
                setSelectedReport(report.id);
                setPreviewSearch("");
              }}
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div
                    className={`p-2 rounded-xl ${
                      isSelected ? "bg-teal-100 text-teal-700" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    <report.icon size={20} />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    {report.dataCount} reg.
                  </span>
                </div>
                <h3 className="font-bold text-slate-900">{report.name}</h3>
                <p className="text-xs text-slate-500 mt-1 mb-4">{report.description}</p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    report.onDownload();
                  }}
                  disabled={isLoading || report.dataCount === 0}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 disabled:text-slate-400 text-white py-2 px-3 rounded-lg text-xs font-semibold transition-colors"
                >
                  <Download size={14} />
                  PDF
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadExcelById(report.id);
                  }}
                  disabled={isLoading || report.dataCount === 0}
                  className="flex items-center justify-center gap-1.5 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:bg-slate-100 disabled:border-slate-200 disabled:text-slate-400 text-emerald-700 py-2 px-3 rounded-lg text-xs font-semibold transition-colors"
                  title="Exportar a Excel"
                >
                  <FileSpreadsheet size={14} />
                  Excel
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Vista Previa Interactiva Completa */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Vista previa: {activeReportMeta.name} ({activeReportMeta.dataCount})
            </h2>
            <p className="text-xs text-slate-500">
              Período: {dateRange.startDate} al {dateRange.endDate}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={previewSearch}
                onChange={(e) => setPreviewSearch(e.target.value)}
                placeholder="Filtrar en vista previa..."
                className="border rounded-lg pl-9 pr-3 py-1.5 text-sm bg-slate-50 focus:bg-white w-56"
              />
            </div>
            <button
              onClick={activeReportMeta.onDownload}
              disabled={isLoading || activeReportMeta.dataCount === 0}
              className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 text-white px-3 py-1.5 rounded-lg text-xs font-semibold"
            >
              <Download size={14} />
              Descargar PDF
            </button>
            <button
              onClick={() => downloadExcelById(selectedReport)}
              disabled={isLoading || activeReportMeta.dataCount === 0}
              className="flex items-center gap-1.5 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 disabled:bg-slate-100 text-emerald-700 px-3 py-1.5 rounded-lg text-xs font-semibold"
            >
              <FileSpreadsheet size={14} />
              Exportar Excel
            </button>
            <button
              onClick={downloadFiscalBookExcel}
              disabled={isLoading}
              title="Exporta Libro de Ventas (IVA 13% + IT 3%) y Libro de Compras (IVA 13%) del período"
              className="flex items-center gap-1.5 border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 disabled:bg-slate-100 text-indigo-700 px-3 py-1.5 rounded-lg text-xs font-semibold"
            >
              <FileSpreadsheet size={14} />
              Libro Fiscal IVA/IT
            </button>
          </div>
        </div>

        {/* Barra de KPIs contextuales según el reporte */}
        {selectedReport === "finance" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50/70 border-b border-slate-100 text-xs">
            <SummaryPill label="Ventas / Ing. Operativos" value={formatCurrency(financeStats.operatingIncome)} color="text-emerald-700" />
            <SummaryPill label="Donaciones y Capital" value={formatCurrency(financeStats.nonOperatingIncome)} color="text-violet-700" />
            <SummaryPill label="Egresos y Compras" value={formatCurrency(financeStats.expenses)} color="text-rose-700" />
            <SummaryPill label="Balance Neto" value={formatCurrency(financeStats.net)} color="text-slate-900" />
          </div>
        )}

        {selectedReport === "purchases" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50/70 border-b border-slate-100 text-xs">
            <SummaryPill label="Compras Registradas" value={String(purchasesQuery.data?.length || 0)} color="text-slate-900" />
            <SummaryPill
              label="Total Comprado"
              value={formatCurrency((purchasesQuery.data || []).reduce((s: number, p: any) => s + (p.totalAmount || 0), 0))}
              color="text-rose-700"
            />
            <SummaryPill
              label="Ticket Promedio Compra"
              value={formatCurrency(
                purchasesQuery.data?.length
                  ? (purchasesQuery.data || []).reduce((s: number, p: any) => s + (p.totalAmount || 0), 0) / purchasesQuery.data.length
                  : 0
              )}
              color="text-slate-700"
            />
          </div>
        )}

        {/* Tabla de Vista Previa */}
        <div className="overflow-x-auto">
          {selectedReport === "orders" && (
            <PreviewTable
              headers={["Pedido #", "Cliente", "Fecha", "Zona", "Estado", "Pago", "Total"]}
              emptyMsg="No hay pedidos en el período seleccionado"
              rows={(ordersQuery.data || [])
                .filter((o: any) => !q || `${o.orderNumber} ${o.customer?.name || ""} ${o.zone || ""}`.toLowerCase().includes(q))
                .slice(0, 100)
                .map((o: any) => [
                  o.orderNumber,
                  o.customer?.name || o.customerName || "N/A",
                  format(new Date(o.createdAt), "dd/MM/yyyy HH:mm"),
                  o.zone || "—",
                  o.status,
                  o.paymentMethod || "—",
                  formatCurrency(o.totalPrice || 0),
                ])}
            />
          )}

          {selectedReport === "sales" && (
            <PreviewTable
              headers={["Venta #", "Cliente", "Fecha", "Canal", "Método", "Total"]}
              emptyMsg="No hay ventas POS en el período seleccionado"
              rows={(salesQuery.data || [])
                .filter((s: any) => !q || `${s.saleNumber} ${s.customerName || s.customer?.name || ""}`.toLowerCase().includes(q))
                .slice(0, 100)
                .map((s: any) => [
                  s.saleNumber,
                  s.customerName || s.customer?.name || "Anónimo",
                  format(new Date(s.createdAt), "dd/MM/yyyy HH:mm"),
                  s.saleChannel === "delivery" ? "Delivery" : "Local",
                  s.paymentMethod,
                  formatCurrency(s.total || 0),
                ])}
            />
          )}

          {selectedReport === "purchases" && (
            <PreviewTable
              headers={["Compra #", "Proveedor", "Fecha", "Método", "Estado", "Total"]}
              emptyMsg="No hay compras en el período seleccionado"
              rows={(purchasesQuery.data || [])
                .filter((p: any) => !q || `${p.purchaseNumber} ${p.supplierName || ""}`.toLowerCase().includes(q))
                .slice(0, 100)
                .map((p: any) => [
                  p.purchaseNumber,
                  p.supplierName || "Proveedor Desconocido",
                  format(new Date(p.createdAt), "dd/MM/yyyy HH:mm"),
                  p.paymentMethod === "cash" ? "Efectivo" : p.paymentMethod === "qr" ? "QR" : "Transferencia",
                  p.status === "received" ? "Recibido" : p.status,
                  formatCurrency(p.totalAmount || 0),
                ])}
            />
          )}

          {selectedReport === "finance" && (
            <PreviewTable
              headers={["Fecha", "Categoría", "Tipo", "Caja", "Notas", "Monto"]}
              emptyMsg="No hay transacciones financieras en el período seleccionado"
              rows={(financeQuery.data?.transactions || [])
                .filter((t: any) => !q || `${t.category} ${t.notes || ""} ${FINANCE_CATEGORY_LABELS[t.category] || ""}`.toLowerCase().includes(q))
                .slice(0, 100)
                .map((t: any) => [
                  format(new Date(t.createdAt), "dd/MM/yyyy HH:mm"),
                  FINANCE_CATEGORY_LABELS[t.category] || t.category,
                  t.type === "income" ? "Ingreso" : "Egreso",
                  t.paymentMethod || "cash",
                  t.notes || "—",
                  `${t.type === "income" ? "+" : "-"}${formatCurrency(t.amount || 0)}`,
                ])}
            />
          )}

          {selectedReport === "inventory" && (
            <PreviewTable
              headers={["Código", "Producto", "Categoría", "Stock", "Mínimo", "Costo", "Precio Venta"]}
              emptyMsg="No hay productos registrados"
              rows={((inventoryQuery.data?.products || []) as any[])
                .filter((p) => !q || `${p.code} ${p.name} ${p.category}`.toLowerCase().includes(q))
                .slice(0, 100)
                .map((p) => {
                  const st = inventoryByProduct.get(p.id) || { qty: 0, min: 5 };
                  return [
                    p.code,
                    p.name,
                    p.category === "finished_product" ? "Terminado" : p.category === "raw_material" ? "Materia Prima" : "Insumo",
                    `${st.qty} ${p.unit || "unid"}`,
                    String(st.min),
                    formatCurrency(p.price || 0),
                    formatCurrency(p.salePrice || 0),
                  ];
                })}
            />
          )}

          {selectedReport === "movements" && (
            <PreviewTable
              headers={["Fecha", "Producto", "Tipo", "Cantidad", "Motivo"]}
              emptyMsg="No hay movimientos de inventario en el período seleccionado"
              rows={((movementsQuery.data?.movements || []) as any[])
                .filter((m) => {
                  const prodName = (movementsQuery.data?.products as any[])?.find((p) => p.id === m.productId)?.name || "";
                  return !q || `${prodName} ${m.reason || ""} ${m.type}`.toLowerCase().includes(q);
                })
                .slice(0, 100)
                .map((m) => {
                  const prodName = (movementsQuery.data?.products as any[])?.find((p) => p.id === m.productId)?.name || `#${m.productId}`;
                  return [
                    format(new Date(m.createdAt), "dd/MM/yyyy HH:mm"),
                    prodName,
                    m.type === "entry" ? "Entrada" : m.type === "exit" ? "Salida" : m.type === "waste" ? "Merma" : "Ajuste",
                    String(m.quantity),
                    m.reason || "—",
                  ];
                })}
            />
          )}

          {selectedReport === "customers" && (
            <PreviewTable
              headers={["Código", "Nombre", "Celular", "Zona", "Segmento", "Canal"]}
              emptyMsg="No hay clientes registrados"
              rows={((customersQuery.data || []) as any[])
                .filter((c) => !q || `${c.name} ${c.zone || c.zona || ""} ${c.phone || ""}`.toLowerCase().includes(q))
                .slice(0, 100)
                .map((c) => [
                  c.clientNumber || "—",
                  c.name,
                  c.phone || c.whatsapp || c.clientNumber || "—",
                  c.zone || c.zona || "Sin zona",
                  c.customerType === "wholesale" ? "Mayorista" : "Minorista",
                  c.sourceChannel || "—",
                ])}
            />
          )}

          {selectedReport === "audit" && (
            <PreviewTable
              headers={["Fecha", "Entidad", "Acción", "ID", "Descripción"]}
              emptyMsg="No hay registros de auditoría en el período"
              rows={((auditQuery.data || []) as any[])
                .filter((a) => !q || `${a.entityType} ${a.action} ${a.description || ""}`.toLowerCase().includes(q))
                .slice(0, 100)
                .map((a) => [
                  format(new Date(a.createdAt), "dd/MM/yyyy HH:mm"),
                  a.entityType,
                  a.action,
                  String(a.entityId),
                  a.description || "—",
                ])}
            />
          )}
        </div>
      </div>

      {isLoading && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 flex flex-col items-center shadow-lg">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600 mb-3"></div>
            <p className="text-slate-600 text-sm font-medium">Cargando reportes...</p>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryPill({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-3">
      <p className="text-[11px] font-semibold text-slate-500">{label}</p>
      <p className={`text-base font-black mt-0.5 ${color}`}>{value}</p>
    </div>
  );
}

function PreviewTable({
  headers,
  rows,
  emptyMsg,
}: {
  headers: string[];
  rows: string[][];
  emptyMsg: string;
}) {
  if (rows.length === 0) {
    return <div className="py-10 text-center text-sm text-slate-400">{emptyMsg}</div>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b bg-slate-50/80 text-xs uppercase text-slate-500">
          {headers.map((h) => (
            <th key={h} className="text-left px-4 py-3 font-semibold">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((row, idx) => (
          <tr key={idx} className="hover:bg-slate-50/70">
            {row.map((cell, cIdx) => (
              <td key={cIdx} className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

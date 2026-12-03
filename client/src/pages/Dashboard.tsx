import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Boxes,
  Eye,
  HeartHandshake,
  Landmark,
  Package,
  QrCode,
  Receipt,
  Scale,
  ShoppingCart,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { Link } from "wouter";
import { formatCurrency } from "@/lib/currency";
import { useMemo, useState } from "react";
import { RepurchaseSuggestions } from "@/components/RepurchaseSuggestions";

type DashboardPeriod = "today" | "month" | "all";

function getLocalDateInputValue() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60 * 1000;
  return new Date(now.getTime() - offsetMs).toISOString().split("T")[0];
}

const CATEGORY_LABELS: Record<string, string> = {
  sale: "Venta",
  sale_local: "Venta en Tienda",
  sale_delivery: "Venta Delivery",
  order_delivery: "Pedido Entregado",
  ar_payment: "Cobro Cuenta por Cobrar",
  donation: "Donación",
  loan: "Préstamo Recibido",
  gift: "Aporte / Regalo",
  other_income: "Otros Ingresos / Capital",
  purchase: "Compra de Mercadería / Insumos",
  ap_payment: "Pago a Proveedor",
  sale_cancellation: "Anulación de Venta",
  fuel: "Combustible",
  subsistence: "Viáticos",
  facebook_ads: "Publicidad Facebook Ads",
  google_ads: "Publicidad Google Ads",
  transfer_between_registers: "Traspaso entre Cajas",
  transfer: "Traspaso",
  cash_opening: "Apertura de Caja",
};

const METHOD_LABELS: Record<string, string> = {
  cash: "Efectivo",
  qr: "QR",
  transfer: "Banco",
};

export default function Dashboard() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<DashboardPeriod>("all");
  const { data: stats, isLoading } = trpc.stats.getDashboardStats.useQuery(
    { period },
    { enabled: user?.role === "admin" }
  );
  const { data: orders } = trpc.orders.list.useQuery(undefined, {
    enabled: user?.role === "admin",
  });
  const { data: customers } = trpc.customers.list.useQuery(undefined, {
    enabled: user?.role === "admin",
  });

  const today = getLocalDateInputValue();
  const [tableDate, setTableDate] = useState(today);

  const todayOrders = useMemo(() => {
    if (!orders) return [];
    return orders
      .filter((o: any) => !tableDate || !o.deliveryDate || o.deliveryDate === tableDate)
      .sort((a: any, b: any) => {
        const ta = a.deliveryTime || "99:99";
        const tb = b.deliveryTime || "99:99";
        return ta.localeCompare(tb);
      });
  }, [orders, tableDate]);

  const getCustomerName = (order: any) => {
    return (
      (order as any).customerName ||
      (customers as any[])?.find((c: any) => c.id === order.customerId)?.name ||
      "—"
    );
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { label: string; className: string }> = {
      pending: { label: "Pendiente", className: "bg-yellow-100 text-yellow-800 border-yellow-200" },
      assigned: { label: "Asignado", className: "bg-blue-100 text-blue-800 border-blue-200" },
      in_transit: { label: "En Reparto", className: "bg-purple-100 text-purple-800 border-purple-200" },
      delivered: { label: "Entregado", className: "bg-green-100 text-green-800 border-green-200" },
      cancelled: { label: "Cancelado", className: "bg-red-100 text-red-800 border-red-200" },
    };
    const s = map[status] || { label: status, className: "bg-gray-100 text-gray-700 border-gray-200" };
    return <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${s.className}`}>{s.label}</span>;
  };

  const getPaymentBadge = (paymentStatus: string) => {
    if (paymentStatus === "completed") {
      return (
        <span className="flex items-center gap-1.5 text-sm text-green-600">
          <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
          Pagado
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 text-sm text-orange-500">
        <span className="w-2 h-2 rounded-full bg-orange-400 inline-block" />
        Pendiente
      </span>
    );
  };

  if (user?.role !== "admin") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg text-muted-foreground">Solo administradores pueden acceder al dashboard</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg">Cargando estadísticas...</p>
      </div>
    );
  }

  const inc = (stats as any)?.incomeBreakdown || {};
  const exp = (stats as any)?.expenseBreakdown || {};
  const kpis = (stats as any)?.kpis || {};
  const accounts = (stats as any)?.cashAccounts || {};
  const invHealth = (stats as any)?.inventoryHealth || {};
  const wc = (stats as any)?.workingCapital || {};
  const recentTx = ((stats as any)?.recentTransactions || []) as any[];

  const totalInflows = inc.totalInflows || 0;
  const pct = (amount: number) => (totalInflows > 0 ? Math.round((amount / totalInflows) * 100) : 0);

  const incomeRows = [
    { label: "Ventas en Tienda (POS)", amount: inc.salesLocal || 0, type: "Operativo", color: "bg-emerald-500" },
    { label: "Ventas y Pedidos Delivery", amount: inc.salesDelivery || 0, type: "Operativo", color: "bg-teal-500" },
    { label: "Cobros de Crédito (CXC)", amount: inc.creditCollections || 0, type: "Operativo", color: "bg-cyan-500" },
    { label: "Donaciones", amount: inc.donations || 0, type: "No Operativo", color: "bg-violet-500" },
    { label: "Otros Ingresos / Aportes", amount: inc.otherIncome || 0, type: "No Operativo", color: "bg-indigo-500" },
    ...(inc.loans > 0 ? [{ label: "Préstamos Recibidos", amount: inc.loans, type: "Financiamiento", color: "bg-amber-500" }] : []),
    ...(inc.gifts > 0 ? [{ label: "Regalos / Subvenciones", amount: inc.gifts, type: "No Operativo", color: "bg-pink-500" }] : []),
  ];

  const periodLabel = period === "today" ? "Hoy" : period === "month" ? "Este Mes" : "Histórico Global";

  return (
    <div className="min-h-full bg-background p-4 md:p-6 pb-20 md:pb-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header Ejecutivo + Selector de Período */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
              <span className="text-blue-600">Dashboard</span> Ejecutivo
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Control financiero real: separa ventas operativas, donaciones/capital, egresos y liquidez en caja.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border bg-white p-1 shadow-xs">
              {(
                [
                  { id: "today", label: "Hoy" },
                  { id: "month", label: "Este Mes" },
                  { id: "all", label: "Todo" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    period === opt.id
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <Link href="/finance">
              <Button variant="outline" size="sm" className="gap-1.5">
                <Wallet className="h-4 w-4" />
                Finanzas
              </Button>
            </Link>
            <Link href="/sales">
              <Button size="sm" className="gap-1.5">
                <ShoppingCart className="h-4 w-4" />
                Nueva Venta
              </Button>
            </Link>
          </div>
        </div>

        {/* Fila 1: KPIs Financieros Clave del Negocio */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="border-t-4 border-t-emerald-600">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Ventas Reales ({periodLabel})
              </CardTitle>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-emerald-700">
                {formatCurrency(inc.netOperatingRevenue || 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {kpis.salesCount || 0} venta(s)/pedido(s) · Ticket prom. {formatCurrency(kpis.averageTicket || 0)}
              </p>
            </CardContent>
          </Card>

          <Card className="border-t-4 border-t-violet-600">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-violet-800">
                Donaciones y Capital ({periodLabel})
              </CardTitle>
              <HeartHandshake className="h-4 w-4 text-violet-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-violet-700">
                {formatCurrency(inc.totalNonOperatingIncome || 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Donaciones: <span className="font-semibold text-foreground">{formatCurrency(inc.donations || 0)}</span> · Otros:{" "}
                <span className="font-semibold text-foreground">{formatCurrency((inc.otherIncome || 0) + (inc.gifts || 0) + (inc.loans || 0))}</span>
              </p>
            </CardContent>
          </Card>

          <Card className="border-t-4 border-t-rose-600">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-rose-800">
                Egresos y Compras ({periodLabel})
              </CardTitle>
              <ArrowDownRight className="h-4 w-4 text-rose-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-black text-rose-700">
                {formatCurrency(exp.totalOutflows || 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Compras ({kpis.purchasesCount || 0}):{" "}
                <span className="font-semibold text-foreground">{formatCurrency(exp.purchases || 0)}</span> · Gastos:{" "}
                <span className="font-semibold text-foreground">{formatCurrency(exp.operatingExpenses || 0)}</span>
              </p>
            </CardContent>
          </Card>

          <Card className={`border-t-4 ${(kpis.operatingResult || 0) >= 0 ? "border-t-blue-600" : "border-t-amber-500"}`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Resultado Operativo Real
              </CardTitle>
              <Scale className="h-4 w-4 text-slate-600" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-black ${(kpis.operatingResult || 0) >= 0 ? "text-blue-700" : "text-amber-700"}`}>
                {(kpis.operatingResult || 0) >= 0 ? "+" : ""}
                {formatCurrency(kpis.operatingResult || 0)}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Solo Ventas - Egresos (sin donaciones) · Flujo neto total:{" "}
                <span className="font-semibold text-foreground">
                  {(kpis.netCashFlow || 0) >= 0 ? "+" : ""}
                  {formatCurrency(kpis.netCashFlow || 0)}
                </span>
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Fila 2: Origen de Ingresos vs Liquidez Real en Cajas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Desglose de Ingresos */}
          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Detalle de Ingresos por Origen</CardTitle>
                  <CardDescription>
                    Total entradas ({periodLabel}):{" "}
                    <span className="font-bold text-foreground">{formatCurrency(totalInflows)}</span>
                  </CardDescription>
                </div>
                <Badge variant="outline" className="bg-slate-50">
                  {inc.netOperatingRevenue > 0
                    ? `${pct(inc.netOperatingRevenue)}% Ventas`
                    : "0% Ventas aún"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {incomeRows.map((row) => {
                const share = pct(row.amount);
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 rounded-full ${row.color}`} />
                        <span className="font-medium">{row.label}</span>
                        <Badge
                          variant="secondary"
                          className={`text-[10px] px-1.5 py-0 ${
                            row.type === "Operativo"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-violet-50 text-violet-700"
                          }`}
                        >
                          {row.type}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-xs text-muted-foreground">{share}%</span>
                        <span className="font-bold">{formatCurrency(row.amount)}</span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.color} transition-all`}
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              {(inc.salesCancellations || 0) > 0 && (
                <div className="pt-2 border-t flex items-center justify-between text-xs text-rose-600">
                  <span>Anulaciones de venta descontadas</span>
                  <span className="font-mono font-semibold">-{formatCurrency(inc.salesCancellations)}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Liquidez Real en Tesorería + CXC/CXP */}
          <Card className="lg:col-span-6">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg">Tesorería y Saldo Disponible en Cajas</CardTitle>
                  <CardDescription>
                    Saldo neto real (Aperturas + Entradas - Compras/Egresos)
                  </CardDescription>
                </div>
                <div className="text-right">
                  <span className="text-xs text-muted-foreground block">Liquidez Total</span>
                  <span className="text-xl font-black text-slate-900">
                    {formatCurrency((stats as any)?.totalTreasuryBalance || 0)}
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800 uppercase">
                    <span>Efectivo</span>
                    <Banknote className="h-4 w-4" />
                  </div>
                  <div className="text-xl font-black text-emerald-700 mt-1">
                    {formatCurrency(accounts.cash?.netBalance || 0)}
                  </div>
                  <div className="text-[11px] text-emerald-800/80 mt-1.5 space-y-0.5">
                    <div>Apertura: {formatCurrency(accounts.cash?.openings || 0)}</div>
                    <div>+Entradas: {formatCurrency(accounts.cash?.grossIn || 0)}</div>
                    <div>-Salidas: {formatCurrency(accounts.cash?.grossOut || 0)}</div>
                  </div>
                </div>

                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-blue-800 uppercase">
                    <span>Caja QR</span>
                    <QrCode className="h-4 w-4" />
                  </div>
                  <div className="text-xl font-black text-blue-700 mt-1">
                    {formatCurrency(accounts.qr?.netBalance || 0)}
                  </div>
                  <div className="text-[11px] text-blue-800/80 mt-1.5 space-y-0.5">
                    <div>Apertura: {formatCurrency(accounts.qr?.openings || 0)}</div>
                    <div>+Entradas: {formatCurrency(accounts.qr?.grossIn || 0)}</div>
                    <div>-Salidas: {formatCurrency(accounts.qr?.grossOut || 0)}</div>
                  </div>
                </div>

                <div className="rounded-lg border border-purple-200 bg-purple-50/50 p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-purple-800 uppercase">
                    <span>Banco</span>
                    <Landmark className="h-4 w-4" />
                  </div>
                  <div className="text-xl font-black text-purple-700 mt-1">
                    {formatCurrency(accounts.transfer?.netBalance || 0)}
                  </div>
                  <div className="text-[11px] text-purple-800/80 mt-1.5 space-y-0.5">
                    <div>Apertura: {formatCurrency(accounts.transfer?.openings || 0)}</div>
                    <div>+Entradas: {formatCurrency(accounts.transfer?.grossIn || 0)}</div>
                    <div>-Salidas: {formatCurrency(accounts.transfer?.grossOut || 0)}</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <Link href="/accounts-receivable">
                  <div className="rounded-lg border p-3 hover:bg-slate-50 transition-colors cursor-pointer">
                    <div className="text-xs text-muted-foreground">Por Cobrar (Clientes CXC)</div>
                    <div className="text-lg font-bold text-emerald-700">
                      {formatCurrency(wc.accountsReceivablePending || 0)}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {wc.accountsReceivableCount || 0} cuenta(s) pendiente(s)
                    </div>
                  </div>
                </Link>
                <Link href="/accounts-payable">
                  <div className="rounded-lg border p-3 hover:bg-slate-50 transition-colors cursor-pointer">
                    <div className="text-xs text-muted-foreground">Por Pagar (Proveedores CXP)</div>
                    <div className="text-lg font-bold text-rose-700">
                      {formatCurrency(wc.accountsPayablePending || 0)}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {wc.accountsPayableCount || 0} deuda(s) pendiente(s)
                    </div>
                  </div>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Fila 3: Inventario & Capital Inmovilizado + Pedidos Logística */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-7">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Boxes className="h-5 w-5 text-blue-600" />
                    Inventario y Capital en Mercadería
                  </CardTitle>
                  <CardDescription>
                    Inversión en materias primas/insumos y valor potencial de venta en tienda
                  </CardDescription>
                </div>
                <Link href="/inventory">
                  <Button variant="outline" size="sm">Ver Inventario</Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-lg bg-slate-50 border p-3">
                  <div className="text-xs text-muted-foreground">Materias Primas e Insumos</div>
                  <div className="text-lg font-black text-slate-900 mt-0.5">
                    {formatCurrency(invHealth.rawMaterialsCostValue || 0)}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {invHealth.rawMaterialsCount || 0} ítem(s) al costo
                  </div>
                </div>
                <div className="rounded-lg bg-emerald-50/60 border border-emerald-200 p-3">
                  <div className="text-xs text-emerald-800">Stock Listo p/ Venta</div>
                  <div className="text-lg font-black text-emerald-700 mt-0.5">
                    {formatCurrency(invHealth.finishedGoodsSaleValue || 0)}
                  </div>
                  <div className="text-[11px] text-emerald-700/80">
                    {invHealth.finishedGoodsUnits || 0} unidad(es) en tienda
                  </div>
                </div>
                <div className="rounded-lg bg-amber-50/60 border border-amber-200 p-3">
                  <div className="text-xs text-amber-800">Alertas de Stock</div>
                  <div className="text-lg font-black text-amber-700 mt-0.5">
                    {invHealth.lowStockCount || 0} productos
                  </div>
                  <div className="text-[11px] text-amber-800/80">
                    {invHealth.outOfStockCount || 0} agotado(s) (stock 0)
                  </div>
                </div>
              </div>

              {(invHealth.criticalItems || []).length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-amber-800">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Productos Críticos por Reponer / Producir
                    </span>
                    <Link href="/purchases" className="text-blue-600 hover:underline normal-case">
                      Ir a Compras →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(invHealth.criticalItems || []).map((item: any) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-md border px-3 py-2 text-xs bg-white"
                      >
                        <span className="font-medium truncate pr-2">{item.name}</span>
                        <Badge
                          variant="outline"
                          className={
                            item.stock <= 0
                              ? "bg-rose-50 text-rose-700 border-rose-200 shrink-0"
                              : "bg-amber-50 text-amber-700 border-amber-200 shrink-0"
                          }
                        >
                          {item.stock} / mín {item.minStock} {item.unit}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Resumen de Pedidos + Últimos Movimientos */}
          <Card className="lg:col-span-5">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Truck className="h-5 w-5 text-blue-600" />
                  Operación de Pedidos
                </CardTitle>
                <Link href="/orders">
                  <Button variant="outline" size="sm">Gestionar</Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border p-3 border-l-4 border-l-slate-800">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Pedidos Totales</span>
                    <Package className="h-3.5 w-3.5" />
                  </div>
                  <div className="text-2xl font-bold mt-1">{stats?.totalOrders || 0}</div>
                </div>
                <div className="rounded-lg border p-3 border-l-4 border-l-yellow-500">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Pendientes</span>
                    <AlertCircle className="h-3.5 w-3.5 text-yellow-500" />
                  </div>
                  <div className="text-2xl font-bold text-yellow-600 mt-1">{stats?.pendingOrders || 0}</div>
                </div>
                <div className="rounded-lg border p-3 border-l-4 border-l-blue-500">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>En Tránsito</span>
                    <Truck className="h-3.5 w-3.5 text-blue-500" />
                  </div>
                  <div className="text-2xl font-bold text-blue-600 mt-1">{stats?.inTransitOrders || 0}</div>
                </div>
                <div className="rounded-lg border p-3 border-l-4 border-l-green-500">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Entregados</span>
                    <TrendingUp className="h-3.5 w-3.5 text-green-500" />
                  </div>
                  <div className="text-2xl font-bold text-green-600 mt-1">{stats?.deliveredOrders || 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Fila 4: Últimos Movimientos Financieros (Trazabilidad inmediata) */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Receipt className="h-5 w-5 text-slate-700" />
                  Últimos Movimientos Financieros
                </CardTitle>
                <CardDescription>
                  Detalle exacto de cada ingreso (ventas, donaciones, aportes) y egreso (compras, gastos)
                </CardDescription>
              </div>
              <Link href="/finance">
                <Button variant="outline" size="sm">Ver Libro Completo →</Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                    <th className="text-left px-6 py-3 font-semibold">Fecha</th>
                    <th className="text-left px-6 py-3 font-semibold">Categoría / Origen</th>
                    <th className="text-left px-6 py-3 font-semibold">Clasificación</th>
                    <th className="text-left px-6 py-3 font-semibold">Detalle</th>
                    <th className="text-left px-6 py-3 font-semibold">Caja</th>
                    <th className="text-right px-6 py-3 font-semibold">Monto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentTx.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-muted-foreground">
                        No hay transacciones financieras registradas todavía.
                      </td>
                    </tr>
                  ) : (
                    recentTx.map((tx: any) => {
                      const isIncome = tx.type === "income";
                      return (
                        <tr key={tx.id} className="hover:bg-muted/30">
                          <td className="px-6 py-3 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(tx.createdAt).toLocaleString("es-BO")}
                          </td>
                          <td className="px-6 py-3 font-medium">
                            <span className="inline-flex items-center gap-1.5">
                              {isIncome ? (
                                <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <ArrowDownRight className="h-3.5 w-3.5 text-rose-600" />
                              )}
                              {CATEGORY_LABELS[tx.category] || tx.category}
                            </span>
                          </td>
                          <td className="px-6 py-3">
                            <Badge
                              variant="outline"
                              className={
                                tx.isOperating
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : "bg-violet-50 text-violet-700 border-violet-200"
                              }
                            >
                              {tx.isOperating ? "Operativo" : "No Operativo"}
                            </Badge>
                          </td>
                          <td className="px-6 py-3 text-xs text-muted-foreground">
                            {tx.notes || "—"}
                          </td>
                          <td className="px-6 py-3 text-xs">
                            {METHOD_LABELS[tx.paymentMethod] || tx.paymentMethod}
                          </td>
                          <td
                            className={`px-6 py-3 text-right font-mono font-bold ${
                              isIncome ? "text-emerald-700" : "text-rose-700"
                            }`}
                          >
                            {isIncome ? "+" : "-"}
                            {formatCurrency(tx.amount)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <RepurchaseSuggestions />

        {/* Tabla de pedidos del día */}
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <CardTitle>Pedidos del Día</CardTitle>
              <div className="flex items-center gap-3">
                <input
                  type="date"
                  value={tableDate}
                  onChange={(e) => setTableDate(e.target.value)}
                  className="border rounded-md px-3 py-1.5 text-sm bg-background"
                />
                {tableDate && (
                  <button
                    onClick={() => setTableDate("")}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    Ver todos
                  </button>
                )}
                <Link href="/orders">
                  <Button variant="outline" size="sm">Ver todos →</Button>
                </Link>
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pedido #</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Cliente</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Estado</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Pago</th>
                    <th className="text-right px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Total</th>
                    <th className="text-center px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {todayOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                        No hay pedidos para la fecha seleccionada
                      </td>
                    </tr>
                  ) : (
                    todayOrders.map((order: any) => (
                      <tr key={order.id} className="hover:bg-muted/30 transition-colors">
                        <td className="px-6 py-4">
                          <span className="font-bold text-sm">{order.orderNumber}</span>
                        </td>
                        <td className="px-6 py-4">
                          <div>
                            <p className="font-semibold text-sm">{getCustomerName(order)}</p>
                            {order.deliveryPersonName && (
                              <p className="text-xs text-muted-foreground mt-0.5">Rep: {order.deliveryPersonName}</p>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">{getStatusBadge(order.status)}</td>
                        <td className="px-6 py-4">{getPaymentBadge(order.paymentStatus)}</td>
                        <td className="px-6 py-4 text-right">
                          <span className="font-semibold text-sm">{formatCurrency(order.totalPrice)}</span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <Link href={`/order/${order.id}`}>
                            <Button variant="ghost" size="sm" className="text-blue-500 hover:text-blue-700 hover:bg-blue-50">
                              <Eye className="h-4 w-4" />
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {todayOrders.length > 0 && (
              <div className="px-6 py-3 border-t bg-muted/20 flex justify-between items-center text-sm text-muted-foreground">
                <span>{todayOrders.length} pedido(s) encontrado(s)</span>
                <span className="font-semibold text-foreground">
                  Total: {formatCurrency(todayOrders.reduce((s: number, o: any) => s + o.totalPrice, 0))}
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

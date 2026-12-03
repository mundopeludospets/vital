import { useState, useMemo } from "react";
import { trpc } from "../utils/trpc";
import { format, subDays, startOfMonth, startOfQuarter } from "date-fns";
import { es } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
} from "recharts";
import {
  TrendingUp,
  Users,
  Package,
  MapPin,
  Share2,
  Calendar,
  DollarSign,
  Info,
  Briefcase,
  ShoppingCart,
  Download,
  FileText,
  RefreshCw,
  LayoutDashboard,
  Award,
  Target,
  ArrowUpRight,
  ArrowDownRight,
  ChevronDown,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Scale,
  Wallet,
} from "lucide-react";
import { exportBusinessToPDF, exportBusinessToExcel } from "../lib/business-export";

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4"];

const formatCurrency = (val: number) => {
  return Number(val || 0).toFixed(2);
};

export default function BusinessAnalysis() {
  const [activeTab, setActiveTab] = useState<"overview" | "ranking" | "bcg" | "comparison">("overview");
  const [period, setPeriod] = useState<"today" | "7d" | "30d" | "month" | "quarter" | "year" | "all" | "custom">("all");
  const [sortBy, setSortBy] = useState<"revenue" | "units" | "margin" | "trend">("revenue");
  const [segmentFilter, setSegmentFilter] = useState<"all" | "retail" | "wholesale">("all");

  const [customDates, setCustomDates] = useState({
    start: format(subDays(new Date(), 30), "yyyy-MM-dd"),
    end: format(new Date(), "yyyy-MM-dd"),
  });

  const getDateRange = () => {
    const now = new Date();
    switch (period) {
      case "today":
        return { startDate: format(now, "yyyy-MM-dd"), endDate: format(now, "yyyy-MM-dd") };
      case "7d":
        return { startDate: format(subDays(now, 7), "yyyy-MM-dd"), endDate: format(now, "yyyy-MM-dd") };
      case "30d":
        return { startDate: format(subDays(now, 30), "yyyy-MM-dd"), endDate: format(now, "yyyy-MM-dd") };
      case "month":
        return { startDate: format(startOfMonth(now), "yyyy-MM-dd"), endDate: format(now, "yyyy-MM-dd") };
      case "quarter":
        return { startDate: format(startOfQuarter(now), "yyyy-MM-dd"), endDate: format(now, "yyyy-MM-dd") };
      case "year":
        return { startDate: format(new Date(now.getFullYear(), 0, 1), "yyyy-MM-dd"), endDate: format(now, "yyyy-MM-dd") };
      case "all":
        return { startDate: "2020-01-01", endDate: format(now, "yyyy-MM-dd") };
      case "custom":
        return { startDate: customDates.start, endDate: customDates.end };
      default:
        return { startDate: format(subDays(now, 30), "yyyy-MM-dd"), endDate: format(now, "yyyy-MM-dd") };
    }
  };

  const { startDate, endDate } = getDateRange();

  const { data, isLoading, error } = trpc.reports.getBusinessAnalysis.useQuery({
    startDate,
    endDate,
  });

  const sortedRanking = useMemo(() => {
    const baseRanking =
      segmentFilter === "retail"
        ? data?.retailRanking
        : segmentFilter === "wholesale"
          ? data?.wholesaleRanking
          : data?.productRanking;

    if (!baseRanking) return [];
    return [...baseRanking].sort((a, b) => {
      if (sortBy === "revenue") return b.revenue - a.revenue;
      if (sortBy === "units") return b.units - a.units;
      if (sortBy === "margin") return b.margin - a.margin;
      if (sortBy === "trend") return b.trend - a.trend;
      return 0;
    });
  }, [data, sortBy, segmentFilter]);

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 bg-gray-50/50 min-h-screen">
      {/* Header Interactivo */}
      <div className="flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
              Análisis <span className="text-green-600">Inteligente</span>
            </h1>
            <p className="text-gray-500 font-medium">
              Rentabilidad real, unit economics, canales de captación y estrategia de portafolio
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-white p-1 rounded-2xl border border-gray-200 shadow-sm">
            <TabButton active={activeTab === "overview"} onClick={() => setActiveTab("overview")} icon={<LayoutDashboard size={16} />} label="General" />
            <TabButton active={activeTab === "comparison"} onClick={() => setActiveTab("comparison")} icon={<Scale size={16} />} label="Rentabilidad y Segmentos" />
            <TabButton active={activeTab === "ranking"} onClick={() => setActiveTab("ranking")} icon={<Award size={16} />} label="Ranking" />
            <TabButton active={activeTab === "bcg"} onClick={() => setActiveTab("bcg")} icon={<Target size={16} />} label="Matriz BCG" />
          </div>
        </div>

        {/* Filtros Premium */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-3xl border border-gray-100 shadow-sm">
          <div className="flex flex-wrap items-center gap-4 md:gap-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Período:</span>
              <div className="flex flex-wrap items-center gap-1 bg-gray-50 p-1 rounded-xl border border-gray-100">
                <PeriodButton active={period === "today"} onClick={() => setPeriod("today")} label="Hoy" />
                <PeriodButton active={period === "7d"} onClick={() => setPeriod("7d")} label="7 Días" />
                <PeriodButton active={period === "month"} onClick={() => setPeriod("month")} label="Este Mes" />
                <PeriodButton active={period === "quarter"} onClick={() => setPeriod("quarter")} label="Trimestre" />
                <PeriodButton active={period === "year"} onClick={() => setPeriod("year")} label="Año" />
                <PeriodButton active={period === "all"} onClick={() => setPeriod("all")} label="Todo" />
                <PeriodButton active={period === "custom"} onClick={() => setPeriod("custom")} label="Personalizado" />
              </div>
            </div>

            {period === "custom" && (
              <div className="flex items-center gap-2 border-l border-gray-100 pl-4">
                <input
                  type="date"
                  value={customDates.start}
                  onChange={(e) => setCustomDates((prev) => ({ ...prev, start: e.target.value }))}
                  className="bg-gray-50 border border-gray-100 text-xs font-bold rounded-xl px-3 py-2 focus:ring-green-500 focus:border-green-500"
                />
                <span className="text-gray-400 font-bold text-xs">a</span>
                <input
                  type="date"
                  value={customDates.end}
                  onChange={(e) => setCustomDates((prev) => ({ ...prev, end: e.target.value }))}
                  className="bg-gray-50 border border-gray-100 text-xs font-bold rounded-xl px-3 py-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
            )}

            <div className="flex items-center gap-2 border-l border-gray-100 pl-4">
              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Segmento:</span>
              <div className="flex items-center gap-1 bg-gray-50 p-1 rounded-xl border border-gray-100">
                <PeriodButton active={segmentFilter === "all"} onClick={() => setSegmentFilter("all")} label="Todos" />
                <PeriodButton active={segmentFilter === "retail"} onClick={() => setSegmentFilter("retail")} label="Minoristas" />
                <PeriodButton active={segmentFilter === "wholesale"} onClick={() => setSegmentFilter("wholesale")} label="Mayoristas" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {activeTab === "ranking" && (
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Ordenar:</span>
                <div className="relative group">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="appearance-none bg-gray-50 border border-gray-100 text-gray-900 text-sm font-bold rounded-xl focus:ring-green-500 focus:border-green-500 block w-full pl-4 pr-10 py-2.5 cursor-pointer transition-all hover:bg-white"
                  >
                    <option value="revenue">Por Ingresos</option>
                    <option value="units">Por Unidades</option>
                    <option value="margin">Por Margen (%)</option>
                    <option value="trend">Por Tendencia</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none group-hover:text-green-600 transition-colors" size={16} />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={() => data && exportBusinessToPDF(data as any, `${startDate} a ${endDate}`)}
                disabled={isLoading || !data}
                className="flex items-center gap-2 px-4 py-2.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-xl font-bold text-sm transition-all disabled:opacity-50"
              >
                <FileText size={18} />
                <span className="hidden sm:inline">PDF</span>
              </button>
              <button
                onClick={() => data && exportBusinessToExcel(data as any, `Analisis_${startDate}_${endDate}`)}
                disabled={isLoading || !data}
                className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white hover:bg-green-700 rounded-xl font-bold text-sm shadow-lg shadow-green-200 transition-all disabled:opacity-50"
              >
                <Download size={18} />
                <span className="hidden sm:inline">Excel</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center min-h-[400px] gap-4"
          >
            <div className="w-16 h-16 border-4 border-green-100 border-t-green-600 rounded-full animate-spin" />
            <p className="text-gray-400 font-bold animate-pulse">Procesando inteligencia de negocio...</p>
          </motion.div>
        ) : error ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-[40px] p-12 border-2 border-dashed border-red-200 text-center space-y-4"
          >
            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto text-red-400">
              <AlertTriangle size={40} />
            </div>
            <h3 className="text-xl font-bold text-gray-800">No se pudo cargar el análisis</h3>
            <p className="text-gray-500 max-w-md mx-auto text-sm">{error.message}</p>
          </motion.div>
        ) : !data ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-[40px] p-12 border-2 border-dashed border-gray-100 text-center space-y-4"
          >
            <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-gray-300">
              <TrendingUp size={40} />
            </div>
            <h3 className="text-xl font-bold text-gray-800">Sin datos en este periodo</h3>
            <p className="text-gray-500 max-w-sm mx-auto">Prueba seleccionando un rango de fechas más amplio o verifica tus ventas recientes.</p>
          </motion.div>
        ) : (
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {activeTab === "overview" && <OverviewContent data={data} segmentFilter={segmentFilter} />}
            {activeTab === "comparison" && <ComparisonContent data={data} />}
            {activeTab === "ranking" && <RankingContent ranking={sortedRanking} />}
            {activeTab === "bcg" && <BCGContent bcgData={data.bcgMatrix || []} />}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="pt-8 pb-4 text-center">
        <p className="text-gray-300 text-[10px] font-mono uppercase tracking-[0.3em]">
          Business Intelligence Engine v3.0 • Executive Financial & Segment Analysis
        </p>
      </div>
    </div>
  );
}

// --- Sub-componentes ---

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="h-[250px] flex flex-col items-center justify-center text-center text-gray-400 text-sm px-4">
      <Info size={28} className="mb-2 text-gray-300" />
      <p>{message}</p>
    </div>
  );
}

function OverviewContent({ data, segmentFilter }: { data: any; segmentFilter: string }) {
  const isRetail = segmentFilter === "retail";
  const isWholesale = segmentFilter === "wholesale";

  const revenue = isRetail
    ? data.summary.retailRevenue
    : isWholesale
      ? data.summary.wholesaleRevenue
      : data.summary.totalRevenue;

  const retailTx = data.segmentComparison?.[0]?.transactions || 0;
  const wholesaleTx = data.segmentComparison?.[1]?.transactions || 0;
  const transactions = isRetail
    ? retailTx
    : isWholesale
      ? wholesaleTx
      : data.summary.totalTransactions;
  const ticketPromedio = transactions > 0 ? revenue / transactions : 0;
  const insights = (data.insights || []) as { type: string; title: string; detail: string }[];

  return (
    <div className="space-y-8">
      {/* Diagnóstico Estratégico Automático */}
      {insights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {insights.slice(0, 3).map((ins, i) => {
            const style =
              ins.type === "warning"
                ? "bg-amber-50/80 border-amber-200 text-amber-900"
                : ins.type === "success"
                  ? "bg-emerald-50/80 border-emerald-200 text-emerald-900"
                  : "bg-blue-50/80 border-blue-200 text-blue-900";
            const Icon =
              ins.type === "warning"
                ? AlertTriangle
                : ins.type === "success"
                  ? CheckCircle2
                  : Lightbulb;
            return (
              <div key={i} className={`rounded-3xl border p-5 space-y-1.5 ${style}`}>
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Icon size={16} className="shrink-0" />
                  <span>{ins.title}</span>
                </div>
                <p className="text-xs opacity-85 leading-relaxed">{ins.detail}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Metric Cards - Row 1: Financiero & Unit Economics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Ventas Operativas"
          value={`Bs. ${formatCurrency(revenue / 100)}`}
          icon={<DollarSign size={24} />}
          color="emerald"
          footer={`${data.summary.totalUnitsSold || 0} uds. vendidas • ${segmentFilter === "all" ? "Total periodo" : segmentFilter}`}
        />
        <MetricCard
          title="Utilidad Bruta"
          value={`Bs. ${formatCurrency((data.summary.grossProfit || 0) / 100)}`}
          icon={<TrendingUp size={24} />}
          color="blue"
          footer={`Margen bruto: ${data.summary.grossMarginPct ?? 0}% (Ventas - COGS)`}
        />
        <MetricCard
          title="Compras e Insumos"
          value={`Bs. ${formatCurrency((data.summary.totalPurchases || 0) / 100)}`}
          icon={<Package size={24} />}
          color="purple"
          footer={`${data.summary.purchaseCount || 0} compra(s) • Gastos op: Bs. ${formatCurrency((data.summary.operatingExpensesOnly || 0) / 100)}`}
        />
        <MetricCard
          title="Ticket Promedio"
          value={`Bs. ${formatCurrency(ticketPromedio / 100)}`}
          icon={<Award size={24} />}
          color="orange"
          footer={`Retención: ${data.summary.retentionRate}% • ${transactions} ops.`}
        />
      </div>

      {/* Metric Cards - Row 2: Operación & Clientes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard
          title="Pedidos (Delivery)"
          value={data.summary.totalDeliveries}
          icon={<Package size={24} />}
          color="emerald"
          footer="Pedidos entregados y cobrados"
        />
        <MetricCard
          title="Ventas Directas (POS)"
          value={data.summary.totalSales}
          icon={<Briefcase size={24} />}
          color="blue"
          footer="Realizadas en tienda física"
        />
        <MetricCard
          title="Clientes Activos"
          value={data.summary.totalCustomers}
          icon={<Users size={24} />}
          color="purple"
          footer={`${data.summary.newCustomers} nuevo(s) • ${data.summary.returningCustomers} recurrente(s)`}
        />
        <MetricCard
          title="Flujo Neto (Ventas - Egresos)"
          value={`Bs. ${formatCurrency((data.summary.netIncome || 0) / 100)}`}
          icon={<Wallet size={24} />}
          color={(data.summary.netIncome || 0) >= 0 ? "emerald" : "orange"}
          footer={`Capital no op./donaciones: Bs. ${formatCurrency((data.summary.nonOperatingIncomes || 0) / 100)}`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ChartCard title="Tendencia de Ventas Diarias" description="Facturación (Bs.) y operaciones por día" icon={<Calendar className="text-emerald-500" />}>
          {data.deliveriesData?.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={data.deliveriesData}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis
                  dataKey="date"
                  fontSize={11}
                  tickFormatter={(str) => {
                    const d = new Date(`${str}T12:00:00`);
                    return Number.isNaN(d.getTime()) ? str : format(d, "dd MMM", { locale: es });
                  }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis fontSize={11} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value: any, name: string) =>
                    name === "revenue" ? [`Bs. ${formatCurrency(Number(value))}`, "Ingresos"] : [value, "Operaciones"]
                  }
                  contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.05)" }}
                />
                <Area type="monotone" dataKey="revenue" name="revenue" stroke="#10b981" strokeWidth={3} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Aún no hay ventas o pedidos entregados en este período." />
          )}
        </ChartCard>

        <ChartCard title="Rendimiento por Canal de Adquisición" description="Ingresos (Bs.) generados por cada canal" icon={<Share2 className="text-blue-500" />}>
          {data.channelsData?.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data.channelsData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="name" fontSize={11} axisLine={false} tickLine={false} />
                <YAxis fontSize={11} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(val: any, name: string) =>
                    name === "Ingresos (Bs.)" ? `Bs. ${formatCurrency(Number(val))}` : val
                  }
                  contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.05)" }}
                />
                <Legend verticalAlign="top" align="right" iconType="circle" />
                <Bar dataKey="revenue" name="Ingresos (Bs.)" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="value" name="Operaciones" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Sin operaciones registradas por canal." />
          )}
        </ChartCard>
      </div>

      {/* Row 2 de Gráficos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <ChartCard title="Métodos de Pago" description="Distribución de cobros en Bs." icon={<DollarSign className="text-orange-500" />}>
          {data.paymentMethods?.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={data.paymentMethods}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {data.paymentMethods.map((_: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => `Bs. ${formatCurrency(val)}`} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Sin cobros registrados en este período." />
          )}
        </ChartCard>

        <ChartCard title="Retención de Clientes" description="Nuevos vs Recurrentes" icon={<RefreshCw className="text-purple-500" />}>
          {data.customerRetention?.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={data.customerRetention}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {data.customerRetention.map((_: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Sin historial de clientes en este período." />
          )}
        </ChartCard>

        <ChartCard title="Zonas de Entrega Rentables" description="Facturación (Bs.) por zona" icon={<MapPin className="text-red-500" />}>
          {data.zonesData?.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={data.zonesData}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="revenue"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {data.zonesData.map((_: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: number) => `Bs. ${formatCurrency(val)}`} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Sin entregas por zona en este período." />
          )}
        </ChartCard>
      </div>

      {/* Top 10 Clientes */}
      <ChartCard title="Top 10 Clientes" description="Clientes con mayor valor de compra en el período" icon={<Users className="text-indigo-500" />}>
        {data.topCustomers?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-50">
                <tr>
                  <th className="pb-4">Cliente</th>
                  <th className="pb-4 text-center">Tipo</th>
                  <th className="pb-4 text-center">Órdenes</th>
                  <th className="pb-4 text-right">Total Bs.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.topCustomers.map((customer: any, i: number) => (
                  <tr key={i} className="group hover:bg-gray-50/50 transition-colors">
                    <td className="py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center font-bold text-xs text-gray-500">
                          {i + 1}
                        </div>
                        <span className="font-bold text-gray-900">{customer.name}</span>
                      </div>
                    </td>
                    <td className="py-4 text-center">
                      <span
                        className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${
                          customer.type === "wholesale" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {customer.type === "wholesale" ? "Mayorista" : "Minorista"}
                      </span>
                    </td>
                    <td className="py-4 text-center font-bold text-gray-600">{customer.count}</td>
                    <td className="py-4 text-right font-black text-green-600">
                      Bs. {Number(customer.value).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyChartState message="No hay compras de clientes registradas en este período." />
        )}
      </ChartCard>
    </div>
  );
}

function ComparisonContent({ data }: { data: any }) {
  const s = data.summary || {};
  const hasSegments = (s.retailRevenue || 0) + (s.wholesaleRevenue || 0) > 0;

  return (
    <div className="space-y-8">
      {/* Estado de Resultados Gerencial + Capital de Trabajo */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ChartCard
          title="Estado de Resultados Gerencial (P&L)"
          description="Separación entre rentabilidad comercial e inversión/financiamiento"
          icon={<Scale className="text-emerald-600" />}
        >
          <div className="space-y-3 text-sm">
            <PLRow label="(+) Ventas Operativas (POS + Delivery)" amount={s.totalRevenue || 0} bold color="text-emerald-700" />
            <PLRow label="(-) Costo de Productos Vendidos (COGS)" amount={-(s.totalCOGS || 0)} />
            <PLRow
              label="(=) Utilidad Bruta Comercial"
              amount={s.grossProfit || 0}
              bold
              highlight
              badge={`${s.grossMarginPct ?? 0}% margen`}
            />
            <PLRow label="(-) Gastos Operativos (Ads, Viáticos, Otros)" amount={-(s.operatingExpensesOnly || 0)} />
            <PLRow
              label="(=) Utilidad Operativa (EBITDA)"
              amount={s.operatingProfit || 0}
              bold
              color={(s.operatingProfit || 0) >= 0 ? "text-blue-700" : "text-amber-700"}
            />
            <div className="pt-3 mt-3 border-t border-dashed space-y-2">
              <PLRow label="Inversión en Compras de Insumos/Stock" amount={-(s.totalPurchases || 0)} />
              <PLRow label="Ingresos No Operativos (Donaciones / Capital)" amount={s.nonOperatingIncomes || 0} color="text-violet-700" />
            </div>
          </div>
        </ChartCard>

        <ChartCard
          title="Salud Patrimonial y Capital de Trabajo"
          description="Recursos inmovilizados en almacén y saldos por cobrar/pagar"
          icon={<Wallet className="text-blue-600" />}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl border p-4 bg-slate-50/70">
              <p className="text-xs font-bold text-gray-500 uppercase">Capital en Insumos (Costo)</p>
              <p className="text-2xl font-black text-gray-900 mt-1">
                Bs. {formatCurrency((s.inventoryCostValue || 0) / 100)}
              </p>
              <p className="text-[11px] text-gray-400 mt-1">Materia prima y envases disponibles</p>
            </div>
            <div className="rounded-2xl border p-4 bg-emerald-50/60 border-emerald-100">
              <p className="text-xs font-bold text-emerald-800 uppercase">Stock Listo p/ Venta</p>
              <p className="text-2xl font-black text-emerald-700 mt-1">
                Bs. {formatCurrency((s.inventorySalePotential || 0) / 100)}
              </p>
              <p className="text-[11px] text-emerald-700/80 mt-1">Potencial de caja en producto terminado</p>
            </div>
            <div className="rounded-2xl border p-4 bg-blue-50/50 border-blue-100">
              <p className="text-xs font-bold text-blue-800 uppercase">Cuentas por Cobrar (CXC)</p>
              <p className="text-2xl font-black text-blue-700 mt-1">
                Bs. {formatCurrency((s.accountsReceivablePending || 0) / 100)}
              </p>
              <p className="text-[11px] text-blue-700/80 mt-1">Créditos otorgados a clientes</p>
            </div>
            <div className="rounded-2xl border p-4 bg-rose-50/50 border-rose-100">
              <p className="text-xs font-bold text-rose-800 uppercase">Cuentas por Pagar (CXP)</p>
              <p className="text-2xl font-black text-rose-700 mt-1">
                Bs. {formatCurrency((s.accountsPayablePending || 0) / 100)}
              </p>
              <p className="text-[11px] text-rose-700/80 mt-1">Deudas pendientes con proveedores</p>
            </div>
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ChartCard title="Ingresos por Segmento" description="Comparativa de facturación Minoristas vs Mayoristas" icon={<DollarSign className="text-emerald-500" />}>
          {hasSegments ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={[
                    { name: "Minoristas", value: (s.retailRevenue || 0) / 100 },
                    { name: "Mayoristas", value: (s.wholesaleRevenue || 0) / 100 },
                  ].filter((d) => d.value > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={8}
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  <Cell fill="#3b82f6" />
                  <Cell fill="#f59e0b" />
                </Pie>
                <Tooltip formatter={(val: number) => `Bs. ${formatCurrency(val)}`} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Sin facturación por segmento en este período." />
          )}
        </ChartCard>

        <ChartCard title="Métricas Comparativas" description="Volumen y transacciones por grupo" icon={<TrendingUp className="text-blue-500" />}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data.segmentComparison || []}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="segment" fontSize={11} axisLine={false} tickLine={false} />
              <YAxis fontSize={11} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.05)" }} />
              <Legend verticalAlign="top" align="right" iconType="circle" />
              <Bar dataKey="transactions" name="Transacciones" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="units" name="Unidades Vendidas" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Canales por Segmento + Egresos por Categoría */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ChartCard title="Canales por Segmento" description="Origen de clientes minoristas vs mayoristas" icon={<Share2 className="text-blue-500" />}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={Object.entries(data.segmentedChannels?.retail || {}).map(([name, val]) => ({
                name: name.charAt(0).toUpperCase() + name.slice(1),
                retail: val,
                wholesale: (data.segmentedChannels?.wholesale as any)?.[name] || 0,
              }))}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="name" fontSize={11} axisLine={false} tickLine={false} />
              <YAxis fontSize={11} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: "16px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.05)" }} />
              <Legend verticalAlign="top" align="right" iconType="circle" />
              <Bar dataKey="retail" name="Minoristas" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="wholesale" name="Mayoristas" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Estructura de Egresos y Compras" description="En qué se está yendo el efectivo" icon={<ShoppingCart className="text-rose-500" />}>
          {data.expensesByCategory?.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.expensesByCategory} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0f0f0" />
                <XAxis type="number" fontSize={11} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" width={140} fontSize={11} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val: number) => `Bs. ${formatCurrency(val)}`} />
                <Bar dataKey="value" name="Monto (Bs.)" fill="#ef4444" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartState message="Sin egresos o compras registrados en este período." />
          )}
        </ChartCard>
      </div>
    </div>
  );
}

function PLRow({
  label,
  amount,
  bold,
  highlight,
  badge,
  color,
}: {
  label: string;
  amount: number;
  bold?: boolean;
  highlight?: boolean;
  badge?: string;
  color?: string;
}) {
  return (
    <div
      className={`flex items-center justify-between px-3 py-2 rounded-xl ${
        highlight ? "bg-emerald-50/70 border border-emerald-100" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        <span className={bold ? "font-bold text-gray-900" : "text-gray-600"}>{label}</span>
        {badge && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
            {badge}
          </span>
        )}
      </div>
      <span className={`font-mono ${bold ? "font-black" : "font-semibold"} ${color || "text-gray-900"}`}>
        {amount < 0 ? "-" : ""}Bs. {formatCurrency(Math.abs(amount) / 100)}
      </span>
    </div>
  );
}

function RankingContent({ ranking }: { ranking: any[] }) {
  if (!ranking || ranking.length === 0) {
    return (
      <div className="bg-white rounded-[40px] p-12 border-2 border-dashed border-gray-100 text-center space-y-3">
        <Award size={40} className="mx-auto text-gray-300" />
        <h3 className="text-lg font-bold text-gray-800">Sin productos vendidos en este período</h3>
        <p className="text-sm text-gray-500">El ranking se genera automáticamente conforme registras ventas o entregas.</p>
      </div>
    );
  }

  const maxRevenue = Math.max(...ranking.map((r) => Number(r.revenue || 0)), 1);

  return (
    <div className="space-y-6">
      {ranking.map((item, index) => (
        <motion.div
          key={`${item.id}-${index}`}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: index * 0.05 }}
          className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm hover:shadow-md transition-all group relative overflow-hidden"
        >
          {index === 0 && (
            <div className="absolute top-0 right-0 bg-green-100 text-green-700 px-4 py-1.5 rounded-bl-2xl text-[10px] font-black uppercase tracking-widest">
              Líder en Ingresos
            </div>
          )}

          <div className="flex flex-col md:flex-row md:items-center gap-6">
            <div className="flex items-center gap-4 min-w-[200px]">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xl ${
                  index === 0 ? "bg-green-600 text-white" : "bg-gray-100 text-gray-400"
                }`}
              >
                {index + 1}
              </div>
              <div>
                <h3 className="font-extrabold text-gray-900 group-hover:text-green-600 transition-colors">{item.name}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className={`flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      item.trend >= 0 ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
                    }`}
                  >
                    {item.trend >= 0 ? <ArrowUpRight size={10} className="mr-1" /> : <ArrowDownRight size={10} className="mr-1" />}
                    {Math.abs(item.trend)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4">
              <RankingStat label="Ingresos" value={`Bs. ${formatCurrency(item.revenue)}`} color="green" />
              <RankingStat label="Unidades" value={item.units} color="blue" />
              <RankingStat label="Margen" value={`${item.margin}%`} color="orange" />
              <RankingStat label="Previo" value={item.prevUnits} color="gray" />
            </div>

            <div className="w-full md:w-48 h-2 bg-gray-100 rounded-full overflow-hidden mt-4 md:mt-0">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, (Number(item.revenue || 0) / maxRevenue) * 100)}%` }}
                className={`h-full ${index === 0 ? "bg-green-600" : index === 1 ? "bg-blue-500" : "bg-orange-400"}`}
              />
            </div>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

function BCGContent({ bcgData }: { bcgData: any[] }) {
  if (!bcgData || bcgData.length === 0) {
    return (
      <div className="bg-white rounded-[40px] p-12 border-2 border-dashed border-gray-100 text-center space-y-3">
        <Target size={40} className="mx-auto text-gray-300" />
        <h3 className="text-lg font-bold text-gray-800">Matriz BCG sin productos aún</h3>
        <p className="text-sm text-gray-500">Se requieren productos vendidos en el período para posicionarlos en Estrellas, Vacas, Interrogantes o Perros.</p>
      </div>
    );
  }

  const maxUnits = Math.max(...bcgData.map((d) => d.units), 1);
  const maxTrend = Math.max(...bcgData.map((d) => Math.abs(d.trend)), 10);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 bg-white rounded-[40px] p-8 border border-gray-100 shadow-sm overflow-hidden relative">
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
          <div className="w-full h-px bg-gray-900" />
          <div className="h-full w-px bg-gray-900" />
        </div>

        <div className="absolute top-10 left-10 text-[10px] font-black text-gray-300 uppercase tracking-widest">Interrogantes</div>
        <div className="absolute top-10 right-10 text-[10px] font-black text-gray-300 uppercase tracking-widest text-right">Estrellas</div>
        <div className="absolute bottom-10 left-10 text-[10px] font-black text-gray-300 uppercase tracking-widest">Perros</div>
        <div className="absolute bottom-10 right-10 text-[10px] font-black text-gray-300 uppercase tracking-widest text-right">Vacas</div>

        <ResponsiveContainer width="100%" height={500}>
          <ScatterChart margin={{ top: 40, right: 40, bottom: 40, left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              type="number"
              dataKey="units"
              name="Volumen"
              unit=" un."
              domain={[0, Math.ceil(maxUnits * 1.2)]}
              label={{ value: "Volumen de Ventas (Unidades)", position: "bottom", offset: 0, fontSize: 10, fontWeight: "bold", fill: "#94a8b8" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="number"
              dataKey="trend"
              name="Crecimiento"
              unit="%"
              domain={[-maxTrend, maxTrend]}
              label={{ value: "Crecimiento de Ventas (%)", angle: -90, position: "left", fontSize: 10, fontWeight: "bold", fill: "#94a8b8" }}
              axisLine={false}
              tickLine={false}
            />
            <ZAxis type="number" dataKey="revenue" range={[120, 2000]} name="Ingresos" />
            <Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const point = payload[0].payload;
                  return (
                    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xl space-y-2">
                      <p className="font-black text-gray-900">{point.name}</p>
                      <div className="text-xs space-y-1">
                        <p className="flex justify-between gap-4"><span>Volumen:</span> <span className="font-bold">{point.units} un.</span></p>
                        <p className="flex justify-between gap-4"><span>Tendencia:</span> <span className={`font-bold ${point.trend >= 0 ? "text-green-600" : "text-red-600"}`}>{point.trend}%</span></p>
                        <p className="flex justify-between gap-4"><span>Ingresos:</span> <span className="font-bold">Bs. {formatCurrency(point.revenue)}</span></p>
                        <div className="mt-2 pt-2 border-t border-gray-50">
                          <span className="px-2 py-0.5 rounded-full bg-gray-900 text-white text-[8px] font-black uppercase">Cuadrante {point.quadrant}</span>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <ReferenceLine x={maxUnits / 2} stroke="#cbd5e1" strokeWidth={2} />
            <ReferenceLine y={0} stroke="#cbd5e1" strokeWidth={2} />
            <Scatter name="Productos" data={bcgData} fill="#10b981">
              {bcgData.map((entry: any, index: number) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.quadrant === "Estrella" ? "#10b981" : entry.quadrant === "Vaca" ? "#3b82f6" : entry.quadrant === "Interrogante" ? "#f59e0b" : "#ef4444"}
                />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-6">
        <BCGInfoCard title="Estrellas" color="green" description="Alta participación y crecimiento. Requieren inversión para mantener su liderazgo." />
        <BCGInfoCard title="Vacas" color="blue" description="Líderes en mercados maduros. Generan el flujo de caja necesario para financiar otros." />
        <BCGInfoCard title="Interrogantes" color="orange" description="Productos nuevos en crecimiento. Potencial de ser estrellas o desaparecer." />
        <BCGInfoCard title="Perros" color="red" description="Baja rentabilidad y poco crecimiento. Evaluar descontinuación o reposicionamiento." />
      </div>
    </div>
  );
}

// --- Helpers UI ---

function TabButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
        active ? "bg-green-600 text-white shadow-md shadow-green-200" : "text-gray-500 hover:bg-gray-50"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function PeriodButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all ${
        active ? "bg-white text-green-600 shadow-sm" : "text-gray-400 hover:text-gray-600"
      }`}
    >
      {label}
    </button>
  );
}

function MetricCard({ title, value, icon, color, footer }: { title: string; value: string | number; icon: React.ReactNode; color: string; footer: string }) {
  const colors: any = {
    emerald: "bg-emerald-50 text-emerald-600",
    blue: "bg-blue-50 text-blue-600",
    orange: "bg-orange-50 text-orange-600",
    purple: "bg-purple-50 text-purple-600",
  };

  return (
    <div className="bg-white rounded-[32px] p-6 border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all">
      <div className="flex items-start justify-between">
        <div className={`p-3 rounded-2xl ${colors[color] || colors.emerald}`}>{icon}</div>
        <div className="text-right">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{title}</p>
          <h3 className="text-2xl font-black text-gray-900 mt-1">{value}</h3>
        </div>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-50 flex items-center gap-1.5 text-[10px] font-bold text-gray-400">
        <Info size={12} className="text-gray-300 shrink-0" />
        <span>{footer}</span>
      </div>
    </div>
  );
}

function ChartCard({ title, description, icon, children }: { title: string; description: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden">
      <div className="px-8 py-6 border-b border-gray-50 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
            {icon}
            {title}
          </h3>
          <p className="text-xs text-gray-400 font-bold mt-1">{description}</p>
        </div>
      </div>
      <div className="p-8">{children}</div>
    </div>
  );
}

function RankingStat({ label, value, color }: { label: string; value: string | number; color: string }) {
  const colors: any = {
    green: "text-green-600",
    blue: "text-blue-600",
    orange: "text-orange-600",
    gray: "text-gray-400",
  };
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-black text-gray-300 uppercase tracking-widest">{label}</p>
      <p className={`text-sm font-black ${colors[color] || "text-gray-900"}`}>{value}</p>
    </div>
  );
}

function BCGInfoCard({ title, color, description }: { title: string; color: string; description: string }) {
  const colors: any = {
    green: "bg-green-50 border-green-100 text-green-600",
    blue: "bg-blue-50 border-blue-100 text-blue-600",
    orange: "bg-orange-50 border-orange-100 text-orange-600",
    red: "bg-red-50 border-red-100 text-red-600",
  };
  return (
    <div className={`p-6 rounded-[32px] border ${colors[color]} space-y-2`}>
      <h4 className="font-black text-sm uppercase tracking-widest">{title}</h4>
      <p className="text-xs font-medium opacity-80 leading-relaxed">{description}</p>
    </div>
  );
}

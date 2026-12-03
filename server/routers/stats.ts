import { z } from "zod";
import { protectedProcedure, router } from "../_core/trpc";
import {
  getAllOrders,
  getAllInventory,
  getAllProducts,
  getFinancialTransactions,
  getAllCashOpenings,
  getAllSales,
  getAllPurchases,
  getAllAccountsReceivable,
  getAllAccountsPayable,
} from "../db";
import { TRPCError } from "@trpc/server";

const OPERATING_INCOME_CATEGORIES = new Set([
  "sale",
  "sale_local",
  "sale_delivery",
  "order_delivery",
  "ar_payment",
]);

const NON_OPERATING_INCOME_CATEGORIES = new Set([
  "donation",
  "loan",
  "gift",
  "other_income",
]);

const INTERNAL_TRANSFER_CATEGORIES = new Set([
  "transfer_between_registers",
  "transfer",
  "cash_opening",
]);

function isWithinPeriod(dateVal: any, period: "today" | "month" | "all"): boolean {
  if (period === "all") return true;
  if (!dateVal) return false;
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  if (period === "today") {
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  }
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

export const statsRouter = router({
  // Obtener estadísticas ejecutivas del dashboard
  getDashboardStats: protectedProcedure
    .input(
      z
        .object({
          period: z.enum(["today", "month", "all"]).optional(),
        })
        .optional()
    )
    .query(async ({ ctx, input }) => {
      if (ctx.user?.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const period = input?.period || "all";
      const branchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === branchId;

      const [
        rawOrders,
        rawInventory,
        products,
        transactions,
        rawCashOpenings,
        sales,
        purchases,
        rawAccountsReceivable,
        rawAccountsPayable,
      ] = await Promise.all([
        getAllOrders(),
        getAllInventory(),
        getAllProducts(),
        getFinancialTransactions(undefined, branchId),
        getAllCashOpenings(),
        getAllSales(branchId),
        getAllPurchases(branchId),
        getAllAccountsReceivable(),
        getAllAccountsPayable(),
      ]);

      const orders = (rawOrders as any[]).filter(belongsToBranch);
      const inventory = (rawInventory as any[]).filter(belongsToBranch);
      const cashOpenings = (rawCashOpenings as any[]).filter(belongsToBranch);
      const accountsReceivable = (rawAccountsReceivable as any[]).filter(belongsToBranch);
      const accountsPayable = (rawAccountsPayable as any[]).filter(belongsToBranch);

      // 1. Tesorería real por caja (siempre acumulada: aperturas + ingresos - egresos)
      const calcAccount = (method: "cash" | "qr" | "transfer") => {
        const matchMethod = (m: any) => m === method || (method === "cash" && !m);
        const openings = (cashOpenings as any[])
          .filter((o: any) => matchMethod(o.paymentMethod))
          .reduce((sum: number, o: any) => sum + Number(o.openingAmount || 0), 0);
        const grossIn = (transactions as any[])
          .filter((t: any) => t.type === "income" && matchMethod(t.paymentMethod))
          .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);
        const grossOut = (transactions as any[])
          .filter((t: any) => t.type === "expense" && matchMethod(t.paymentMethod))
          .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);

        return {
          openings,
          grossIn,
          grossOut,
          netBalance: openings + grossIn - grossOut,
        };
      };

      const cashAccounts = {
        cash: calcAccount("cash"),
        qr: calcAccount("qr"),
        transfer: calcAccount("transfer"),
      };
      const totalTreasuryBalance =
        cashAccounts.cash.netBalance +
        cashAccounts.qr.netBalance +
        cashAccounts.transfer.netBalance;

      // 2. Transacciones filtradas por período para análisis de ingresos/egresos
      const periodTransactions = (transactions as any[]).filter((t: any) =>
        isWithinPeriod(t.createdAt, period)
      );

      const sumByCategory = (type: "income" | "expense", categories: string[]) =>
        periodTransactions
          .filter((t: any) => t.type === type && categories.includes(t.category))
          .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);

      const salesLocal = sumByCategory("income", ["sale", "sale_local"]);
      const salesDelivery = sumByCategory("income", ["sale_delivery", "order_delivery"]);
      const creditCollections = sumByCategory("income", ["ar_payment"]);
      const salesCancellations = sumByCategory("expense", ["sale_cancellation"]);

      const grossOperatingSales = salesLocal + salesDelivery + creditCollections;
      const netOperatingRevenue = Math.max(0, grossOperatingSales - salesCancellations);

      const donations = sumByCategory("income", ["donation"]);
      const loans = sumByCategory("income", ["loan"]);
      const gifts = sumByCategory("income", ["gift"]);
      const otherIncome = periodTransactions
        .filter(
          (t: any) =>
            t.type === "income" &&
            !OPERATING_INCOME_CATEGORIES.has(t.category) &&
            !INTERNAL_TRANSFER_CATEGORIES.has(t.category) &&
            !["donation", "loan", "gift"].includes(t.category)
        )
        .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);

      const totalNonOperatingIncome = donations + loans + gifts + otherIncome;
      const totalInflows = netOperatingRevenue + totalNonOperatingIncome;

      const purchasesExpense = sumByCategory("expense", ["purchase"]);
      const apPayments = sumByCategory("expense", ["ap_payment"]);
      const operatingExpenses = periodTransactions
        .filter(
          (t: any) =>
            t.type === "expense" &&
            !["purchase", "ap_payment", "sale_cancellation"].includes(t.category) &&
            !INTERNAL_TRANSFER_CATEGORIES.has(t.category)
        )
        .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);

      const totalOutflows = purchasesExpense + operatingExpenses + apPayments;

      // 3. KPIs comerciales
      const periodSales = (sales as any[]).filter(
        (s: any) => s.status !== "cancelled" && isWithinPeriod(s.createdAt, period)
      );
      const periodDeliveredOrders = (orders as any[]).filter(
        (o: any) => o.status === "delivered" && isWithinPeriod(o.createdAt, period)
      );
      const salesCount = periodSales.length + periodDeliveredOrders.length;
      const periodPurchases = (purchases as any[]).filter((p: any) =>
        isWithinPeriod(p.createdAt, period)
      );

      // 4. Salud de Inventario y Capital Inmovilizado
      const stockMap = new Map<number, { quantity: number; minStock: number }>();
      for (const inv of inventory as any[]) {
        const prev = stockMap.get(inv.productId) || { quantity: 0, minStock: inv.minStock ?? 5 };
        stockMap.set(inv.productId, {
          quantity: prev.quantity + Number(inv.quantity || 0),
          minStock: Number(inv.minStock ?? prev.minStock ?? 5),
        });
      }

      let rawMaterialsCount = 0;
      let rawMaterialsCostValue = 0;
      let finishedGoodsCount = 0;
      let finishedGoodsUnits = 0;
      let finishedGoodsSaleValue = 0;
      let lowStockCount = 0;
      let outOfStockCount = 0;
      const criticalItems: Array<{
        id: number;
        name: string;
        category: string;
        stock: number;
        minStock: number;
        unit: string;
      }> = [];

      for (const p of products as any[]) {
        if (p.status === "inactive") continue;
        const st = stockMap.get(p.id) || { quantity: 0, minStock: 5 };
        const qty = st.quantity;
        const min = st.minStock;

        if (p.category === "raw_material" || p.category === "insumo" || p.category === "supplies") {
          rawMaterialsCount += 1;
          rawMaterialsCostValue += qty * Number(p.costPrice ?? p.price ?? 0);
        } else {
          finishedGoodsCount += 1;
          finishedGoodsUnits += qty;
          finishedGoodsSaleValue += qty * Number(p.salePrice ?? p.price ?? 0);
        }

        if (qty <= 0) {
          outOfStockCount += 1;
          lowStockCount += 1;
          criticalItems.push({
            id: p.id,
            name: p.name,
            category: p.category,
            stock: qty,
            minStock: min,
            unit: p.purchaseUnit || p.unit || "unid",
          });
        } else if (qty <= min) {
          lowStockCount += 1;
          criticalItems.push({
            id: p.id,
            name: p.name,
            category: p.category,
            stock: qty,
            minStock: min,
            unit: p.purchaseUnit || p.unit || "unid",
          });
        }
      }

      criticalItems.sort((a, b) => a.stock - b.stock);

      // 5. Cuentas por Cobrar / Pagar
      const pendingAR = (accountsReceivable as any[]).filter((r: any) => r.status !== "paid");
      const pendingAP = (accountsPayable as any[]).filter((p: any) => p.status !== "paid");

      // 6. Últimos movimientos financieros (para trazabilidad inmediata)
      const recentTransactions = [...(transactions as any[])]
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 8)
        .map((t: any) => ({
          id: t.id,
          type: t.type,
          category: t.category,
          amount: Number(t.amount || 0),
          paymentMethod: t.paymentMethod || "cash",
          notes: t.notes || "",
          createdAt: t.createdAt,
          isOperating:
            t.type === "income"
              ? OPERATING_INCOME_CATEGORIES.has(t.category)
              : !NON_OPERATING_INCOME_CATEGORIES.has(t.category) && !INTERNAL_TRANSFER_CATEGORIES.has(t.category),
        }));

      // Compatibilidad con campo legacy revenueByMethod (entradas brutas por método)
      const revenueByMethod = {
        cash: cashAccounts.cash.grossIn,
        qr: cashAccounts.qr.grossIn,
        transfer: cashAccounts.transfer.grossIn,
      };

      return {
        period,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o: any) => o.status === "pending").length,
        assignedOrders: orders.filter((o: any) => o.status === "assigned").length,
        inTransitOrders: orders.filter((o: any) => o.status === "in_transit").length,
        deliveredOrders: orders.filter((o: any) => o.status === "delivered").length,
        cancelledOrders: orders.filter((o: any) => o.status === "cancelled").length,
        totalRevenue: totalInflows,
        revenueByMethod,
        cashAccounts,
        totalTreasuryBalance,
        incomeBreakdown: {
          salesLocal,
          salesDelivery,
          creditCollections,
          salesCancellations,
          grossOperatingSales,
          netOperatingRevenue,
          donations,
          loans,
          gifts,
          otherIncome,
          totalNonOperatingIncome,
          totalInflows,
        },
        expenseBreakdown: {
          purchases: purchasesExpense,
          operatingExpenses,
          apPayments,
          totalOutflows,
        },
        kpis: {
          operatingResult: netOperatingRevenue - totalOutflows,
          netCashFlow: totalInflows - totalOutflows,
          salesCount,
          averageTicket: salesCount > 0 ? Math.round(netOperatingRevenue / salesCount) : 0,
          purchasesCount: periodPurchases.length,
          totalPurchasesAmount: periodPurchases.reduce(
            (sum: number, p: any) => sum + Number(p.totalAmount || 0),
            0
          ),
        },
        inventoryHealth: {
          rawMaterialsCount,
          rawMaterialsCostValue,
          finishedGoodsCount,
          finishedGoodsUnits,
          finishedGoodsSaleValue,
          lowStockCount,
          outOfStockCount,
          criticalItems: criticalItems.slice(0, 6),
        },
        workingCapital: {
          accountsReceivablePending: pendingAR.reduce((s: number, r: any) => s + Number(r.balance || 0), 0),
          accountsReceivableCount: pendingAR.length,
          accountsPayablePending: pendingAP.reduce((s: number, p: any) => s + Number(p.balance || 0), 0),
          accountsPayableCount: pendingAP.length,
        },
        recentTransactions,
        lowStockProducts: lowStockCount,
        totalProducts: products.length,
        totalInventoryValue: rawMaterialsCostValue + finishedGoodsSaleValue,
      };
    }),

  // Obtener estadísticas del repartidor
  getDeliveryStats: protectedProcedure.query(async ({ ctx }) => {
    if (ctx.user?.role !== "user") {
      throw new TRPCError({ code: "FORBIDDEN" });
    }

    const orders = await getAllOrders();
    const myOrders = orders.filter((o: any) => o.deliveryPersonId === ctx.user?.id);

    const stats = {
      totalAssigned: myOrders.length,
      pending: myOrders.filter((o: any) => o.status === "assigned").length,
      inTransit: myOrders.filter((o: any) => o.status === "in_transit").length,
      delivered: myOrders.filter((o: any) => o.status === "delivered").length,
      cancelled: myOrders.filter((o: any) => o.status === "cancelled").length,
    };

    return stats;
  }),
});

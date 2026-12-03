import { z } from "zod";
import { router, adminProcedure } from "../_core/trpc.js";
import {
  getDb,
  MOCK_CUSTOMERS,
  MOCK_OPERATIONAL_EXPENSES,
  MOCK_ORDERS,
  MOCK_ORDER_ITEMS,
  MOCK_PRODUCTS,
  MOCK_PURCHASES,
  MOCK_PURCHASE_ITEMS,
  MOCK_SUPPLIERS,
  MOCK_SALES,
  MOCK_SALE_ITEMS,
  MOCK_INVENTORY,
  MOCK_MOVEMENTS,
  MOCK_FINANCIAL_TRANSACTIONS,
  MOCK_CASH_CLOSURES,
  MOCK_USERS,
  MOCK_PAYMENTS,
  getFinancialTransactions,
  getAllInventory,
  getAllProducts,
  getAllAccountsReceivable,
  getAllAccountsPayable,
} from "../db.js";
import {
  orders,
  customers,
  products,
  inventory,
  inventoryMovements,
  sales,
  financialTransactions,
  cashClosures,
  users,
  operationalExpenses,
  purchases,
  orderItems,
  saleItems,
} from "../../drizzle/schema";
import { desc, eq, and, gte, lte, lt, sql, ne } from "drizzle-orm";

const parseStart = (d: string) => new Date(d.includes("T") ? d : `${d}T00:00:00`);
const parseEnd = (d: string) => new Date(d.includes("T") ? d : `${d}T23:59:59.999`);
const inDateBounds = (val: any, startDate?: string, endDate?: string) => {
  if (!startDate && !endDate) return true;
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return false;
  if (startDate && dt < parseStart(startDate)) return false;
  if (endDate && dt > parseEnd(endDate)) return false;
  return true;
};

export const reportsRouter = router({
  // Reporte de Pedidos
  ordersReport: adminProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      status: z.string().optional(),
      customerId: z.number().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        return [...MOCK_ORDERS]
          .filter((o: any) => {
            if (!inDateBounds(o.createdAt, input?.startDate, input?.endDate)) return false;
            if (input?.status && o.status !== input.status) return false;
            if (input?.customerId && o.customerId !== input.customerId) return false;
            return true;
          })
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((o: any) => ({
            ...o,
            customer: MOCK_CUSTOMERS.find((c: any) => c.id === o.customerId) || null,
            deliveryPerson: MOCK_USERS.find((u: any) => u.id === o.deliveryPersonId) || null,
            items: MOCK_ORDER_ITEMS.filter((i: any) => i.orderId === o.id).map((i: any) => ({
              ...i,
              product: MOCK_PRODUCTS.find((p: any) => p.id === i.productId) || null,
            })),
            payments: MOCK_PAYMENTS.filter((p: any) => p.orderId === o.id),
          }));
      }

      let conditions: any[] = [];

      if (input?.startDate) {
        conditions.push(gte(orders.createdAt, parseStart(input.startDate)));
      }
      if (input?.endDate) {
        conditions.push(lte(orders.createdAt, parseEnd(input.endDate)));
      }
      if (input?.status) {
        conditions.push(eq(orders.status, input.status as any));
      }
      if (input?.customerId) {
        conditions.push(eq(orders.customerId, input.customerId));
      }

      const result = await db.query.orders.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
          customer: true,
          deliveryPerson: true,
          items: {
            with: {
              product: true,
            },
          },
          payments: true,
        },
        orderBy: [desc(orders.createdAt)],
      });

      return result;
    }),

  // Reporte de Ventas
  salesReport: adminProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      paymentMethod: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        return [...MOCK_SALES]
          .filter((s: any) => {
            if (!inDateBounds(s.createdAt, input?.startDate, input?.endDate)) return false;
            if (input?.paymentMethod && s.paymentMethod !== input.paymentMethod) return false;
            return true;
          })
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((s: any) => ({
            ...s,
            customer: MOCK_CUSTOMERS.find((c: any) => c.id === s.customerId) || null,
            items: MOCK_SALE_ITEMS.filter((i: any) => i.saleId === s.id).map((i: any) => ({
              ...i,
              product: MOCK_PRODUCTS.find((p: any) => p.id === i.productId) || null,
            })),
          }));
      }

      let conditions: any[] = [];

      if (input?.startDate) {
        conditions.push(gte(sales.createdAt, parseStart(input.startDate)));
      }
      if (input?.endDate) {
        conditions.push(lte(sales.createdAt, parseEnd(input.endDate)));
      }
      if (input?.paymentMethod) {
        conditions.push(eq(sales.paymentMethod, input.paymentMethod as any));
      }

      const result = await db.query.sales.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
          customer: true,
          items: {
            with: {
              product: true,
            },
          },
        },
        orderBy: [desc(sales.createdAt)],
      });

      return result;
    }),

  // Reporte de Compras
  purchasesReport: adminProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        return [...MOCK_PURCHASES]
          .filter((p: any) => inDateBounds(p.orderDate || p.createdAt, input?.startDate, input?.endDate))
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((p: any) => {
            const supplier = MOCK_SUPPLIERS.find((s: any) => s.id === p.supplierId);
            const items = MOCK_PURCHASE_ITEMS.filter((i: any) => i.purchaseId === p.id).map((i: any) => ({
              ...i,
              productName: MOCK_PRODUCTS.find((pr: any) => pr.id === i.productId)?.name || `Producto #${i.productId}`,
            }));
            return {
              ...p,
              supplierName: supplier?.name || "Proveedor Desconocido",
              items,
            };
          });
      }

      let conditions: any[] = [];
      if (input?.startDate) conditions.push(gte(purchases.createdAt, parseStart(input.startDate)));
      if (input?.endDate) conditions.push(lte(purchases.createdAt, parseEnd(input.endDate)));

      const result = await db.query.purchases.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
          supplier: true,
          items: { with: { product: true } },
        },
        orderBy: [desc(purchases.createdAt)],
      });
      return result.map((p: any) => ({
        ...p,
        supplierName: p.supplier?.name || "Proveedor Desconocido",
      }));
    }),

  // Reporte de Inventario (productos con stock)
  inventoryReport: adminProcedure
    .input(z.object({
      category: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        const prods = MOCK_PRODUCTS.filter((p: any) =>
          p.status !== "inactive" && (!input?.category || p.category === input.category)
        );
        return {
          products: prods,
          inventory: MOCK_INVENTORY,
        };
      }

      let productConditions: any[] = [];
      if (input?.category) {
        productConditions.push(eq(products.category, input.category as any));
      }

      const allProducts = await db.query.products.findMany({
        where: productConditions.length > 0 ? and(...productConditions) : undefined,
      });

      const allInventory = await db.query.inventory.findMany();

      return {
        products: allProducts,
        inventory: allInventory,
      };
    }),

  // Reporte de Movimientos de Inventario
  inventoryMovementsReport: adminProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      productId: z.number().optional(),
      type: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        const movements = [...MOCK_MOVEMENTS]
          .filter((m: any) => {
            if (!inDateBounds(m.createdAt, input?.startDate, input?.endDate)) return false;
            if (input?.productId && m.productId !== input.productId) return false;
            if (input?.type && m.type !== input.type) return false;
            return true;
          })
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((m: any) => ({
            ...m,
            user: MOCK_USERS.find((u: any) => u.id === m.userId) || null,
          }));
        return {
          movements,
          products: MOCK_PRODUCTS,
        };
      }

      let conditions: any[] = [];

      if (input?.startDate) {
        conditions.push(gte(inventoryMovements.createdAt, parseStart(input.startDate)));
      }
      if (input?.endDate) {
        conditions.push(lte(inventoryMovements.createdAt, parseEnd(input.endDate)));
      }
      if (input?.productId) {
        conditions.push(eq(inventoryMovements.productId, input.productId));
      }
      if (input?.type) {
        conditions.push(eq(inventoryMovements.type, input.type as any));
      }

      const result = await db.query.inventoryMovements.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
          user: true,
        },
        orderBy: [desc(inventoryMovements.createdAt)],
      });

      const allProducts = await db.query.products.findMany();

      return {
        movements: result,
        products: allProducts,
      };
    }),

  // Reporte Financiero
  financeReport: adminProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      type: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        const transactions = [...MOCK_FINANCIAL_TRANSACTIONS]
          .filter((t: any) => {
            if (!inDateBounds(t.createdAt, input?.startDate, input?.endDate)) return false;
            if (input?.type && t.type !== input.type) return false;
            return true;
          })
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((t: any) => ({
            ...t,
            user: MOCK_USERS.find((u: any) => u.id === t.userId) || null,
          }));

        const closures = [...MOCK_CASH_CLOSURES]
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .slice(0, 30);

        return { transactions, closures };
      }

      let conditions: any[] = [];

      if (input?.startDate) {
        conditions.push(gte(financialTransactions.createdAt, parseStart(input.startDate)));
      }
      if (input?.endDate) {
        conditions.push(lte(financialTransactions.createdAt, parseEnd(input.endDate)));
      }
      if (input?.type) {
        conditions.push(eq(financialTransactions.type, input.type as any));
      }

      const transactions = await db.query.financialTransactions.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        with: {
          user: true,
        },
        orderBy: [desc(financialTransactions.createdAt)],
      });

      const closures = await db.query.cashClosures.findMany({
        orderBy: [desc(cashClosures.createdAt)],
        limit: 30,
      });

      return {
        transactions,
        closures,
      };
    }),

  // Reporte de Clientes
  customersReport: adminProcedure
    .input(z.object({
      zone: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        return [...MOCK_CUSTOMERS]
          .filter((c: any) => !input?.zone || c.zone === input.zone)
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .map((c: any) => ({
            ...c,
            zona: c.zona || c.zone,
          }));
      }

      let conditions: any[] = [];

      if (input?.zone) {
        conditions.push(eq(customers.zone, input.zone));
      }

      const result = await db.query.customers.findMany({
        where: conditions.length > 0 ? and(...conditions) : undefined,
        orderBy: [desc(customers.createdAt)],
      });

      return result;
    }),

  // Resumen para dashboard
  summary: adminProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;
      if (!db) {
        return {
          totalOrders: 0,
          ordersByStatus: [],
          salesTotal: 0,
          salesCount: 0,
          salesByPayment: [],
          lowStockProducts: 0,
          newCustomers: 0,
        };
      }

      let dateFilter: any = undefined;
      if (input?.startDate && input?.endDate) {
        dateFilter = and(
          gte(orders.createdAt, new Date(input.startDate)),
          lte(orders.createdAt, new Date(input.endDate + " 23:59:59"))
        );
      }

      // Total pedidos
      const totalOrdersResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(orders)
        .where(dateFilter);
      const totalOrders = totalOrdersResult[0]?.count || 0;

      // Pedidos por estado
      const ordersByStatus = await db
        .select({
          status: orders.status,
          count: sql<number>`count(*)`.mapWith(Number),
        })
        .from(orders)
        .where(dateFilter)
        .groupBy(orders.status);

      // Ventas del período
      const salesStartDate = input?.startDate || new Date(new Date().setDate(1)).toISOString();
      const salesEndDate = input?.endDate || new Date().toISOString();
      const dateFilterSales = and(
        gte(sales.createdAt, new Date(salesStartDate)),
        lte(sales.createdAt, new Date(salesEndDate + " 23:59:59"))
      );

      const totalSales = await db
        .select({
          total: sql<number>`coalesce(sum(${sales.total}), 0)`.mapWith(Number),
          count: sql<number>`count(*)`.mapWith(Number),
        })
        .from(sales)
        .where(and(eq(sales.status, "completed"), dateFilterSales));

      // Ventas por método de pago
      const salesByPayment = await db
        .select({
          method: sales.paymentMethod,
          total: sql<number>`coalesce(sum(${sales.total}), 0)`.mapWith(Number),
          count: sql<number>`count(*)`.mapWith(Number),
        })
        .from(sales)
        .where(and(eq(sales.status, "completed"), dateFilterSales))
        .groupBy(sales.paymentMethod);

      // Productos con stock bajo
      const lowStockProducts = await db
        .select({
          product: products,
          inventory: inventory,
        })
        .from(inventory)
        .innerJoin(products, eq(inventory.productId, products.id))
        .where(sql`${inventory.quantity} <= ${inventory.minStock}`);

      // Nuevos clientes
      const newCustomersResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(customers)
        .where(dateFilter);
      const newCustomers = newCustomersResult[0]?.count || 0;

      return {
        totalOrders,
        ordersByStatus,
        salesTotal: totalSales[0]?.total || 0,
        salesCount: totalSales[0]?.count || 0,
        salesByPayment,
        lowStockProducts: lowStockProducts.length,
        newCustomers,
      };
    }),

  // Análisis de Negocio
  getBusinessAnalysis: adminProcedure
    .input(
      z.object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      const activeBranchId = ctx.branchId || 1;
      const belongsToBranch = (row: any) => (row?.branchId || 1) === activeBranchId;

      let dateFilterOrders = undefined;
      let dateFilterSales = undefined;
      let dateFilterPurchases = undefined;
      
      let start: Date;
      let end: Date;

      if (input?.startDate && input?.endDate) {
        start = new Date(input.startDate.includes("T") ? input.startDate : `${input.startDate}T00:00:00`);
        end = new Date(input.endDate.includes("T") ? input.endDate : `${input.endDate}T23:59:59.999`);
      } else {
        // Default to last 30 days if no dates provided
        end = new Date();
        start = new Date();
        start.setDate(end.getDate() - 30);
      }

      dateFilterOrders = and(gte(orders.createdAt, start), lte(orders.createdAt, end));
      dateFilterSales = and(gte(sales.createdAt, start), lte(sales.createdAt, end));
      dateFilterPurchases = and(gte(purchases.orderDate, start), lte(purchases.orderDate, end));

      // 0. Calcular periodo previo para tendencias
      const duration = end.getTime() - start.getTime();
      const prevEnd = new Date(start.getTime() - 1);
      const prevStart = new Date(start.getTime() - duration);

      const prevDateFilterOrders = and(gte(orders.createdAt, prevStart), lte(orders.createdAt, prevEnd));
      const prevDateFilterSales = and(gte(sales.createdAt, prevStart), lte(sales.createdAt, prevEnd));

      const inRange = (value: any, from: Date, to: Date) => {
        const date = new Date(value);
        return !Number.isNaN(date.getTime()) && date >= from && date <= to;
      };

      const attachOrderRelations = (order: any) => ({
        ...order,
        customer: MOCK_CUSTOMERS.find((customer: any) => customer.id === order.customerId) || null,
        items: MOCK_ORDER_ITEMS
          .filter((item: any) => item.orderId === order.id)
          .map((item: any) => ({
            ...item,
            product: MOCK_PRODUCTS.find((product: any) => product.id === item.productId) || { id: item.productId, name: "Producto sin ficha", price: 0 },
          })),
      });

      const attachSaleRelations = (sale: any) => ({
        ...sale,
        customer: MOCK_CUSTOMERS.find((customer: any) => customer.id === sale.customerId) || null,
        items: MOCK_SALE_ITEMS
          .filter((item: any) => item.saleId === sale.id)
          .map((item: any) => ({
            ...item,
            product: MOCK_PRODUCTS.find((product: any) => product.id === item.productId) || { id: item.productId, name: "Producto sin ficha", price: 0 },
          })),
      });

      let deliveredOrders: any[] = [];
      let completedSales: any[] = [];
      let purchasesData: any[] = [];
      let prevDeliveredOrders: any[] = [];
      let prevCompletedSales: any[] = [];
      let expensesData: any[] = [];

      if (db) {
        // 1. Obtener datos del periodo actual
        deliveredOrders = await db.query.orders.findMany({
          where: and(eq(orders.status, "delivered"), dateFilterOrders),
          with: { items: { with: { product: true } }, customer: true }
        });

        completedSales = await db.query.sales.findMany({
          where: and(eq(sales.status, "completed"), dateFilterSales),
          with: { items: { with: { product: true } }, customer: true }
        });

        purchasesData = await db
          .select()
          .from(purchases)
          .where(and(ne(purchases.status, "cancelled"), dateFilterPurchases));

        // 2. Obtener datos del periodo previo para tendencias
        prevDeliveredOrders = await db.query.orders.findMany({
          where: and(eq(orders.status, "delivered"), prevDateFilterOrders),
          with: { items: { with: { product: true } } }
        });

        prevCompletedSales = await db.query.sales.findMany({
          where: and(eq(sales.status, "completed"), prevDateFilterSales),
          with: { items: { with: { product: true } } }
        });

        const dateFilterExpenses = and(gte(operationalExpenses.expenseDate, start), lte(operationalExpenses.expenseDate, end));
        expensesData = await db.query.operationalExpenses.findMany({
          where: and(eq(operationalExpenses.status, "paid"), dateFilterExpenses)
        });
      } else {
        deliveredOrders = MOCK_ORDERS
          .filter((order: any) => order.status === "delivered" && inRange(order.createdAt, start, end))
          .map(attachOrderRelations);

        completedSales = MOCK_SALES
          .filter((sale: any) => sale.status !== "cancelled" && inRange(sale.createdAt, start, end))
          .map(attachSaleRelations);

        purchasesData = MOCK_PURCHASES
          .filter((purchase: any) => purchase.status !== "cancelled" && inRange(purchase.orderDate || purchase.createdAt, start, end));

        prevDeliveredOrders = MOCK_ORDERS
          .filter((order: any) => order.status === "delivered" && inRange(order.createdAt, prevStart, prevEnd))
          .map(attachOrderRelations);

        prevCompletedSales = MOCK_SALES
          .filter((sale: any) => sale.status !== "cancelled" && inRange(sale.createdAt, prevStart, prevEnd))
          .map(attachSaleRelations);

        expensesData = MOCK_OPERATIONAL_EXPENSES
          .filter((expense: any) => expense.status === "paid" && inRange(expense.expenseDate || expense.createdAt, start, end));
      }

      // Aislamiento por sucursal activa
      deliveredOrders = deliveredOrders.filter(belongsToBranch);
      completedSales = completedSales.filter(belongsToBranch);
      purchasesData = purchasesData.filter(belongsToBranch);
      prevDeliveredOrders = prevDeliveredOrders.filter(belongsToBranch);
      prevCompletedSales = prevCompletedSales.filter(belongsToBranch);
      expensesData = expensesData.filter(belongsToBranch);

      // Evitar duplicados de IDs de órdenes procesadas en ventas
      const processedOrderIds = new Set(completedSales.map((s: any) => s.orderId).filter(Boolean));
      const prevProcessedOrderIds = new Set(prevCompletedSales.map((s: any) => s.orderId).filter(Boolean));
      
      // Métricas y Contadores
      const deliveriesByDay: Record<string, { count: number; revenue: number }> = {};
      const productStats: Record<number, { 
        name: string, 
        units: number, 
        revenue: number, 
        cost: number, 
        prevUnits: number,
        prevRevenue: number 
      }> = {};
      const retailStats: any = {};
      const wholesaleStats: any = {};
      
      const channelCounts: Record<string, number> = { facebook: 0, tiktok: 0, marketplace: 0, referral: 0, other: 0, local: 0 };
      const channelRevenue: Record<string, number> = { facebook: 0, tiktok: 0, marketplace: 0, referral: 0, other: 0, local: 0 };
      const segmentedChannels: Record<string, Record<string, number>> = {
        retail: { facebook: 0, tiktok: 0, marketplace: 0, referral: 0, other: 0, local: 0 },
        wholesale: { facebook: 0, tiktok: 0, marketplace: 0, referral: 0, other: 0, local: 0 }
      };

      const zoneCounts: Record<string, number> = {};
      const zoneRevenue: Record<string, number> = {};
      const genderCounts: Record<string, number> = { male: 0, female: 0, other: 0 };
      const paymentCounts: Record<string, number> = { cash: 0, qr: 0, transfer: 0 };
      const customerSales: Record<string, { name: string, value: number, count: number, type: string }> = {};
      const expenseCounts: Record<string, number> = {};
      
      const segmentMetrics = {
        retail: { revenue: 0, cost: 0, transactions: 0, units: 0 },
        wholesale: { revenue: 0, cost: 0, transactions: 0, units: 0 }
      };

      let operatingExpensesOnly = 0;
      let totalExpenses = 0;
      let totalPurchases = 0;
      let purchaseCount = 0;
      let totalRevenue = 0;
      let totalCOGS = 0;
      let totalTransactions = 0;
      let totalUnitsSold = 0;

      // Gastos operativos registrados
      expensesData.forEach((exp: any) => {
        const amt = Number(exp.amount || 0);
        operatingExpensesOnly += amt;
        totalExpenses += amt;
        expenseCounts[exp.category || "gasto_operativo"] = (expenseCounts[exp.category || "gasto_operativo"] || 0) + amt;
      });

      // Compras de insumos / mercadería
      purchasesData.forEach((purchase: any) => {
        const amount = Number(purchase.totalAmount || 0);
        totalPurchases += amount;
        totalExpenses += amount;
        purchaseCount++;
      });

      if (totalPurchases > 0) {
        expenseCounts.purchases = (expenseCounts.purchases || 0) + totalPurchases;
      }

      // Función helper para procesar productos
      const processItems = (items: any[], isCurrent: boolean, segment?: string) => {
        items.forEach(item => {
          const pId = item.product?.id || item.productId || 0;
          const pName = item.product?.name || item.productName || `Producto #${pId}`;
          if (!productStats[pId]) {
            productStats[pId] = { 
              name: pName, 
              units: 0, 
              revenue: 0, 
              cost: 0, 
              prevUnits: 0, 
              prevRevenue: 0 
            };
          }
          const qty = Number(item.quantity || 0);
          const rev = Number(item.price || item.finalUnitPrice || 0) * qty;
          const cost = Number(item.product?.price || 0) * qty;

          if (isCurrent) {
            productStats[pId].units += qty;
            productStats[pId].revenue += rev;
            productStats[pId].cost += cost;
            totalCOGS += cost;
            totalUnitsSold += qty;
            if (segment && (segment === "retail" || segment === "wholesale")) {
              segmentMetrics[segment].units += qty;
              segmentMetrics[segment].cost += cost;
              const segStats = segment === "retail" ? retailStats : wholesaleStats;
              if (!segStats[pId]) {
                segStats[pId] = { name: pName, units: 0, revenue: 0, cost: 0, prevUnits: 0, prevRevenue: 0 };
              }
              segStats[pId].units += qty;
              segStats[pId].revenue += rev;
              segStats[pId].cost += cost;
            }
          } else {
            productStats[pId].prevUnits += qty;
            productStats[pId].prevRevenue += rev;
          }
        });
      };

      const recordChannel = (rawChannel: string | null | undefined, segment: "retail" | "wholesale", amount: number) => {
        const ch = (rawChannel || "other").toLowerCase();
        const key = ["facebook", "tiktok", "marketplace", "referral", "local"].includes(ch) ? ch : "other";
        channelCounts[key] = (channelCounts[key] || 0) + 1;
        channelRevenue[key] = (channelRevenue[key] || 0) + amount;
        segmentedChannels[segment][key] = (segmentedChannels[segment][key] || 0) + 1;
      };

      // Procesar Periodo Actual: Ventas Directas / POS
      completedSales.forEach((sale: any) => {
        const segment = (sale.customer?.customerType === "wholesale" ? "wholesale" : "retail") as "retail" | "wholesale";
        const saleTotal = Number(sale.total || 0);
        totalRevenue += saleTotal;
        totalTransactions++;
        segmentMetrics[segment].revenue += saleTotal;
        segmentMetrics[segment].transactions++;

        const date = new Date(sale.createdAt).toISOString().split("T")[0];
        if (!deliveriesByDay[date]) deliveriesByDay[date] = { count: 0, revenue: 0 };
        deliveriesByDay[date].count += 1;
        deliveriesByDay[date].revenue += saleTotal;

        const method = sale.paymentMethod || "cash";
        paymentCounts[method] = (paymentCounts[method] || 0) + saleTotal;
        processItems(sale.items || [], true, segment);

        if (sale.customer) {
          const cId = sale.customer.id.toString();
          if (!customerSales[cId]) customerSales[cId] = { name: sale.customer.name, value: 0, count: 0, type: segment };
          customerSales[cId].value += saleTotal;
          customerSales[cId].count += 1;

          recordChannel(sale.customer.sourceChannel || "local", segment, saleTotal);

          if (sale.customer.zone) {
            zoneCounts[sale.customer.zone] = (zoneCounts[sale.customer.zone] || 0) + 1;
            zoneRevenue[sale.customer.zone] = (zoneRevenue[sale.customer.zone] || 0) + saleTotal;
          }
          const g = (sale.customer.gender || "").toLowerCase();
          if (g.includes("m") || g.includes("v") || g.includes("h")) genderCounts.male++;
          else if (g.includes("f") || g.includes("w")) genderCounts.female++;
          else genderCounts.other++;
        } else {
          recordChannel("local", "retail", saleTotal);
        }
      });

      // Procesar Periodo Actual: Pedidos Delivery Entregados
      deliveredOrders.forEach((order: any) => {
        if (processedOrderIds.has(order.id)) return;
        const segment = (order.customer?.customerType === "wholesale" ? "wholesale" : "retail") as "retail" | "wholesale";
        totalTransactions++;
        segmentMetrics[segment].transactions++;

        const itemsSum = (order.items || []).reduce((sum: number, i: any) => sum + Number(i.price || 0) * Number(i.quantity || 0), 0);
        const amount = Number(order.totalPrice || itemsSum || 0);
        totalRevenue += amount;
        segmentMetrics[segment].revenue += amount;

        const dateSource = order.deliveredAt || order.deliveryDate || order.createdAt;
        const date = String(dateSource).includes("T") ? String(dateSource).split("T")[0] : String(dateSource).slice(0, 10);
        if (!deliveriesByDay[date]) deliveriesByDay[date] = { count: 0, revenue: 0 };
        deliveriesByDay[date].count += 1;
        deliveriesByDay[date].revenue += amount;

        const method = order.paymentMethod || "cash";
        paymentCounts[method] = (paymentCounts[method] || 0) + amount;

        processItems(order.items || [], true, segment);

        const orderChannel = order.sourceChannel || order.customer?.sourceChannel || "other";
        recordChannel(orderChannel, segment, amount);

        const orderZone = order.zone || order.customer?.zone;
        if (orderZone) {
          zoneCounts[orderZone] = (zoneCounts[orderZone] || 0) + 1;
          zoneRevenue[orderZone] = (zoneRevenue[orderZone] || 0) + amount;
        }

        if (order.customer) {
          const cId = order.customer.id.toString();
          if (!customerSales[cId]) customerSales[cId] = { name: order.customer.name, value: 0, count: 0, type: segment };
          customerSales[cId].value += amount;
          customerSales[cId].count += 1;

          const g = (order.customer.gender || "").toLowerCase();
          if (g.includes("m") || g.includes("v") || g.includes("h")) genderCounts.male++;
          else if (g.includes("f") || g.includes("w")) genderCounts.female++;
          else genderCounts.other++;
        } else {
          genderCounts.other++;
        }
      });

      // Procesar Periodo Previo (solo para tendencias de productos)
      prevCompletedSales.forEach((sale: any) => processItems(sale.items || [], false));
      prevDeliveredOrders.forEach((order: any) => {
        if (!prevProcessedOrderIds.has(order.id)) processItems(order.items || [], false);
      });

      // Retención (soporte completo DB y Modo Demo)
      const customerTransactionCount: Record<number, number> = {};
      completedSales.forEach((s: any) => s.customer?.id && (customerTransactionCount[s.customer.id] = (customerTransactionCount[s.customer.id] || 0) + 1));
      deliveredOrders.forEach((o: any) => o.customer?.id && (customerTransactionCount[o.customer.id] = (customerTransactionCount[o.customer.id] || 0) + 1));
      const customerIdsInPeriod = new Set<number>(Object.keys(customerTransactionCount).map(Number));
      let newCustomers = 0;
      let returningCustomers = 0;

      for (const customerId of Array.from(customerIdsInPeriod)) {
        if (customerTransactionCount[customerId] >= 2) {
          returningCustomers++;
          continue;
        }
        if (db) {
          const priorOrder = await db.query.orders.findFirst({
            where: and(eq(orders.customerId, customerId), lt(orders.createdAt, start))
          });
          const priorSale = !priorOrder ? await db.query.sales.findFirst({
            where: and(eq(sales.customerId, customerId), lt(sales.createdAt, start))
          }) : null;
          if (priorOrder || priorSale) returningCustomers++;
          else newCustomers++;
        } else {
          const hasPriorOrder = MOCK_ORDERS.some(
            (o: any) => o.customerId === customerId && o.status === "delivered" && new Date(o.createdAt) < start
          );
          const hasPriorSale = !hasPriorOrder && MOCK_SALES.some(
            (s: any) => s.customerId === customerId && s.status !== "cancelled" && new Date(s.createdAt) < start
          );
          if (hasPriorOrder || hasPriorSale) returningCustomers++;
          else newCustomers++;
        }
      }

      // Ranking de Productos Mejorado (Segmentado)
      const getRankingFromStats = (stats: any) => {
        return Object.entries(stats)
          .map(([id, s]: [any, any]) => {
            const revenue = s.revenue / 100;
            const prevRevenue = s.prevRevenue / 100;
            const cost = s.cost / 100;
            const margin = revenue > 0 ? ((revenue - cost) / revenue) * 100 : 0;
            const trend = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : revenue > 0 ? 100 : 0;

            return {
              id: Number(id),
              name: s.name,
              units: s.units,
              revenue,
              cost,
              margin: Math.round(margin),
              trend: Math.round(trend),
              prevUnits: s.prevUnits
            };
          })
          .sort((a: any, b: any) => b.revenue - a.revenue);
      };

      const productRanking = getRankingFromStats(productStats);
      const retailRanking = getRankingFromStats(retailStats);
      const wholesaleRanking = getRankingFromStats(wholesaleStats);

      // Formatear para Recharts
      const deliveriesData = Object.entries(deliveriesByDay)
        .map(([date, d]) => ({ date, count: d.count, revenue: d.revenue / 100 }))
        .sort((a, b) => a.date.localeCompare(b.date));

      const topFlavors = productRanking.slice(0, 10).map(p => ({ name: p.name, quantity: p.units }));

      const customerDemographics = [
        { name: "Varones", value: genderCounts.male },
        { name: "Mujeres", value: genderCounts.female },
        { name: "No especificado", value: genderCounts.other },
      ].filter(v => v.value > 0);

      const channelLabels: Record<string, string> = {
        facebook: "Facebook",
        tiktok: "TikTok",
        marketplace: "Marketplace",
        referral: "Referidos",
        local: "Tienda / POS",
        other: "Otros",
      };

      const channelsData = Object.entries(channelCounts)
        .map(([key, value]) => ({
          key,
          name: channelLabels[key] || key,
          value,
          revenue: (channelRevenue[key] || 0) / 100,
          avgTicket: value > 0 ? ((channelRevenue[key] || 0) / 100) / value : 0,
          sharePct: totalRevenue > 0 ? Math.round(((channelRevenue[key] || 0) / totalRevenue) * 100) : 0,
        }))
        .filter(v => v.value > 0)
        .sort((a, b) => b.revenue - a.revenue);

      const zonesData = Object.entries(zoneCounts)
        .map(([name, value]) => ({ name, value, revenue: (zoneRevenue[name] || 0) / 100 }))
        .sort((a, b) => b.revenue - a.revenue || b.value - a.value)
        .slice(0, 8);

      const paymentMethods = Object.entries(paymentCounts)
        .map(([name, value]) => ({ 
          name: name === "cash" ? "Efectivo" : name === "qr" ? "QR" : "Transferencia", 
          value: value / 100 
        }))
        .filter(v => v.value > 0);

      const topCustomers = Object.values(customerSales)
        .sort((a, b) => b.value - a.value)
        .slice(0, 10)
        .map(c => ({ name: c.name, value: c.value / 100, count: c.count, type: c.type }));

      const expensesByCategory = Object.entries(expenseCounts)
        .map(([name, value]) => ({ 
          name: name === "purchases" ? "Compras Insumos / Mercadería" : name.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '), 
          value: value / 100 
        }))
        .sort((a, b) => b.value - a.value);

      const customerRetention = [
        { name: "Clientes Nuevos", value: newCustomers },
        { name: "Clientes Recurrentes", value: returningCustomers },
      ].filter(v => v.value > 0);

      // Datos para la Matriz BCG
      const bcgMatrix = productRanking.map(p => ({
        name: p.name,
        units: p.units,
        trend: p.trend,
        revenue: p.revenue,
        quadrant: p.units > (productRanking[0]?.units / 3) 
          ? (p.trend > 0 ? "Estrella" : "Vaca")
          : (p.trend > 0 ? "Interrogante" : "Perro")
      }));

      // Comparativa por Segmento
      const segmentComparison = [
        {
          segment: "Minoristas",
          revenue: segmentMetrics.retail.revenue / 100,
          transactions: segmentMetrics.retail.transactions,
          units: segmentMetrics.retail.units,
          avgTicket: segmentMetrics.retail.transactions > 0 ? (segmentMetrics.retail.revenue / 100) / segmentMetrics.retail.transactions : 0,
        },
        {
          segment: "Mayoristas",
          revenue: segmentMetrics.wholesale.revenue / 100,
          transactions: segmentMetrics.wholesale.transactions,
          units: segmentMetrics.wholesale.units,
          avgTicket: segmentMetrics.wholesale.transactions > 0 ? (segmentMetrics.wholesale.revenue / 100) / segmentMetrics.wholesale.transactions : 0,
        }
      ];

      // Contexto adicional financiero y de inventario (para KPIs de administración empresarial)
      const [allTransactions, allInventory, allProducts, pendingAR, pendingAP] = await Promise.all([
        getFinancialTransactions(),
        getAllInventory(),
        getAllProducts(),
        getAllAccountsReceivable(),
        getAllAccountsPayable(),
      ]);

      const periodNonOpIncomes = (allTransactions as any[])
        .filter((t: any) =>
          t.type === "income" &&
          ["donation", "loan", "gift", "other_income"].includes(t.category) &&
          inRange(t.createdAt, start, end)
        )
        .reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);

      const invMap = new Map<number, number>();
      for (const inv of allInventory as any[]) {
        invMap.set(inv.productId, (invMap.get(inv.productId) || 0) + Number(inv.quantity || 0));
      }

      let inventoryCostValue = 0;
      let inventorySalePotential = 0;
      for (const p of allProducts as any[]) {
        if (p.status === "inactive") continue;
        const qty = invMap.get(p.id) || 0;
        if (p.category === "raw_material" || p.category === "insumo" || p.category === "supplies") {
          inventoryCostValue += qty * Number(p.costPrice ?? p.price ?? 0);
        } else {
          inventorySalePotential += qty * Number(p.salePrice ?? p.price ?? 0);
        }
      }

      const grossProfit = totalRevenue - totalCOGS;
      const grossMarginPct = totalRevenue > 0 ? Math.round((grossProfit / totalRevenue) * 100) : 0;
      const operatingProfit = grossProfit - operatingExpensesOnly;
      const operatingMarginPct = totalRevenue > 0 ? Math.round((operatingProfit / totalRevenue) * 100) : 0;

      // Diagnóstico estratégico automático
      const insights: { type: "warning" | "success" | "info"; title: string; detail: string }[] = [];

      if (totalTransactions === 0) {
        insights.push({
          type: "info",
          title: "Sin operaciones comerciales en este período",
          detail: "Registra ventas en POS o entrega pedidos para activar los indicadores de margen, retención y canales.",
        });
      } else {
        if (totalPurchases > totalRevenue) {
          const gap = (totalPurchases - totalRevenue) / 100;
          insights.push({
            type: "warning",
            title: "Inversión en compras superior a las ventas del período",
            detail: `Llevas Bs. ${(totalPurchases / 100).toFixed(2)} en compras frente a Bs. ${(totalRevenue / 100).toFixed(2)} en ventas. Faltan Bs. ${gap.toFixed(2)} para recuperar la inversión en insumos del período.`,
          });
        } else {
          insights.push({
            type: "success",
            title: "Cobertura positiva de compras",
            detail: `Tus ventas superan las compras del período por Bs. ${((totalRevenue - totalPurchases) / 100).toFixed(2)}.`,
          });
        }

        if (totalCOGS === 0 && totalRevenue > 0) {
          insights.push({
            type: "info",
            title: "Registra el costo de producción/compra en tus productos",
            detail: "Tus productos vendidos figuran con costo Bs. 0.00. Asignar un costo unitario te dará el Margen Bruto real por sabor.",
          });
        }

        if (channelsData.length > 0) {
          const topCh = channelsData[0];
          insights.push({
            type: "success",
            title: `Canal líder: ${topCh.name} (${topCh.sharePct}% de los ingresos)`,
            detail: `Generó Bs. ${topCh.revenue.toFixed(2)} en ${topCh.value} operación(es) con ticket promedio de Bs. ${topCh.avgTicket.toFixed(2)}.`,
          });
        }

        if (inventorySalePotential > 0) {
          insights.push({
            type: "info",
            title: "Potencial de caja en inventario terminado",
            detail: `Tienes Bs. ${(inventorySalePotential / 100).toFixed(2)} en producto terminado listo para vender en tienda/delivery.`,
          });
        }

        const lowMarginProducts = (allProducts as any[])
          .filter((p: any) => p.status !== "inactive" && p.category !== "raw_material" && p.category !== "insumo" && p.category !== "supplies")
          .map((p: any) => {
            const cost = Number(p.price || 0);
            const sale = Number(p.salePrice || 0);
            if (cost <= 0 || sale <= 0) return null;
            const marginPct = ((sale - cost) / sale) * 100;
            return marginPct < 25 ? { name: p.name, marginPct: Math.round(marginPct) } : null;
          })
          .filter(Boolean) as { name: string; marginPct: number }[];

        if (lowMarginProducts.length > 0) {
          insights.push({
            type: "warning",
            title: `Alerta de erosión de margen (<25%) en ${lowMarginProducts.length} producto(s)`,
            detail: `Revisa costos o PVP de: ${lowMarginProducts.slice(0, 3).map((x) => `${x.name} (${x.marginPct}%)`).join(", ")}.`,
          });
        }
      }

      return {
        deliveriesData,
        topFlavors,
        productRanking,
        retailRanking,
        wholesaleRanking,
        bcgMatrix,
        customerDemographics,
        channelsData,
        segmentedChannels,
        zonesData,
        paymentMethods,
        topCustomers,
        expensesByCategory,
        customerRetention,
        segmentComparison,
        insights,
        summary: {
          totalTransactions,
          totalDeliveries: deliveredOrders.length,
          totalSales: completedSales.length,
          totalUnitsSold,
          totalRevenue,
          totalCOGS,
          grossProfit,
          grossMarginPct,
          operatingExpensesOnly,
          operatingProfit,
          operatingMarginPct,
          totalExpenses,
          totalPurchases,
          purchaseCount,
          nonOperatingIncomes: periodNonOpIncomes,
          netIncome: totalRevenue - totalExpenses,
          avgOrderValue: totalTransactions > 0 ? totalRevenue / totalTransactions : 0,
          activeZones: zonesData.length,
          totalCustomers: customerIdsInPeriod.size,
          newCustomers,
          returningCustomers,
          retentionRate: customerIdsInPeriod.size > 0 ? Math.round((returningCustomers / customerIdsInPeriod.size) * 100) : 0,
          retailRevenue: segmentMetrics.retail.revenue,
          wholesaleRevenue: segmentMetrics.wholesale.revenue,
          inventoryCostValue,
          inventorySalePotential,
          accountsReceivablePending: (pendingAR as any[]).filter((r: any) => r.status !== "paid").reduce((s: number, r: any) => s + Number(r.balance || 0), 0),
          accountsPayablePending: (pendingAP as any[]).filter((p: any) => p.status !== "paid").reduce((s: number, p: any) => s + Number(p.balance || 0), 0),
        }
      };
    }),
});

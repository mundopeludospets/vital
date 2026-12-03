import { z } from "zod";
import mysql from "mysql2/promise";
import { router, protectedProcedure } from "../_core/trpc.js";
import { TRPCError } from "@trpc/server";
import {
  getDb,
  syncMocksToDisk,
  MOCK_USERS,
  MOCK_CUSTOMERS,
  MOCK_PRODUCTS,
  MOCK_INVENTORY,
  MOCK_ORDERS,
  MOCK_ORDER_ITEMS,
  MOCK_PAYMENTS,
  MOCK_MOVEMENTS,
  MOCK_SUPPLIERS,
  MOCK_PURCHASES,
  MOCK_PURCHASE_ITEMS,
  MOCK_ACCOUNTS_PAYABLE,
  MOCK_DELIVERY_EXPENSES,
  MOCK_OPERATIONAL_EXPENSES,
  MOCK_FINANCIAL_TRANSACTIONS,
  MOCK_CASH_CLOSURES,
  MOCK_CASH_OPENINGS,
  MOCK_SALES,
  MOCK_SALE_ITEMS,
  MOCK_QUOTATIONS,
  MOCK_QUOTATION_ITEMS,
  MOCK_DELIVERY_EXTRA_LOAD,
  MOCK_PRODUCTION_BATCHES,
  MOCK_PRODUCTION_OUTPUTS,
  MOCK_PRODUCTION_INPUTS,
  MOCK_PRODUCTION_INVENTORY,
  MOCK_INVENTORY_TRANSFERS,
  MOCK_INVENTORY_TRANSFER_ITEMS,
  MOCK_ACCOUNTS_RECEIVABLE,
  MOCK_CREDIT_PAYMENTS,
  MOCK_BRANCHES,
  MOCK_STORE_SETTINGS,
  MOCK_KEFIR_STORAGE,
  MOCK_PRODUCT_RECIPES,
  clearAllData,
} from "../db.js";
import {
  branches,
  users,
  customers,
  suppliers,
  products,
  inventory,
  orders,
  orderItems,
  payments,
  sales,
  saleItems,
  purchases,
  purchaseItems,
  inventoryMovements,
  financialTransactions,
  cashClosures,
  cashOpenings,
  accountsReceivable,
  creditPayments,
  accountsPayable,
  deliveryExpenses,
  operationalExpenses,
  quotations,
  quotationItems,
  deliveryExtraLoad,
  storeSettings,
  productionBatches,
  productionOutputs,
  productionInputs,
  productionInventory,
  inventoryTransfers,
  inventoryTransferItems,
} from "../../drizzle/schema.js";

// Helper para normalizar fechas en formato YYYY-MM-DD
function toDateKey(val: any): string | null {
  if (!val) return null;
  try {
    if (typeof val === "string") {
      const clean = val.includes("T") ? val.split("T")[0] : val;
      if (/^\d{4}-\d{2}-\d{2}/.test(clean)) return clean.slice(0, 10);
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toISOString().split("T")[0];
    }
  } catch {}
  return null;
}

// Verifica si una fecha cae en el rango [startDate, endDate]
function isDateInRange(val: any, startDate?: string, endDate?: string): boolean {
  if (!startDate && !endDate) return true;
  const key = toDateKey(val);
  if (!key) return true; // Si no tiene fecha, lo incluimos por seguridad
  if (startDate && key < startDate) return false;
  if (endDate && key > endDate) return false;
  return true;
}

const MYSQL_BACKUP_TABLES: { key: string; table: string }[] = [
  { key: "branches", table: "branches" },
  { key: "users", table: "users" },
  { key: "customers", table: "customers" },
  { key: "suppliers", table: "suppliers" },
  { key: "products", table: "products" },
  { key: "productRecipes", table: "product_recipes" },
  { key: "inventory", table: "inventory" },
  { key: "storeSettings", table: "store_settings" },
  { key: "orders", table: "orders" },
  { key: "orderItems", table: "orderItems" },
  { key: "sales", table: "sales" },
  { key: "saleItems", table: "saleItems" },
  { key: "purchases", table: "purchases" },
  { key: "purchaseItems", table: "purchaseItems" },
  { key: "inventoryMovements", table: "inventoryMovements" },
  { key: "financialTransactions", table: "financialTransactions" },
  { key: "cashClosures", table: "cash_closures" },
  { key: "cashOpenings", table: "cash_openings" },
  { key: "accountsReceivable", table: "accountsReceivable" },
  { key: "accountsPayable", table: "accountsPayable" },
  { key: "creditPayments", table: "creditPayments" },
  { key: "deliveryExpenses", table: "deliveryExpenses" },
  { key: "operationalExpenses", table: "operationalExpenses" },
  { key: "quotations", table: "quotations" },
  { key: "quotationItems", table: "quotationItems" },
  { key: "productionBatches", table: "production_batches" },
  { key: "productionOutputs", table: "production_outputs" },
  { key: "productionInputs", table: "production_inputs" },
  { key: "productionInventory", table: "production_inventory" },
  { key: "inventoryTransfers", table: "inventory_transfers" },
  { key: "inventoryTransferItems", table: "inventory_transfer_items" },
  { key: "deliveryExtraLoad", table: "delivery_extra_load" },
];

function formatMysqlColumnValue(val: any, colType: string): any {
  if (val === undefined) return null;
  if (val === null) return null;
  const t = colType.toLowerCase();
  if (t.includes("timestamp") || t.includes("datetime")) {
    const d = new Date(val);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 19).replace("T", " ");
    }
    return null;
  }
  if (typeof val === "object" && !(val instanceof Date)) {
    return JSON.stringify(val);
  }
  return val;
}

export const backupRouter = router({
  // 1. Exportar datos (Completo o por Rango de Fechas)
  exportData: protectedProcedure
    .input(
      z.object({
        mode: z.enum(["full", "date_range"]).default("full"),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user?.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Solo administradores pueden descargar copias de seguridad",
        });
      }

      const db = await getDb();
      const isDateRange = input.mode === "date_range" && (input.startDate || input.endDate);

      let data: Record<string, any[]> = {};

      if (db) {
        // Modo Base de Datos MySQL (Producción)
        const [
          allBranches,
          allUsers,
          allCustomers,
          allSuppliers,
          allProducts,
          allInventory,
          allStoreSettings,
          allOrders,
          allOrderItems,
          allSales,
          allSaleItems,
          allPurchases,
          allPurchaseItems,
          allMovements,
          allFinances,
          allClosures,
          allOpenings,
          allReceivables,
          allCredits,
          allPayables,
          allDelivExpenses,
          allOpExpenses,
          allQuotations,
          allQuotationItems,
          allProductionBatches,
          allProductionOutputs,
          allProductionInputs,
          allProductionInventory,
          allInventoryTransfers,
          allInventoryTransferItems,
          allDeliveryExtraLoad,
        ] = await Promise.all([
          db.select().from(branches),
          db.select().from(users),
          db.select().from(customers),
          db.select().from(suppliers),
          db.select().from(products),
          db.select().from(inventory),
          db.select().from(storeSettings),
          db.select().from(orders),
          db.select().from(orderItems),
          db.select().from(sales),
          db.select().from(saleItems),
          db.select().from(purchases),
          db.select().from(purchaseItems),
          db.select().from(inventoryMovements),
          db.select().from(financialTransactions),
          db.select().from(cashClosures),
          db.select().from(cashOpenings),
          db.select().from(accountsReceivable),
          db.select().from(creditPayments),
          db.select().from(accountsPayable),
          db.select().from(deliveryExpenses),
          db.select().from(operationalExpenses),
          db.select().from(quotations),
          db.select().from(quotationItems),
          db.select().from(productionBatches),
          db.select().from(productionOutputs),
          db.select().from(productionInputs),
          db.select().from(productionInventory),
          db.select().from(inventoryTransfers),
          db.select().from(inventoryTransferItems),
          db.select().from(deliveryExtraLoad),
        ]);

        // Filtrar transacciones si es por rango de fechas
        let filteredOrders = allOrders;
        let filteredOrderItems = allOrderItems;
        let filteredSales = allSales;
        let filteredSaleItems = allSaleItems;
        let filteredPurchases = allPurchases;
        let filteredPurchaseItems = allPurchaseItems;
        let filteredMovements = allMovements;
        let filteredFinances = allFinances;
        let filteredClosures = allClosures;
        let filteredOpenings = allOpenings;
        let filteredDelivExpenses = allDelivExpenses;
        let filteredOpExpenses = allOpExpenses;
        let filteredCredits = allCredits;

        if (isDateRange) {
          filteredOrders = allOrders.filter((o: any) =>
            isDateInRange(o.deliveryDate || o.createdAt, input.startDate, input.endDate)
          );
          const orderIds = new Set(filteredOrders.map((o: any) => o.id));
          filteredOrderItems = allOrderItems.filter((i: any) => orderIds.has(i.orderId));

          filteredSales = allSales.filter((s: any) =>
            isDateInRange(s.createdAt, input.startDate, input.endDate)
          );
          const saleIds = new Set(filteredSales.map((s: any) => s.id));
          filteredSaleItems = allSaleItems.filter((i: any) => saleIds.has(i.saleId));

          filteredPurchases = allPurchases.filter((p: any) =>
            isDateInRange(p.createdAt, input.startDate, input.endDate)
          );
          const purchaseIds = new Set(filteredPurchases.map((p: any) => p.id));
          filteredPurchaseItems = allPurchaseItems.filter((i: any) => purchaseIds.has(i.purchaseId));

          filteredMovements = allMovements.filter((m: any) =>
            isDateInRange(m.createdAt, input.startDate, input.endDate)
          );
          filteredFinances = allFinances.filter((f: any) =>
            isDateInRange(f.createdAt, input.startDate, input.endDate)
          );
          filteredClosures = allClosures.filter((c: any) =>
            isDateInRange(c.date || c.createdAt, input.startDate, input.endDate)
          );
          filteredOpenings = allOpenings.filter((o: any) =>
            isDateInRange(o.date || o.createdAt, input.startDate, input.endDate)
          );
          filteredDelivExpenses = allDelivExpenses.filter((e: any) =>
            isDateInRange(e.date || e.createdAt, input.startDate, input.endDate)
          );
          filteredOpExpenses = allOpExpenses.filter((e: any) =>
            isDateInRange(e.date || e.createdAt, input.startDate, input.endDate)
          );
          filteredCredits = allCredits.filter((c: any) =>
            isDateInRange(c.createdAt, input.startDate, input.endDate)
          );
        }

        let allKefirStorage: any[] = [];
        let allProductRecipes: any[] = [];
        if (process.env.DATABASE_URL) {
          const conn = await mysql.createConnection(process.env.DATABASE_URL);
          try {
            const [kRows] = await conn.query(
              "SELECT storage_key AS `key`, storage_value AS value, updated_at AS updatedAt FROM kefir_storage"
            );
            if (Array.isArray(kRows)) allKefirStorage = kRows;
          } catch {}
          try {
            const [rRows] = await conn.query(
              "SELECT id, finishedProductId, yieldUnits, indirectCostCents, itemsJson, updatedAt FROM product_recipes"
            );
            if (Array.isArray(rRows)) allProductRecipes = rRows;
          } catch {}
          await conn.end();
        }

        data = {
          branches: allBranches,
          users: allUsers,
          customers: allCustomers,
          suppliers: allSuppliers,
          products: allProducts,
          inventory: allInventory,
          storeSettings: allStoreSettings,
          orders: filteredOrders,
          orderItems: filteredOrderItems,
          sales: filteredSales,
          saleItems: filteredSaleItems,
          purchases: filteredPurchases,
          purchaseItems: filteredPurchaseItems,
          inventoryMovements: filteredMovements,
          financialTransactions: filteredFinances,
          cashClosures: filteredClosures,
          cashOpenings: filteredOpenings,
          accountsReceivable: allReceivables,
          creditPayments: filteredCredits,
          accountsPayable: allPayables,
          deliveryExpenses: filteredDelivExpenses,
          operationalExpenses: filteredOpExpenses,
          quotations: allQuotations,
          quotationItems: allQuotationItems,
          productionBatches: allProductionBatches,
          productionOutputs: allProductionOutputs,
          productionInputs: allProductionInputs,
          productionInventory: allProductionInventory,
          inventoryTransfers: allInventoryTransfers,
          inventoryTransferItems: allInventoryTransferItems,
          deliveryExtraLoad: allDeliveryExtraLoad,
          kefirStorage: allKefirStorage,
          productRecipes: allProductRecipes,
        };
      } else {
        // Modo Demo / Local File (MOCK arrays)
        let filteredOrders = MOCK_ORDERS;
        let filteredOrderItems = MOCK_ORDER_ITEMS;
        let filteredSales = MOCK_SALES;
        let filteredSaleItems = MOCK_SALE_ITEMS;
        let filteredPurchases = MOCK_PURCHASES;
        let filteredPurchaseItems = MOCK_PURCHASE_ITEMS;
        let filteredMovements = MOCK_MOVEMENTS;
        let filteredFinances = MOCK_FINANCIAL_TRANSACTIONS;
        let filteredClosures = MOCK_CASH_CLOSURES;
        let filteredOpenings = MOCK_CASH_OPENINGS;
        let filteredDelivExpenses = MOCK_DELIVERY_EXPENSES;
        let filteredOpExpenses = MOCK_OPERATIONAL_EXPENSES;
        let filteredCredits = MOCK_CREDIT_PAYMENTS;

        if (isDateRange) {
          filteredOrders = MOCK_ORDERS.filter((o: any) =>
            isDateInRange(o.deliveryDate || o.createdAt, input.startDate, input.endDate)
          );
          const orderIds = new Set(filteredOrders.map((o: any) => o.id));
          filteredOrderItems = MOCK_ORDER_ITEMS.filter((i: any) => orderIds.has(i.orderId));

          filteredSales = MOCK_SALES.filter((s: any) =>
            isDateInRange(s.createdAt, input.startDate, input.endDate)
          );
          const saleIds = new Set(filteredSales.map((s: any) => s.id));
          filteredSaleItems = MOCK_SALE_ITEMS.filter((i: any) => saleIds.has(i.saleId));

          filteredPurchases = MOCK_PURCHASES.filter((p: any) =>
            isDateInRange(p.createdAt, input.startDate, input.endDate)
          );
          const purchaseIds = new Set(filteredPurchases.map((p: any) => p.id));
          filteredPurchaseItems = MOCK_PURCHASE_ITEMS.filter((i: any) => purchaseIds.has(i.purchaseId));

          filteredMovements = MOCK_MOVEMENTS.filter((m: any) =>
            isDateInRange(m.createdAt, input.startDate, input.endDate)
          );
          filteredFinances = MOCK_FINANCIAL_TRANSACTIONS.filter((f: any) =>
            isDateInRange(f.createdAt, input.startDate, input.endDate)
          );
          filteredClosures = MOCK_CASH_CLOSURES.filter((c: any) =>
            isDateInRange(c.date || c.createdAt, input.startDate, input.endDate)
          );
          filteredOpenings = MOCK_CASH_OPENINGS.filter((o: any) =>
            isDateInRange(o.date || o.createdAt, input.startDate, input.endDate)
          );
          filteredDelivExpenses = MOCK_DELIVERY_EXPENSES.filter((e: any) =>
            isDateInRange(e.date || e.createdAt, input.startDate, input.endDate)
          );
          filteredOpExpenses = MOCK_OPERATIONAL_EXPENSES.filter((e: any) =>
            isDateInRange(e.date || e.createdAt, input.startDate, input.endDate)
          );
          filteredCredits = MOCK_CREDIT_PAYMENTS.filter((c: any) =>
            isDateInRange(c.createdAt, input.startDate, input.endDate)
          );
        }

        data = {
          branches: MOCK_BRANCHES,
          users: MOCK_USERS,
          customers: MOCK_CUSTOMERS,
          suppliers: MOCK_SUPPLIERS,
          products: MOCK_PRODUCTS,
          inventory: MOCK_INVENTORY,
          storeSettings: MOCK_STORE_SETTINGS,
          orders: filteredOrders,
          orderItems: filteredOrderItems,
          sales: filteredSales,
          saleItems: filteredSaleItems,
          purchases: filteredPurchases,
          purchaseItems: filteredPurchaseItems,
          inventoryMovements: filteredMovements,
          financialTransactions: filteredFinances,
          cashClosures: filteredClosures,
          cashOpenings: filteredOpenings,
          accountsReceivable: MOCK_ACCOUNTS_RECEIVABLE,
          creditPayments: filteredCredits,
          accountsPayable: MOCK_ACCOUNTS_PAYABLE,
          deliveryExpenses: filteredDelivExpenses,
          operationalExpenses: filteredOpExpenses,
          quotations: MOCK_QUOTATIONS,
          quotationItems: MOCK_QUOTATION_ITEMS,
          productionBatches: MOCK_PRODUCTION_BATCHES,
          productionOutputs: MOCK_PRODUCTION_OUTPUTS,
          productionInputs: MOCK_PRODUCTION_INPUTS,
          productionInventory: MOCK_PRODUCTION_INVENTORY,
          inventoryTransfers: MOCK_INVENTORY_TRANSFERS,
          inventoryTransferItems: MOCK_INVENTORY_TRANSFER_ITEMS,
          deliveryExtraLoad: MOCK_DELIVERY_EXTRA_LOAD,
          kefirStorage: MOCK_KEFIR_STORAGE,
          productRecipes: MOCK_PRODUCT_RECIPES,
        };
      }

      // Calcular resumen
      const summary: Record<string, number> = {};
      let totalRecords = 0;
      for (const [key, rows] of Object.entries(data)) {
        const count = Array.isArray(rows) ? rows.length : 0;
        summary[key] = count;
        totalRecords += count;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const dateSuffix = isDateRange
        ? `${input.startDate || "inicio"}_al_${input.endDate || "fin"}`
        : "completo";
      const filename = `vitalia_backup_${dateSuffix}_${timestamp}.json`;

      const payload = {
        metadata: {
          system: "Vitalia - Sistema de Entregas e Inventario",
          schemaVersion: "1.5.0",
          exportedAt: new Date().toISOString(),
          exportedBy: ctx.user.username || ctx.user.name || `User #${ctx.user.id}`,
          mode: input.mode,
          dateRange: isDateRange ? { startDate: input.startDate, endDate: input.endDate } : null,
          totalRecords,
        },
        summary,
        data,
      };

      return {
        success: true,
        filename,
        payload,
      };
    }),

  // 2. Validar estructura de un archivo de respaldo antes de restaurar
  validateBackup: protectedProcedure
    .input(z.object({ jsonContent: z.string() }))
    .mutation(async ({ ctx, input }) => {
      if (ctx.user?.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Solo administradores pueden validar respaldos",
        });
      }

      try {
        const parsed = JSON.parse(input.jsonContent);

        if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.data !== "object") {
          return {
            valid: false,
            error: "El archivo no contiene la sección principal 'data' requerida.",
          };
        }

        const summary: Record<string, number> = {};
        let totalRecords = 0;

        for (const [key, arr] of Object.entries(parsed.data)) {
          if (Array.isArray(arr)) {
            summary[key] = arr.length;
            totalRecords += arr.length;
          }
        }

        return {
          valid: true,
          metadata: parsed.metadata || {
            system: "Vitalia Backup",
            exportedAt: "Desconocido",
            schemaVersion: "1.0",
          },
          summary,
          totalRecords,
        };
      } catch (err: any) {
        return {
          valid: false,
          error: `Error al procesar el archivo JSON: ${err.message}`,
        };
      }
    }),

  // 3. Restauración Inteligente (Upsert / Merge o Clean Restore)
  restoreData: protectedProcedure
    .input(
      z.object({
        jsonContent: z.string(),
        mode: z.enum(["merge", "clean"]).default("merge"),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user?.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Solo administradores pueden restaurar datos",
        });
      }

      let parsed: any;
      try {
        parsed = JSON.parse(input.jsonContent);
      } catch (err: any) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `El archivo proporcionado no es un JSON válido: ${err.message}`,
        });
      }

      if (!parsed || !parsed.data || typeof parsed.data !== "object") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "El archivo de respaldo no tiene el formato esperado.",
        });
      }

      const backupData = parsed.data;
      const db = await getDb();
      const stats: Record<string, { inserted: number; updated: number }> = {};

      if (!db) {
        // Restauración en Modo Demo / Mocks en Memoria y Disco
        const arrayMappings: Record<string, { arr: any[]; uniqueKeys: string[] }> = {
          branches: { arr: MOCK_BRANCHES, uniqueKeys: ["id", "name"] },
          users: { arr: MOCK_USERS, uniqueKeys: ["id", "username"] },
          customers: { arr: MOCK_CUSTOMERS, uniqueKeys: ["id", "clientNumber", "phone"] },
          suppliers: { arr: MOCK_SUPPLIERS, uniqueKeys: ["id", "name"] },
          products: { arr: MOCK_PRODUCTS, uniqueKeys: ["id", "code"] },
          inventory: { arr: MOCK_INVENTORY, uniqueKeys: ["id", "productId"] },
          storeSettings: { arr: MOCK_STORE_SETTINGS, uniqueKeys: ["id"] },
          orders: { arr: MOCK_ORDERS, uniqueKeys: ["id", "orderNumber"] },
          orderItems: { arr: MOCK_ORDER_ITEMS, uniqueKeys: ["id"] },
          sales: { arr: MOCK_SALES, uniqueKeys: ["id", "saleNumber"] },
          saleItems: { arr: MOCK_SALE_ITEMS, uniqueKeys: ["id"] },
          purchases: { arr: MOCK_PURCHASES, uniqueKeys: ["id", "purchaseNumber"] },
          purchaseItems: { arr: MOCK_PURCHASE_ITEMS, uniqueKeys: ["id"] },
          inventoryMovements: { arr: MOCK_MOVEMENTS, uniqueKeys: ["id"] },
          financialTransactions: { arr: MOCK_FINANCIAL_TRANSACTIONS, uniqueKeys: ["id"] },
          cashClosures: { arr: MOCK_CASH_CLOSURES, uniqueKeys: ["id"] },
          cashOpenings: { arr: MOCK_CASH_OPENINGS, uniqueKeys: ["id"] },
          accountsReceivable: { arr: MOCK_ACCOUNTS_RECEIVABLE, uniqueKeys: ["id"] },
          creditPayments: { arr: MOCK_CREDIT_PAYMENTS, uniqueKeys: ["id"] },
          accountsPayable: { arr: MOCK_ACCOUNTS_PAYABLE, uniqueKeys: ["id"] },
          deliveryExpenses: { arr: MOCK_DELIVERY_EXPENSES, uniqueKeys: ["id"] },
          operationalExpenses: { arr: MOCK_OPERATIONAL_EXPENSES, uniqueKeys: ["id"] },
          quotations: { arr: MOCK_QUOTATIONS, uniqueKeys: ["id"] },
          quotationItems: { arr: MOCK_QUOTATION_ITEMS, uniqueKeys: ["id"] },
          productionBatches: { arr: MOCK_PRODUCTION_BATCHES, uniqueKeys: ["id"] },
          productionOutputs: { arr: MOCK_PRODUCTION_OUTPUTS, uniqueKeys: ["id"] },
          productionInputs: { arr: MOCK_PRODUCTION_INPUTS, uniqueKeys: ["id"] },
          productionInventory: { arr: MOCK_PRODUCTION_INVENTORY, uniqueKeys: ["id"] },
          inventoryTransfers: { arr: MOCK_INVENTORY_TRANSFERS, uniqueKeys: ["id", "transferNumber"] },
          inventoryTransferItems: { arr: MOCK_INVENTORY_TRANSFER_ITEMS, uniqueKeys: ["id"] },
          deliveryExtraLoad: { arr: MOCK_DELIVERY_EXTRA_LOAD, uniqueKeys: ["id"] },
          kefirStorage: { arr: MOCK_KEFIR_STORAGE, uniqueKeys: ["key"] },
          productRecipes: { arr: MOCK_PRODUCT_RECIPES, uniqueKeys: ["id"] },
        };

        for (const [key, mapping] of Object.entries(arrayMappings)) {
          const incomingItems = backupData[key];
          if (!Array.isArray(incomingItems)) continue;

          let inserted = 0;
          let updated = 0;

          if (input.mode === "clean") {
            // Reemplazo completo (preservando el usuario admin actual para no desloguear)
            if (key === "users") {
              const currentUserId = ctx.user.id;
              const currentUser = mapping.arr.find((u) => u.id === currentUserId);
              mapping.arr.length = 0;
              mapping.arr.push(...incomingItems);
              if (currentUser && !mapping.arr.some((u) => u.id === currentUserId)) {
                mapping.arr.push(currentUser);
              }
            } else {
              mapping.arr.length = 0;
              mapping.arr.push(...incomingItems);
            }
            inserted = incomingItems.length;
          } else {
            // Fusión Inteligente (Upsert / Merge)
            for (const item of incomingItems) {
              const existingIndex = mapping.arr.findIndex((target: any) => {
                for (const uKey of mapping.uniqueKeys) {
                  if (item[uKey] !== undefined && target[uKey] !== undefined && item[uKey] === target[uKey]) {
                    return true;
                  }
                }
                return false;
              });

              if (existingIndex >= 0) {
                // Actualizar registro existente
                mapping.arr[existingIndex] = {
                  ...mapping.arr[existingIndex],
                  ...item,
                };
                updated++;
              } else {
                // Insertar nuevo registro
                mapping.arr.push(item);
                inserted++;
              }
            }
          }

          stats[key] = { inserted, updated };
        }

        // Sincronizar inmediatamente a disco
        syncMocksToDisk();
      } else {
        // Modo MySQL: Restauración real por lotes en transacción
        if (!process.env.DATABASE_URL) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DATABASE_URL no configurada" });
        }
        const conn = await mysql.createConnection(process.env.DATABASE_URL);
        try {
          await conn.query("SET FOREIGN_KEY_CHECKS = 0");
          await conn.beginTransaction();

          if (input.mode === "clean") {
            for (const { key, table } of [...MYSQL_BACKUP_TABLES].reverse()) {
              if (!Array.isArray(backupData[key])) continue;
              if (table === "users") {
                await conn.query("DELETE FROM users WHERE id <> ?", [ctx.user.id]);
              } else {
                await conn.query(`DELETE FROM \`${table}\``).catch(() => {});
              }
            }
            if (Array.isArray(backupData.kefirStorage)) {
              await conn.query("DELETE FROM kefir_storage").catch(() => {});
            }
          }

          for (const { key, table } of MYSQL_BACKUP_TABLES) {
            const rows = backupData[key];
            if (!Array.isArray(rows) || rows.length === 0) continue;

            const [colRows]: any = await conn.query(`SHOW COLUMNS FROM \`${table}\``).catch(() => [[]]);
            if (!Array.isArray(colRows) || colRows.length === 0) continue;
            const colTypes = new Map<string, string>(
              colRows.map((c: any) => [String(c.Field), String(c.Type || "")])
            );

            let inserted = 0;
            let updated = 0;

            for (const rawRow of rows) {
              const row =
                key === "productRecipes" && !rawRow.itemsJson && Array.isArray(rawRow.items)
                  ? { ...rawRow, itemsJson: JSON.stringify(rawRow.items) }
                  : rawRow;

              const validCols = Object.keys(row).filter((col) => colTypes.has(col) && row[col] !== undefined);
              if (validCols.length === 0) continue;

              const colList = validCols.map((c) => `\`${c}\``).join(", ");
              const placeholders = validCols.map(() => "?").join(", ");
              const updateCols = validCols.filter((c) => c !== "id");
              const updateClause =
                updateCols.length > 0
                  ? updateCols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(", ")
                  : "`id` = `id`";
              const values = validCols.map((c) => formatMysqlColumnValue(row[c], colTypes.get(c) || ""));

              const [res]: any = await conn.query(
                `INSERT INTO \`${table}\` (${colList}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updateClause}`,
                values
              );
              if (res?.affectedRows === 1) inserted++;
              else if (res?.affectedRows >= 2) updated++;
            }

            stats[key] = { inserted, updated };
          }

          if (Array.isArray(backupData.kefirStorage) && backupData.kefirStorage.length > 0) {
            let inserted = 0;
            for (const entry of backupData.kefirStorage) {
              const sKey = entry.key || entry.storage_key;
              const sVal = typeof entry.value === "string" ? entry.value : JSON.stringify(entry.value ?? entry.storage_value ?? "");
              if (!sKey) continue;
              await conn.query(
                "INSERT INTO kefir_storage (storage_key, storage_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE storage_value = VALUES(storage_value)",
                [String(sKey), sVal]
              );
              inserted++;
            }
            stats["kefirStorage"] = { inserted, updated: 0 };
          }

          await conn.commit();
        } catch (err: any) {
          await conn.rollback().catch(() => {});
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: `Error al restaurar en MySQL: ${err?.message || err}`,
          });
        } finally {
          await conn.query("SET FOREIGN_KEY_CHECKS = 1").catch(() => {});
          await conn.end();
        }
      }

      return {
        success: true,
        message:
          input.mode === "clean"
            ? "Restauración limpia completada con éxito."
            : "Fusión inteligente de datos completada con éxito.",
        stats,
      };
    }),

  // 4. Limpieza / Reinicio total del sistema para pruebas
  clearAllData: protectedProcedure
    .input(
      z.object({
        keepProducts: z.boolean().default(false),
        confirmText: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user?.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Solo administradores pueden reiniciar los datos del sistema",
        });
      }

      if (input.confirmText !== "BORRAR TODO") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Debes escribir exactamente 'BORRAR TODO' para confirmar",
        });
      }

      clearAllData({ keepProducts: input.keepProducts });

      const db = await getDb();
      if (db && process.env.DATABASE_URL) {
        const conn = await mysql.createConnection(process.env.DATABASE_URL);
        try {
          await conn.query("SET FOREIGN_KEY_CHECKS = 0");
          const operationalTables = [
            "delivery_extra_load",
            "inventory_transfer_items",
            "inventory_transfers",
            "production_inputs",
            "production_outputs",
            "production_batches",
            "production_inventory",
            "quotationItems",
            "quotations",
            "deliveryExpenses",
            "operationalExpenses",
            "creditPayments",
            "accountsReceivable",
            "accountsPayable",
            "cash_openings",
            "cash_closures",
            "financialTransactions",
            "inventoryMovements",
            "purchaseItems",
            "purchases",
            "saleItems",
            "sales",
            "orderItems",
            "orders",
            "payments",
            "auditLog",
            "kefir_storage",
          ];
          for (const tbl of operationalTables) {
            await conn.query(`DELETE FROM \`${tbl}\``).catch(() => {});
          }
          if (input.keepProducts) {
            await conn.query("UPDATE inventory SET quantity = 0").catch(() => {});
          } else {
            for (const tbl of ["inventory", "product_recipes", "products", "customers", "suppliers"]) {
              await conn.query(`DELETE FROM \`${tbl}\``).catch(() => {});
            }
          }
        } finally {
          await conn.query("SET FOREIGN_KEY_CHECKS = 1").catch(() => {});
          await conn.end();
        }
      }

      return {
        success: true,
        message: input.keepProducts
          ? "Se eliminaron todas las operaciones (pedidos, ventas, producción, finanzas) y se reinició el stock a 0. Se conservó el catálogo base."
          : "Se eliminó toda la información del sistema. El sistema quedó completamente limpio para pruebas.",
      };
    }),
});

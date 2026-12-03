import { z } from 'zod';
import { router, adminProcedure } from '../_core/trpc';
import { 
  getDb, 
  MOCK_PRODUCTION_BATCHES, 
  MOCK_PRODUCTION_OUTPUTS, 
  MOCK_PRODUCTION_INPUTS, 
  MOCK_PRODUCTION_INVENTORY, 
  MOCK_INVENTORY, 
  MOCK_MOVEMENTS, 
  MOCK_PRODUCTS,
  MOCK_KEFIR_STORAGE,
  MOCK_PRODUCT_RECIPES,
  syncMocksToDisk 
} from '../db';
import { 
  productionBatches, 
  productionOutputs, 
  productionInputs,
  productionInventory,
  inventoryTransfers,
  inventoryTransferItems,
  inventory, 
  inventoryMovements, 
  users, 
  products 
} from '../../drizzle/schema';
import { eq, desc, and, count } from 'drizzle-orm';
import { TRPCError } from '@trpc/server';

export const productionRouter = router({
  // Persistencia en servidor de todo el estado de KéfirControl (lotes, calidad, cepas, rendimientos)
  getControlState: adminProcedure.query(async () => {
    const db = await getDb();
    const key = 'control_pedidos_production_state_v3';
    if (!db) {
      const entry = MOCK_KEFIR_STORAGE.find((e: any) => e.key === key);
      if (!entry?.value) return null;
      try {
        return JSON.parse(entry.value);
      } catch {
        return null;
      }
    }
    const pool = (db as any).session?.client || (global as any)._pool;
    if (!pool) return null;
    try {
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS kefir_storage (
          storage_key VARCHAR(120) PRIMARY KEY,
          storage_value LONGTEXT NOT NULL,
          updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      const [rows]: any = await pool.execute(
        'SELECT storage_value FROM kefir_storage WHERE storage_key = ? LIMIT 1',
        [key]
      );
      if (Array.isArray(rows) && rows.length > 0 && rows[0].storage_value) {
        return JSON.parse(rows[0].storage_value);
      }
      return null;
    } catch (err) {
      console.error('[getControlState] Error:', err);
      return null;
    }
  }),

  saveControlState: adminProcedure
    .input(z.object({ stateJson: z.string() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const key = 'control_pedidos_production_state_v3';
      if (!db) {
        const existing = MOCK_KEFIR_STORAGE.find((e: any) => e.key === key);
        if (existing) {
          existing.value = input.stateJson;
          existing.updatedAt = new Date().toISOString();
        } else {
          MOCK_KEFIR_STORAGE.push({
            key,
            value: input.stateJson,
            updatedAt: new Date().toISOString(),
          });
        }
        syncMocksToDisk();
        return { success: true };
      }
      const pool = (db as any).session?.client || (global as any)._pool;
      if (!pool) return { success: false };
      await pool.execute(`
        CREATE TABLE IF NOT EXISTS kefir_storage (
          storage_key VARCHAR(120) PRIMARY KEY,
          storage_value LONGTEXT NOT NULL,
          updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      await pool.execute(
        `INSERT INTO kefir_storage (storage_key, storage_value)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE storage_value = VALUES(storage_value), updatedAt = CURRENT_TIMESTAMP`,
        [key, input.stateJson]
      );
      return { success: true };
    }),

  // Recetas / Escandallo (BOM) por producto terminado
  getRecipes: adminProcedure.query(async () => {
    const db = await getDb();
    let rawRecipes: any[] = [];
    let allProducts: any[] = [];

    if (!db) {
      rawRecipes = [...MOCK_PRODUCT_RECIPES];
      allProducts = [...MOCK_PRODUCTS];
    } else {
      allProducts = await db.select().from(products);
      const pool = (db as any).session?.client || (global as any)._pool;
      if (pool) {
        try {
          await pool.execute(`
            CREATE TABLE IF NOT EXISTS product_recipes (
              finishedProductId INT PRIMARY KEY,
              recipeJson LONGTEXT NOT NULL,
              updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
          `);
          const [rows]: any = await pool.execute('SELECT recipeJson FROM product_recipes');
          rawRecipes = (rows || []).map((r: any) => JSON.parse(r.recipeJson));
        } catch {
          rawRecipes = [];
        }
      }
    }

    const prodMap = new Map(allProducts.map((p: any) => [p.id, p]));
    return rawRecipes.map((rec: any) => {
      const finished = prodMap.get(rec.finishedProductId);
      const enrichedItems = (rec.items || []).map((item: any) => {
        const ing = prodMap.get(item.ingredientProductId);
        const unitPriceCents = Number(ing?.price || 0);
        const lineCostCents = Math.round(unitPriceCents * Number(item.quantityPerUnit || 0));
        return {
          ...item,
          ingredientName: ing?.name || `Insumo #${item.ingredientProductId}`,
          ingredientUnit: ing?.purchaseUnit || ing?.unit || 'unid',
          productionRole: ing?.productionRole || 'none',
          unitPriceCents,
          lineCostCents,
        };
      });
      const ingredientsCostCents = enrichedItems.reduce((s: number, i: any) => s + i.lineCostCents, 0);
      const indirectCostCents = Number(rec.indirectCostCents || 0);
      const totalUnitCostCents = ingredientsCostCents + indirectCostCents;
      const salePriceCents = Number(finished?.salePrice || 0);
      const marginPct = salePriceCents > 0 ? Math.round(((salePriceCents - totalUnitCostCents) / salePriceCents) * 100) : 0;
      return {
        ...rec,
        id: rec.id || rec.finishedProductId,
        finishedProductName: finished?.name || `Producto #${rec.finishedProductId}`,
        salePriceCents,
        items: enrichedItems,
        ingredientsCostCents,
        indirectCostCents,
        totalUnitCostCents,
        marginPct,
      };
    });
  }),

  saveRecipe: adminProcedure
    .input(z.object({
      finishedProductId: z.number(),
      indirectCostCents: z.number().min(0).default(0),
      notes: z.string().optional(),
      items: z.array(z.object({
        ingredientProductId: z.number(),
        quantityPerUnit: z.number().positive(),
        stage: z.enum(['batch', 'packaging']).default('packaging'),
      })),
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      const allProducts = !db ? MOCK_PRODUCTS : await db.select().from(products);
      const prodMap = new Map((allProducts as any[]).map((p: any) => [p.id, p]));

      const unitIngredientsCost = input.items.reduce((sum, item) => {
        const ing = prodMap.get(item.ingredientProductId);
        return sum + Math.round(Number(ing?.price || 0) * item.quantityPerUnit);
      }, 0);
      const totalUnitCostCents = unitIngredientsCost + Math.round(input.indirectCostCents || 0);

      const recipeRecord = {
        id: input.finishedProductId,
        finishedProductId: input.finishedProductId,
        indirectCostCents: Math.round(input.indirectCostCents || 0),
        notes: input.notes || '',
        items: input.items,
        updatedAt: new Date().toISOString(),
      };

      if (!db) {
        const idx = MOCK_PRODUCT_RECIPES.findIndex((r: any) => r.finishedProductId === input.finishedProductId);
        if (idx !== -1) MOCK_PRODUCT_RECIPES[idx] = recipeRecord;
        else MOCK_PRODUCT_RECIPES.push(recipeRecord);

        // Actualizar costo unitario del producto terminado para analítica de margen real
        const finProd = MOCK_PRODUCTS.find((p: any) => p.id === input.finishedProductId);
        if (finProd && totalUnitCostCents > 0) {
          finProd.price = totalUnitCostCents;
          finProd.updatedAt = new Date();
        }
        syncMocksToDisk();
        return { success: true, totalUnitCostCents };
      }

      const pool = (db as any).session?.client || (global as any)._pool;
      if (pool) {
        await pool.execute(`
          CREATE TABLE IF NOT EXISTS product_recipes (
            finishedProductId INT PRIMARY KEY,
            recipeJson LONGTEXT NOT NULL,
            updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
          )
        `);
        await pool.execute(
          `INSERT INTO product_recipes (finishedProductId, recipeJson)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE recipeJson = VALUES(recipeJson), updatedAt = CURRENT_TIMESTAMP`,
          [input.finishedProductId, JSON.stringify(recipeRecord)]
        );
      }
      if (totalUnitCostCents > 0) {
        await db.update(products).set({ price: totalUnitCostCents }).where(eq(products.id, input.finishedProductId));
      }
      return { success: true, totalUnitCostCents };
    }),

  deleteRecipe: adminProcedure
    .input(z.object({ finishedProductId: z.number() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) {
        const idx = MOCK_PRODUCT_RECIPES.findIndex((r: any) => r.finishedProductId === input.finishedProductId);
        if (idx !== -1) MOCK_PRODUCT_RECIPES.splice(idx, 1);
        syncMocksToDisk();
        return { success: true };
      }
      const pool = (db as any).session?.client || (global as any)._pool;
      if (pool) {
        await pool.execute('DELETE FROM product_recipes WHERE finishedProductId = ?', [input.finishedProductId]);
      }
      return { success: true };
    }),

  getBatches: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) {
      return MOCK_PRODUCTION_BATCHES.map(b => ({
        ...b,
        operatorName: "Administrador (Demo)",
      }));
    }
    const batches = await db
      .select({
        id: productionBatches.id,
        batchNumber: productionBatches.batchNumber,
        type: productionBatches.type,
        status: productionBatches.status,
        startDate: productionBatches.startDate,
        endDate: productionBatches.endDate,
        registeredBy: productionBatches.registeredBy,
        createdAt: productionBatches.createdAt,
        operatorName: users.username,
      })
      .from(productionBatches)
      .leftJoin(users, eq(productionBatches.registeredBy, users.id))
      .orderBy(desc(productionBatches.createdAt));
    return batches;
  }),

  createBatch: adminProcedure
    .input(z.object({
      type: z.enum(['kefir_production', 'nodule_washing', 'maintenance']),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      // @ts-ignore
      const userId = ctx.user?.id || 1; 

      if (!db) {
        const nextId = MOCK_PRODUCTION_BATCHES.length + 1;
        const prefix = input.type === 'kefir_production' ? 'ELAB' : 'LAV';
        const batchNumber = `${prefix}-${String(nextId).padStart(4, '0')}`;
        const newBatch = {
          id: nextId,
          batchNumber,
          type: input.type,
          status: 'in_progress',
          registeredBy: userId,
          notes: input.notes,
          createdAt: new Date(),
          startDate: new Date(),
          endDate: null,
        };
        MOCK_PRODUCTION_BATCHES.push(newBatch);
        syncMocksToDisk();
        return { success: true, batchId: nextId, batchNumber };
      }

      const countResult = await db.select({ id: productionBatches.id }).from(productionBatches);
      const nextId = countResult.length + 1;
      const prefix = input.type === 'kefir_production' ? 'ELAB' : 'LAV';
      const batchNumber = `${prefix}-${String(nextId).padStart(4, '0')}`;

      const [result] = await db.insert(productionBatches).values({
        batchNumber,
        type: input.type,
        status: 'in_progress',
        registeredBy: userId,
        notes: input.notes,
      });

      return { success: true, batchId: result.insertId, batchNumber };
    }),

  completeBatch: adminProcedure
    .input(z.object({
      batchId: z.number(),
      outputs: z.array(z.object({
        productId: z.number(),
        quantity: z.number(),
      })),
      inputs: z.array(z.object({
        productId: z.number(),
        quantity: z.number(),
      })).optional()
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      // @ts-ignore
      const userId = ctx.user?.id || 1;

      if (!db) {
        // Modo Demo en memoria
        const batch = MOCK_PRODUCTION_BATCHES.find(b => b.id === input.batchId);
        if (batch) {
          batch.status = 'completed';
          batch.endDate = new Date();
        }

        // Consumo de insumos en demo
        if (input.inputs && input.inputs.length > 0) {
          for (const inputItem of input.inputs) {
            MOCK_PRODUCTION_INPUTS.push({
              id: MOCK_PRODUCTION_INPUTS.length + 1,
              batchId: input.batchId,
              productId: inputItem.productId,
              quantity: inputItem.quantity,
            });
            const inv = MOCK_INVENTORY.find(i => i.productId === inputItem.productId && (i.branchId || 1) === (ctx.branchId || 1));
            if (inv) {
              inv.quantity = Math.max(0, inv.quantity - inputItem.quantity);
              inv.lastUpdated = new Date();
            }
            MOCK_MOVEMENTS.push({
              id: MOCK_MOVEMENTS.length + 1,
              productId: inputItem.productId,
              type: 'exit',
              quantity: inputItem.quantity,
              reason: `Consumo en lote #${input.batchId}`,
              userId: userId,
              createdAt: new Date(),
            });
          }
        }

        // Salidas (productos terminados): Se transfieren directamente a almacén general
        for (const output of input.outputs) {
          MOCK_PRODUCTION_OUTPUTS.push({
            id: MOCK_PRODUCTION_OUTPUTS.length + 1,
            batchId: input.batchId,
            productId: output.productId,
            quantity: output.quantity,
          });

          // Stock en planta
          const prodInv = MOCK_PRODUCTION_INVENTORY.find(p => p.productId === output.productId);
          if (prodInv) {
            prodInv.quantity += output.quantity;
          } else {
            MOCK_PRODUCTION_INVENTORY.push({
              id: MOCK_PRODUCTION_INVENTORY.length + 1,
              productId: output.productId,
              quantity: output.quantity,
            });
          }

          // Transferencia directa al Inventario General (Almacén de Sucursal Activa)
          const branchId = ctx.branchId || 1;
          const genInv = MOCK_INVENTORY.find(i => i.productId === output.productId && (i.branchId || 1) === branchId);
          if (genInv) {
            genInv.quantity += output.quantity;
            genInv.lastUpdated = new Date();
          } else {
            MOCK_INVENTORY.push({
              id: MOCK_INVENTORY.length + 1,
              productId: output.productId,
              branchId,
              quantity: output.quantity,
              minStock: 5,
              isVisible: 1,
              lastUpdated: new Date(),
            });
          }

          // Movimiento de entrada en inventario general
          MOCK_MOVEMENTS.push({
            id: MOCK_MOVEMENTS.length + 1,
            productId: output.productId,
            type: 'entry',
            quantity: output.quantity,
            reason: `Producción: Ingreso de Lote #${input.batchId}`,
            userId: userId,
            createdAt: new Date(),
          });
        }

        syncMocksToDisk();
        return { success: true };
      }

      const pool = (db as any).session?.client || (global as any)._pool;

      // Update batch status
      await db.update(productionBatches)
        .set({ status: 'completed', endDate: new Date() })
        .where(eq(productionBatches.id, input.batchId));

      const productsData = await db.select().from(products);

      // Process Inputs (Raw Materials Consumed)
      if (input.inputs && input.inputs.length > 0) {
        for (const inputItem of input.inputs) {
          await db.insert(productionInputs).values({
            batchId: input.batchId,
            productId: inputItem.productId,
            quantity: inputItem.quantity,
          });

          // Deduct from general inventory
          const [existingStock] = await db.select().from(inventory).where(eq(inventory.productId, inputItem.productId));
          if (existingStock) {
            await db.update(inventory)
              .set({ quantity: Math.max(0, existingStock.quantity - inputItem.quantity) })
              .where(eq(inventory.id, existingStock.id));
          }

          // Record inventory movement
          await db.insert(inventoryMovements).values({
            productId: inputItem.productId,
            type: 'exit',
            quantity: inputItem.quantity,
            reason: `Consumo en lote #${input.batchId}`,
            userId: userId,
          });
        }
      }

      // Process Outputs (Finished Goods Produced)
      for (const output of input.outputs) {
        const product = productsData.find((p: any) => p.id === output.productId);

        // Record output
        await db.insert(productionOutputs).values({
          batchId: input.batchId,
          productId: output.productId,
          quantity: output.quantity,
        });

        // Add to production inventory (Almacén de Planta)
        const [existingStock] = await db.select().from(productionInventory).where(eq(productionInventory.productId, output.productId));
        
        let previousQty = 0;
        let newQty = output.quantity;

        if (existingStock) {
          previousQty = existingStock.quantity;
          newQty = existingStock.quantity + output.quantity;
          await db.update(productionInventory)
            .set({ quantity: newQty })
            .where(eq(productionInventory.id, existingStock.id));
        } else {
          await db.insert(productionInventory).values({
            productId: output.productId,
            quantity: output.quantity,
          });
        }

        // Transferencia directa al Inventario General (Almacén de Sucursal Activa)
        const branchId = ctx.branchId || 1;
        const [generalStock] = await db.select().from(inventory).where(
          and(
            eq(inventory.productId, output.productId),
            eq(inventory.branchId, branchId)
          )
        );

        if (generalStock) {
          await db.update(inventory)
            .set({ 
              quantity: generalStock.quantity + output.quantity,
              lastUpdated: new Date()
            })
            .where(eq(inventory.id, generalStock.id));
        } else {
          await db.insert(inventory).values({
            productId: output.productId,
            branchId,
            quantity: output.quantity,
            minStock: 5,
            isVisible: 1,
            lastUpdated: new Date()
          });
        }

        // Registrar movimiento de Entrada en Inventario General
        await db.insert(inventoryMovements).values({
          productId: output.productId,
          type: 'entry',
          quantity: output.quantity,
          reason: `Producción: Ingreso de Lote #${input.batchId}`,
          userId: userId,
        });

        // Registrar en Kardex de Planta (kefir_movements)
        if (pool && product) {
          await pool.execute(
            'INSERT INTO kefir_movements (productId, productName, category, previousQuantity, newQuantity, changeAmount, reason) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              product.id.toString(),
              product.name,
              product.category,
              previousQty,
              newQty,
              output.quantity,
              `Ingreso Lote #${input.batchId}`
            ]
          ).catch(console.error);
        }
      }

      return { success: true };
    }),

  getBatchDetails: adminProcedure
    .input(z.object({ batchId: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) {
        const outputs = MOCK_PRODUCTION_OUTPUTS.filter(o => o.batchId === input.batchId).map(o => {
          const prod = MOCK_PRODUCTS.find(p => p.id === o.productId);
          return { ...o, productName: prod?.name || "Producto" };
        });
        const inputs = MOCK_PRODUCTION_INPUTS.filter(i => i.batchId === input.batchId).map(i => {
          const prod = MOCK_PRODUCTS.find(p => p.id === i.productId);
          return { ...i, productName: prod?.name || "Insumo" };
        });
        return { outputs, inputs };
      }
      
      const outputs = await db
        .select({
          id: productionOutputs.id,
          productId: productionOutputs.productId,
          quantity: productionOutputs.quantity,
          productName: products.name,
        })
        .from(productionOutputs)
        .innerJoin(products, eq(productionOutputs.productId, products.id))
        .where(eq(productionOutputs.batchId, input.batchId));
        
      const inputs = await db
        .select({
          id: productionInputs.id,
          productId: productionInputs.productId,
          quantity: productionInputs.quantity,
          productName: products.name,
        })
        .from(productionInputs)
        .innerJoin(products, eq(productionInputs.productId, products.id))
        .where(eq(productionInputs.batchId, input.batchId));
        
      return { outputs, inputs };
    }),

  getProductionInventory: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) {
      return MOCK_PRODUCTION_INVENTORY.map((item: any) => {
        const prod = MOCK_PRODUCTS.find((p: any) => p.id === item.productId);
        return {
          id: item.id,
          productId: item.productId,
          quantity: item.quantity || 0,
          lastUpdated: item.lastUpdated || null,
          productName: prod?.name || "Desconocido",
          productCode: prod?.code || "",
          category: prod?.category || "raw_material",
          unit: prod?.unit || "unidad",
          salePrice: prod?.salePrice || 0,
          presentationQuantity: prod?.presentationQuantity || 1,
          presentationUnit: prod?.presentationUnit || prod?.unit || "unidad",
          presentationVolumeMl: prod?.presentationVolumeMl || 0,
          presentationWeightGr: prod?.presentationWeightGr || 0,
          productionRole: prod?.productionRole || "none",
        };
      });
    }

    // 1. Obtener stock actual de la tabla de inventario de producción
    const prodItems = await db
      .select({
        id: productionInventory.id,
        productId: productionInventory.productId,
        quantity: productionInventory.quantity,
        lastUpdated: productionInventory.lastUpdated,
        productName: products.name,
        productCode: products.code,
        category: products.category,
        unit: products.unit,
        salePrice: products.salePrice,
        presentationQuantity: products.presentationQuantity,
        presentationUnit: products.presentationUnit,
        presentationVolumeMl: products.presentationVolumeMl,
        presentationWeightGr: products.presentationWeightGr,
        productionRole: products.productionRole,
      })
      .from(productionInventory)
      .innerJoin(products, eq(productionInventory.productId, products.id));

    // 2. Obtener transferencias completadas hacia producción (para asegurar consistencia)
    const transferRows = await db
      .select({
        productId: inventoryTransferItems.productId,
        quantity: inventoryTransferItems.quantity,
        productName: products.name,
        productCode: products.code,
        category: products.category,
        unit: products.unit,
        salePrice: products.salePrice,
        presentationQuantity: products.presentationQuantity,
        presentationUnit: products.presentationUnit,
        presentationVolumeMl: products.presentationVolumeMl,
        presentationWeightGr: products.presentationWeightGr,
        productionRole: products.productionRole,
      })
      .from(inventoryTransferItems)
      .innerJoin(inventoryTransfers, eq(inventoryTransferItems.transferId, inventoryTransfers.id))
      .innerJoin(products, eq(inventoryTransferItems.productId, products.id))
      .where(and(
        eq(inventoryTransfers.direction, 'to_production'),
        eq(inventoryTransfers.status, 'completed')
      ));

    // 3. Combinar ambos resultados en un mapa para evitar duplicados y sumar cantidades
    const aggregate = new Map<number, any>();

    // Primero agregamos los items de la tabla de inventario (prioridad)
    for (const item of prodItems) {
      aggregate.set(item.productId, { ...item });
    }

    // Luego sumamos las transferencias que podrían no haberse reflejado en la tabla principal
    for (const row of transferRows) {
      const existing = aggregate.get(row.productId);
      if (!existing) {
        const current = {
          id: `transfer-${row.productId}`,
          productId: row.productId,
          quantity: row.quantity,
          lastUpdated: null,
          productName: row.productName,
          productCode: row.productCode,
          category: row.category,
          unit: row.unit,
          salePrice: row.salePrice,
          presentationQuantity: row.presentationQuantity,
          presentationUnit: row.presentationUnit,
          presentationVolumeMl: row.presentationVolumeMl,
          presentationWeightGr: row.presentationWeightGr,
          productionRole: row.productionRole,
        };
        aggregate.set(row.productId, current);
      }
    }

    return Array.from(aggregate.values());
  }),

  // Mantenemos el endpoint de Kardex intacto
  getKefirMovements: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];

    const pool = (db as any).session?.client || (global as any)._pool;
    if (!pool) return [];

    try {
      const [rows] = await pool.execute('SELECT * FROM kefir_movements ORDER BY createdAt DESC');
      return rows as any[];
    } catch (e) {
      console.error("Error getting kefir movements:", e);
      return [];
    }
  }),

  // Liberación fraccionada de un lote terminado hacia Inventario Tienda, Distribuidor, Defectuosas y Planta
  releaseBatchDistribution: adminProcedure
    .input(z.object({
      batchNumber: z.string(),
      productId: z.number(),
      toStoreQty: z.number().min(0),
      toDistributorQty: z.number().min(0).default(0),
      defectiveQty: z.number().min(0).default(0),
      pendingPlantQty: z.number().min(0).default(0),
      distributorName: z.string().optional(),
      expirationDate: z.string().optional(),
      notes: z.string().optional(),
      packagingDeductions: z.array(z.object({
        productId: z.number(),
        quantity: z.number().min(0),
      })).optional(),
      rawMaterialCostCents: z.number().min(0).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      // @ts-ignore
      const userId = ctx.user?.id || 1;
      const transferNumber = `TRN-${Date.now().toString().slice(-6)}`;
      const parsedExpiry = input.expirationDate ? new Date(input.expirationDate) : null;
      const totalProducedUnits = Math.max(
        0,
        input.toStoreQty + input.toDistributorQty + input.pendingPlantQty + input.defectiveQty
      );
      const goodUnits = Math.max(1, input.toStoreQty + input.toDistributorQty + input.pendingPlantQty);

      if (!db) {
        const prod = MOCK_PRODUCTS.find((p: any) => p.id === input.productId);
        if (!prod) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Producto no encontrado en el módulo Productos" });
        }

        // 1. Inventario principal de Tienda (por lote FEFO y vencimiento en sucursal activa)
        const activeBranchId = ctx.branchId || 1;
        if (input.toStoreQty > 0) {
          let lotRow = MOCK_INVENTORY.find(
            (i: any) =>
              i.productId === input.productId &&
              (i.branchId || 1) === activeBranchId &&
              i.batchNumber === input.batchNumber
          );
          if (!lotRow) {
            // Reutilizar placeholder sin lote solo si tiene 0 unidades
            lotRow = MOCK_INVENTORY.find(
              (i: any) =>
                i.productId === input.productId &&
                (i.branchId || 1) === activeBranchId &&
                !i.batchNumber &&
                Number(i.quantity || 0) === 0
            );
          }

          if (lotRow) {
            lotRow.quantity = (lotRow.quantity || 0) + input.toStoreQty;
            lotRow.batchNumber = input.batchNumber;
            if (parsedExpiry) lotRow.expiryDate = parsedExpiry;
            lotRow.lastUpdated = new Date();
          } else {
            MOCK_INVENTORY.push({
              id: MOCK_INVENTORY.length > 0 ? Math.max(...MOCK_INVENTORY.map((i: any) => i.id || 0)) + 1 : 1,
              productId: input.productId,
              branchId: activeBranchId,
              quantity: input.toStoreQty,
              minStock: 5,
              isVisible: 1,
              batchNumber: input.batchNumber,
              expiryDate: parsedExpiry,
              lastUpdated: new Date(),
            });
          }

          MOCK_MOVEMENTS.push({
            id: MOCK_MOVEMENTS.length > 0 ? Math.max(...MOCK_MOVEMENTS.map((m: any) => m.id || 0)) + 1 : 1,
            productId: input.productId,
            type: "entry",
            quantity: input.toStoreQty,
            batchNumber: input.batchNumber,
            reason: `Traspaso Producción Lote #${input.batchNumber} → Tienda (${transferNumber})`,
            notes: input.notes || undefined,
            userId,
            createdAt: new Date(),
          });
        }

        // 2. Despacho directo a Distribuidor / Mayorista
        if (input.toDistributorQty > 0) {
          MOCK_MOVEMENTS.push({
            id: MOCK_MOVEMENTS.length > 0 ? Math.max(...MOCK_MOVEMENTS.map((m: any) => m.id || 0)) + 1 : 1,
            productId: input.productId,
            type: "exit",
            quantity: input.toDistributorQty,
            batchNumber: input.batchNumber,
            reason: `Despacho directo Producción Lote #${input.batchNumber} → Distribuidor${input.distributorName ? ` (${input.distributorName})` : ""}`,
            notes: input.notes || undefined,
            userId,
            createdAt: new Date(),
          });
        }

        // 3. Unidades defectuosas / merma de producción
        if (input.defectiveQty > 0) {
          MOCK_MOVEMENTS.push({
            id: MOCK_MOVEMENTS.length > 0 ? Math.max(...MOCK_MOVEMENTS.map((m: any) => m.id || 0)) + 1 : 1,
            productId: input.productId,
            type: "waste",
            quantity: input.defectiveQty,
            batchNumber: input.batchNumber,
            reason: `Merma Producción Lote #${input.batchNumber}: ${input.defectiveQty} uds. defectuosas`,
            notes: input.notes || undefined,
            userId,
            createdAt: new Date(),
          });
        }

        // 4. Saldo pendiente en cámara de Producción
        if (input.pendingPlantQty > 0) {
          const prodInv = MOCK_PRODUCTION_INVENTORY.find((p: any) => p.productId === input.productId);
          if (prodInv) {
            prodInv.quantity = (prodInv.quantity || 0) + input.pendingPlantQty;
            prodInv.lastUpdated = new Date();
          } else {
            MOCK_PRODUCTION_INVENTORY.push({
              id: MOCK_PRODUCTION_INVENTORY.length > 0 ? Math.max(...MOCK_PRODUCTION_INVENTORY.map((p: any) => p.id || 0)) + 1 : 1,
              productId: input.productId,
              quantity: input.pendingPlantQty,
              lastUpdated: new Date(),
            });
          }
        }

        // 5. Descuento de insumos de empaque (desde selección explícita o Receta BOM) + cálculo de costo real
        const recipe = MOCK_PRODUCT_RECIPES.find((r: any) => r.finishedProductId === input.productId);
        const packagingList =
          input.packagingDeductions && input.packagingDeductions.length > 0
            ? input.packagingDeductions.filter((p) => p.quantity > 0)
            : (recipe?.items || [])
                .filter((rItem: any) => rItem.stage === "packaging" && totalProducedUnits > 0)
                .map((rItem: any) => ({
                  productId: rItem.ingredientProductId,
                  quantity: Math.round(rItem.quantityPerUnit * totalProducedUnits * 1000) / 1000,
                }));

        let packagingCostCents = 0;
        for (const pack of packagingList) {
          const packProd = MOCK_PRODUCTS.find((p: any) => p.id === pack.productId);
          if (!packProd) continue;
          packagingCostCents += Math.round(Number(packProd.price || 0) * pack.quantity);

          const packLots = MOCK_INVENTORY.filter((i: any) => i.productId === pack.productId && (i.branchId || 1) === activeBranchId);
          let rem = pack.quantity;
          for (const l of packLots) {
            if (rem <= 0) break;
            const take = Math.min(Math.max(0, Number(l.quantity || 0)), rem);
            if (take > 0) {
              l.quantity = Number((l.quantity - take).toFixed(3));
              l.lastUpdated = new Date();
              rem -= take;
            }
          }
          if (rem > 0 && packLots.length > 0) {
            packLots[0].quantity = Number((Number(packLots[0].quantity || 0) - rem).toFixed(3));
            packLots[0].lastUpdated = new Date();
          }

          MOCK_MOVEMENTS.push({
            id: MOCK_MOVEMENTS.length > 0 ? Math.max(...MOCK_MOVEMENTS.map((m: any) => m.id || 0)) + 1 : 1,
            productId: pack.productId,
            type: "exit",
            quantity: pack.quantity,
            batchNumber: input.batchNumber,
            reason: `Consumo empaque Lote #${input.batchNumber} (${prod.name})`,
            userId,
            createdAt: new Date(),
          });
        }

        // 6. Costeo unitario real (BOM o insumos + empaque del lote)
        let unitCostCents = 0;
        if (recipe && recipe.items?.length > 0) {
          const recIngCost = recipe.items.reduce((sum: number, item: any) => {
            const ing = MOCK_PRODUCTS.find((p: any) => p.id === item.ingredientProductId);
            return sum + Math.round(Number(ing?.price || 0) * Number(item.quantityPerUnit || 0));
          }, 0);
          unitCostCents = recIngCost + Number(recipe.indirectCostCents || 0);
        } else if ((input.rawMaterialCostCents || 0) + packagingCostCents > 0) {
          unitCostCents = Math.round(((input.rawMaterialCostCents || 0) + packagingCostCents) / goodUnits);
        }

        if (unitCostCents > 0) {
          prod.price = unitCostCents;
          prod.updatedAt = new Date();
        }

        syncMocksToDisk();
        return { success: true, transferNumber, unitCostCents };
      }

      // Modo MySQL
      const [prod] = await db.select().from(products).where(eq(products.id, input.productId)).limit(1);
      if (!prod) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Producto no encontrado en el módulo Productos" });
      }

      if (input.toStoreQty > 0) {
        const [lotStock] = await db
          .select()
          .from(inventory)
          .where(and(eq(inventory.productId, input.productId), eq(inventory.batchNumber, input.batchNumber)))
          .limit(1);

        if (lotStock) {
          await db.update(inventory)
            .set({
              quantity: lotStock.quantity + input.toStoreQty,
              expiryDate: parsedExpiry || lotStock.expiryDate,
              lastUpdated: new Date(),
            })
            .where(eq(inventory.id, lotStock.id));
        } else {
          await db.insert(inventory).values({
            productId: input.productId,
            quantity: input.toStoreQty,
            batchNumber: input.batchNumber,
            expiryDate: parsedExpiry,
          });
        }

        const [transferRes] = await db.insert(inventoryTransfers).values({
          transferNumber,
          direction: "to_general",
          status: "completed",
          userId,
          notes: `Traspaso Producción Lote #${input.batchNumber}${input.notes ? ` - ${input.notes}` : ""}`,
        });
        await db.insert(inventoryTransferItems).values({
          transferId: transferRes.insertId,
          productId: input.productId,
          quantity: input.toStoreQty,
          productName: prod.name,
          productUnit: prod.unit || "unidad",
        });

        await db.insert(inventoryMovements).values({
          productId: input.productId,
          type: "entry",
          quantity: input.toStoreQty,
          batchNumber: input.batchNumber,
          reason: `Traspaso Producción Lote #${input.batchNumber} → Tienda (${transferNumber})`,
          userId,
        });
      }

      if (input.toDistributorQty > 0) {
        await db.insert(inventoryMovements).values({
          productId: input.productId,
          type: "exit",
          quantity: input.toDistributorQty,
          batchNumber: input.batchNumber,
          reason: `Despacho directo Producción Lote #${input.batchNumber} → Distribuidor${input.distributorName ? ` (${input.distributorName})` : ""}`,
          userId,
        });
      }

      if (input.defectiveQty > 0) {
        await db.insert(inventoryMovements).values({
          productId: input.productId,
          type: "exit",
          quantity: input.defectiveQty,
          batchNumber: input.batchNumber,
          reason: `Merma Producción Lote #${input.batchNumber}: ${input.defectiveQty} uds. defectuosas`,
          userId,
        });
      }

      if (input.pendingPlantQty > 0) {
        const [prodStock] = await db.select().from(productionInventory).where(eq(productionInventory.productId, input.productId)).limit(1);
        if (prodStock) {
          await db.update(productionInventory)
            .set({ quantity: prodStock.quantity + input.pendingPlantQty })
            .where(eq(productionInventory.id, prodStock.id));
        } else {
          await db.insert(productionInventory).values({
            productId: input.productId,
            quantity: input.pendingPlantQty,
          });
        }
      }

      // Descuento de empaque y cálculo de costo en MySQL
      const packItems = (input.packagingDeductions || []).filter((p) => p.quantity > 0);
      let mysqlPackCost = 0;
      for (const pack of packItems) {
        const [packProd] = await db.select().from(products).where(eq(products.id, pack.productId)).limit(1);
        if (packProd) mysqlPackCost += Math.round(Number(packProd.price || 0) * pack.quantity);

        const [packInv] = await db.select().from(inventory).where(eq(inventory.productId, pack.productId)).limit(1);
        if (packInv) {
          await db.update(inventory)
            .set({ quantity: packInv.quantity - pack.quantity, lastUpdated: new Date() })
            .where(eq(inventory.id, packInv.id));
        }
        await db.insert(inventoryMovements).values({
          productId: pack.productId,
          type: "exit",
          quantity: pack.quantity,
          batchNumber: input.batchNumber,
          reason: `Consumo empaque Lote #${input.batchNumber} (${prod.name})`,
          userId,
        });
      }

      const unitCostCents =
        (input.rawMaterialCostCents || 0) + mysqlPackCost > 0
          ? Math.round(((input.rawMaterialCostCents || 0) + mysqlPackCost) / goodUnits)
          : 0;
      if (unitCostCents > 0) {
        await db.update(products).set({ price: unitCostCents }).where(eq(products.id, input.productId));
      }

      return { success: true, transferNumber, unitCostCents };
    }),

  transferToGeneral: adminProcedure
    .input(z.object({
      items: z.array(z.object({
        productId: z.number(),
        quantity: z.number(),
      })),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      // @ts-ignore
      const userId = ctx.user?.id || 1;
      const transferNumber = `TRN-${Date.now().toString().slice(-6)}`;

      if (!db) {
        for (const item of input.items) {
          const prodStock = MOCK_PRODUCTION_INVENTORY.find((p: any) => p.productId === item.productId);
          if (!prodStock || (prodStock.quantity || 0) < item.quantity) {
            throw new TRPCError({ code: "BAD_REQUEST", message: `Stock insuficiente en planta para el producto ID ${item.productId}` });
          }
          prodStock.quantity -= item.quantity;
          prodStock.lastUpdated = new Date();

          const activeBranchId = ctx.branchId || 1;
          const genStock = MOCK_INVENTORY.find((i: any) => i.productId === item.productId && (i.branchId || 1) === activeBranchId);
          if (genStock) {
            genStock.quantity = (genStock.quantity || 0) + item.quantity;
            genStock.lastUpdated = new Date();
          } else {
            MOCK_INVENTORY.push({
              id: MOCK_INVENTORY.length > 0 ? Math.max(...MOCK_INVENTORY.map((i: any) => i.id || 0)) + 1 : 1,
              productId: item.productId,
              branchId: activeBranchId,
              quantity: item.quantity,
              minStock: 5,
              isVisible: 1,
              lastUpdated: new Date(),
            });
          }

          MOCK_MOVEMENTS.push({
            id: MOCK_MOVEMENTS.length > 0 ? Math.max(...MOCK_MOVEMENTS.map((m: any) => m.id || 0)) + 1 : 1,
            productId: item.productId,
            type: "entry",
            quantity: item.quantity,
            reason: `Traspaso desde Producción (${transferNumber})`,
            notes: input.notes || undefined,
            userId,
            createdAt: new Date(),
          });
        }
        syncMocksToDisk();
        return { success: true, transferNumber };
      }

      const pool = (db as any).session?.client || (global as any)._pool;
      if (!pool) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: "No connection pool" });

      try {
        // 1. Crear el registro del traspaso
        const [transferRes] = await db.insert(inventoryTransfers).values({
          transferNumber,
          direction: 'to_general',
          status: 'completed',
          userId: userId,
          notes: input.notes || 'Traspaso automático desde planta',
        });
        const transferId = transferRes.insertId;

        for (const item of input.items) {
          // 2. Restar de inventario de producción
          const [prodStock] = await db.select().from(productionInventory).where(eq(productionInventory.productId, item.productId));
          if (!prodStock || prodStock.quantity < item.quantity) {
            throw new Error(`Stock insuficiente en planta para el producto ID ${item.productId}`);
          }
          await db.update(productionInventory)
            .set({ quantity: prodStock.quantity - item.quantity })
            .where(eq(productionInventory.id, prodStock.id));

          // 3. Sumar al inventario general
          const [genStock] = await db.select().from(inventory).where(eq(inventory.productId, item.productId));
          if (genStock) {
            await db.update(inventory)
              .set({ quantity: genStock.quantity + item.quantity })
              .where(eq(inventory.id, genStock.id));
          } else {
            await db.insert(inventory).values({
              productId: item.productId,
              quantity: item.quantity,
            });
          }

          // 4. Registrar items del traspaso
          const product = await db.query.products.findFirst({
            where: eq(products.id, item.productId)
          });
          await db.insert(inventoryTransferItems).values({
            transferId,
            productId: item.productId,
            quantity: item.quantity,
            productName: product?.name || 'Desconocido',
            productUnit: product?.unit || 'uds',
          });

          // 5. Registrar movimiento en Kardex de Planta
          if (pool && product) {
            await pool.execute(
              'INSERT INTO kefir_movements (productId, productName, category, previousQuantity, newQuantity, changeAmount, reason) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [
                product.id.toString(),
                product.name,
                product.category,
                prodStock.quantity,
                prodStock.quantity - item.quantity,
                -item.quantity,
                `Traspaso a General #${transferNumber}`
              ]
            ).catch(console.error);
          }
        }

        return { success: true, transferNumber };
      } catch (e: any) {
        console.error("[Transfer] Error:", e);
        throw new TRPCError({ code: 'BAD_REQUEST', message: e.message });
      }
    }),

  migrateLocalData: adminProcedure
    .input(z.object({
      inventory: z.array(z.object({
        name: z.string(),
        quantity: z.number(),
        category: z.string().optional(),
        unit: z.string().optional(),
      })),
      batches: z.array(z.object({
        id: z.string(),
        type: z.string().optional(),
        status: z.string().optional(),
        date: z.string().optional(),
        notes: z.string().optional(),
      })).optional(),
      products: z.array(z.object({
        id: z.string().optional(),
        name: z.string(),
        sellPrice: z.number().optional(),
        unit: z.string().optional(),
        volume: z.number().optional(),
        flavor: z.string().optional(),
        type: z.string().optional(),
      })).optional()
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: "No hay conexión con la base de datos" });

      const productsData = await db.select().from(products);

      // 0. Sincronizar Catálogo de Productos
      if (input.products && input.products.length > 0) {
        for (const localProduct of input.products) {
          const nameLower = localProduct.name.toLowerCase().trim();
          let matched = productsData.find((p: any) => p.name.toLowerCase().trim() === nameLower);

          if (!matched) {
            // No existe el producto en el catálogo SQL, lo creamos de forma automática
            const code = localProduct.id && localProduct.id.startsWith("PROD-") 
              ? localProduct.id 
              : `PROD-${String(productsData.length + 1).padStart(3, '0')}`;
              
            const salePrice = localProduct.sellPrice || 0;
            const volumeMl = localProduct.volume || (localProduct.name.toLowerCase().includes("1l") ? 1000 : 500);
            const presUnit = localProduct.unit || "ml";

            try {
              const pool = (db as any).session?.client || (global as any)._pool;
              if (pool) {
                const sqlInsert = `
                  INSERT INTO products (code, name, category, price, salePrice, wholesalePrice, discountPrice,
                    wholesaleDiscountType, wholesaleDiscountValue, unit, presentationQuantity, presentationUnit,
                    presentationVolumeMl, presentationWeightGr, productionRole, storageLocation, supplierName,
                    productionNotes, status, imageUrl)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `;
                const params = [
                  code,
                  localProduct.name,
                  "finished_product",
                  0, // price
                  Math.round(salePrice * 100), // salePrice en centavos
                  Math.round(salePrice * 100), // wholesalePrice
                  Math.round(salePrice * 100), // discountPrice
                  "percentage",
                  0,
                  "unidad",
                  1,
                  presUnit,
                  presUnit === "ml" ? volumeMl : 0,
                  presUnit === "g" ? volumeMl : 0,
                  "finished_good",
                  "Inventario General",
                  "Producción",
                  "Creado automáticamente en la sincronización de producción",
                  "active",
                  null
                ];

                console.log("[DB Migration] Auto-creating product in SQL:", localProduct.name, "SKU:", code);
                const [resInsert] = await pool.execute(sqlInsert, params) as any;
                const newProductId = resInsert?.insertId;

                if (newProductId) {
                  // Crear automáticamente el registro en la tabla de inventario general con stock 0
                  await pool.execute(
                    `INSERT INTO inventory (productId, quantity, minStock) VALUES (?, 0, 5)`,
                    [newProductId]
                  );
                  
                  // Agregar el producto recién creado a productsData en memoria
                  productsData.push({
                    id: newProductId,
                    code,
                    name: localProduct.name,
                    category: "finished_product",
                    unit: "unidad",
                    presentationQuantity: 1,
                    presentationUnit: presUnit,
                    presentationVolumeMl: presUnit === "ml" ? volumeMl : 0,
                    presentationWeightGr: presUnit === "g" ? volumeMl : 0,
                    productionRole: "finished_good"
                  });
                }
              }
            } catch (err) {
              console.error("[DB Migration] Error auto-creating product:", localProduct.name, err);
            }
          }
        }
      }

      // 1. Sincronizar Inventario de Planta
      for (const item of input.inventory) {
        if (item.quantity < 0) continue;

        const nameLower = item.name.toLowerCase().trim();
        const matchedProduct = productsData.find((p: any) => p.name.toLowerCase().trim() === nameLower);

        if (matchedProduct) {
          const [existingStock] = await db.select().from(productionInventory).where(eq(productionInventory.productId, matchedProduct.id));
          if (existingStock) {
            await db.update(productionInventory)
              .set({ quantity: item.quantity, lastUpdated: new Date() })
              .where(eq(productionInventory.id, existingStock.id));
          } else {
            await db.insert(productionInventory).values({
              productId: matchedProduct.id,
              quantity: item.quantity,
            });
          }

          // Registrar el cambio en kefir_movements para que aparezca en el Kardex
          const pool = (db as any).session?.client || (global as any)._pool;
          if (pool) {
            await pool.execute(
              'INSERT INTO kefir_movements (productId, productName, category, previousQuantity, newQuantity, changeAmount, reason) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [
                matchedProduct.id.toString(),
                matchedProduct.name,
                matchedProduct.category,
                0,
                item.quantity,
                item.quantity,
                'Sincronización inicial desde navegador'
              ]
            ).catch(console.error);
          }
        }
      }

      // 2. Sincronizar Lotes
      if (input.batches && input.batches.length > 0) {
        // @ts-ignore
        const userId = ctx.user?.id || 1;
        for (const batch of input.batches) {
          const batchNumber = batch.id || `ELAB-MIG-${Math.floor(Math.random() * 1000)}`;
          const [existingBatch] = await db.select().from(productionBatches).where(eq(productionBatches.batchNumber, batchNumber));
          if (!existingBatch) {
            const batchType = batch.type === 'lavado' || batch.type === 'nodule_washing' ? 'nodule_washing' : 'kefir_production';
            const batchStatus = batch.status === 'completado' || batch.status === 'completed' ? 'completed' : 'in_progress';
            await db.insert(productionBatches).values({
              batchNumber,
              type: batchType,
              status: batchStatus,
              startDate: batch.date ? new Date(batch.date) : new Date(),
              endDate: batchStatus === 'completed' ? new Date() : null,
              registeredBy: userId,
              notes: batch.notes || 'Migrado desde localstorage del navegador',
            });
          }
        }
      }

      return { success: true };
    }),

  // ==========================================
  // LEGACY ENDPOINTS (Backward Compatibility)
  // Para clientes antiguos que tengan el caché del navegador sin actualizar
  // ==========================================
  getKefirStorage: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return [];

    try {
      const pool = (db as any).session?.client || (global as any)._pool;

      // 1. Intentar obtener datos de production_inventory (fuente de verdad principal)
      let items: any[] = [];

      if (pool) {
        try {
          const [prodRows] = await pool.execute(`
            SELECT pi.productId as id, p.name, pi.quantity, p.unit, p.category, p.price as costPerUnit,
                   p.presentationQuantity, p.presentationUnit, p.presentationVolumeMl,
                   p.presentationWeightGr, p.productionRole
            FROM production_inventory pi
            INNER JOIN products p ON pi.productId = p.id
          `);

          console.log(`[getKefirStorage] production_inventory: ${prodRows?.length || 0} items`);

          if (Array.isArray(prodRows) && prodRows.length > 0) {
            items = prodRows.map((row: any) => ({
              id: row.id,
              name: row.name,
              quantity: row.quantity,
              unit: row.unit || 'uds',
              minStock: 5,
              category: row.category,
              costPerUnit: row.costPerUnit,
              presentationQuantity: row.presentationQuantity || 1,
              presentationUnit: row.presentationUnit || row.unit || 'unidad',
              presentationVolumeMl: row.presentationVolumeMl || 0,
              presentationWeightGr: row.presentationWeightGr || 0,
              productionRole: row.productionRole || 'none',
            }));
          } else {
            // FALLBACK: Si no hay nada en production_inventory, buscar en inventory_transfer_items
            const [transferRows] = await pool.execute(`
              SELECT it.productId as id, p.name, it.quantity, p.unit, p.category, p.price as costPerUnit,
                     p.presentationQuantity, p.presentationUnit, p.presentationVolumeMl,
                     p.presentationWeightGr, p.productionRole
              FROM inventory_transfer_items it
              INNER JOIN inventory_transfers t ON it.transferId = t.id
              INNER JOIN products p ON it.productId = p.id
              WHERE t.direction = 'to_production' AND t.status = 'completed'
            `);

            if (Array.isArray(transferRows)) {
              console.log(`[getKefirStorage] inventory_transfer_items: ${transferRows.length} items found`);
              const agg = new Map();
              for (const row of transferRows) {
                const current = agg.get(row.id) || {
                  id: row.id, name: row.name, quantity: 0, unit: row.unit || 'uds',
                  minStock: 5, category: row.category, costPerUnit: row.costPerUnit,
                  presentationQuantity: row.presentationQuantity || 1,
                  presentationUnit: row.presentationUnit || row.unit || 'unidad',
                  presentationVolumeMl: row.presentationVolumeMl || 0,
                  presentationWeightGr: row.presentationWeightGr || 0,
                  productionRole: row.productionRole || 'none'
                };
                current.quantity += row.quantity;
                agg.set(row.id, current);
              }
              items = Array.from(agg.values());
              console.log(`[getKefirStorage] Fallback aggregated: ${items.length} items`);
            }
          }
        } catch (e) {
          console.error("Error reading production inventory:", e);
        }
      }

      // 2. Formatear los datos como el JSON que el módulo de Kefir espera (kefir_inventory_v3)
      const inventoryJson = JSON.stringify(items);
      console.log(`[getKefirStorage] Final result: ${items.length} items`);

      // Retornamos un objeto que simula la tabla kefir_storage para mantener compatibilidad con el frontend
      return {
        "kefir_inventory_v3": inventoryJson
      };
    } catch (e) {
      console.error("Error synthesizing kefir storage from production inventory:", e);
      return [];
    }
  }),

  setKefirStorage: adminProcedure
    .input(z.object({
      key: z.string(),
      value: z.string()
    }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) return { success: false, error: "No DB" };

      const pool = (db as any).session?.client || (global as any)._pool;
      if (!pool) return { success: false, error: "No connection pool" };

      try {
        // 1. Guardar siempre en la tabla de respaldo kefir_storage (Legacy)
        await pool.execute(
          `INSERT INTO kefir_storage (storage_key, storage_value)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE storage_value = VALUES(storage_value), updatedAt = CURRENT_TIMESTAMP`,
          [input.key, input.value]
        );

        // 2. Si la llave es el inventario, sincronizar con la tabla productionInventory (La Verdad)
        if (input.key === "kefir_inventory_v3") {
          const parsed = JSON.parse(input.value);
          const items = Array.isArray(parsed) ? parsed : (parsed && typeof parsed === "object" ? Object.values(parsed) : []);

          for (const item of items) {
            const productId = Number(item.id);
            if (!isNaN(productId) && productId > 0) {
              const [existing] = await db.select().from(productionInventory).where(eq(productionInventory.productId, productId));
              if (existing) {
                await db.update(productionInventory)
                  .set({ quantity: Math.max(0, Number(item.quantity || 0)) })
                  .where(eq(productionInventory.id, existing.id));
              } else {
                await db.insert(productionInventory).values({
                  productId,
                  quantity: Math.max(0, Number(item.quantity || 0)),
                });
              }
            }
          }
        }
        return { success: true };
      } catch (e) {
        console.error("Error setting kefir storage:", e);
        return { success: false, error: String(e) };
      }
    }),

  debugKefirData: adminProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { error: "No DB" };

    const pool = (db as any).session?.client || (global as any)._pool;
    if (!pool) return { error: "No pool" };

    try {
      // production_inventory
      const [prodRows] = await pool.execute('SELECT * FROM production_inventory');

      // inventory_transfer_items
      const [transferRows] = await pool.execute('SELECT * FROM inventory_transfer_items');

      // products
      const [products] = await pool.execute('SELECT id, name, category, productionRole FROM products');

      // inventory_transfers
      const [transfers] = await pool.execute('SELECT * FROM inventory_transfers ORDER BY id DESC LIMIT 5');

      return {
        production_inventory: prodRows,
        inventory_transfer_items: transferRows,
        products: products,
        inventory_transfers: transfers
      };
    } catch (e) {
      return { error: String(e) };
    }
  }),

  validateParity: adminProcedure.mutation(async () => {
    const db = await getDb();
    if (!db) return { success: false, error: "No DB" };

    try {
      const allProducts = await db.select().from(products);
      const milkProduct = allProducts.find((p: any) => p.name.toLowerCase().includes('leche') && p.productionRole === 'finished_good')
                        || allProducts.find((p: any) => p.productionRole === 'finished_good');
      const inputProduct = allProducts.find((p: any) => p.productionRole === 'milk' || p.name.toLowerCase().includes('insumo'))
                         || allProducts.find((p: any) => p.productionRole === 'none');

      if (!milkProduct || !inputProduct) return { success: false, error: "No se encontraron productos de prueba" };

      const batchNumber = `PARITY-TEST-${Date.now()}`;
      const [batchResult] = await db.insert(productionBatches).values({
        batchNumber,
        type: 'kefir_production',
        status: 'in_progress',
        registeredBy: 1,
        notes: 'Validacion de paridad',
      });
      const batchId = batchResult.insertId;

      const outputQty = 10;
      const inputQty = 5;

      await db.update(productionBatches).set({ status: 'completed', endDate: new Date() }).where(eq(productionBatches.id, batchId));
      await db.insert(productionOutputs).values({ batchId, productId: milkProduct.id, quantity: outputQty });

      const [prodStock] = await db.select().from(productionInventory).where(eq(productionInventory.productId, milkProduct.id));
      const startProdQty = prodStock?.quantity || 0;
      if (prodStock) {
        await db.update(productionInventory).set({ quantity: startProdQty + outputQty }).where(eq(productionInventory.id, prodStock.id));
      } else {
        await db.insert(productionInventory).values({ productId: milkProduct.id, quantity: outputQty });
      }

      await db.insert(productionInputs).values({ batchId, productId: inputProduct.id, quantity: inputQty });
      const [genStock] = await db.select().from(inventory).where(eq(inventory.productId, inputProduct.id));
      if (genStock) {
        await db.update(inventory).set({ quantity: Math.max(0, genStock.quantity - inputQty) }).where(eq(inventory.id, genStock.id));
      }

      await db.insert(inventoryMovements).values({
        productId: inputProduct.id,
        type: 'exit',
        quantity: inputQty,
        reason: `Validacion paridad #${batchNumber}`,
        userId: 1,
      });

      const [finalProd] = await db.select().from(productionInventory).where(eq(productionInventory.productId, milkProduct.id));
      const [finalGen] = await db.select().from(inventory).where(eq(inventory.productId, inputProduct.id));

      const success = finalProd.quantity === (startProdQty + outputQty) && finalGen.quantity === Math.max(0, (genStock?.quantity || 0) - inputQty);

      return {
        success,
        details: {
          batch: batchNumber,
          productionStock: { initial: startProdQty, final: finalProd.quantity, expected: startProdQty + outputQty },
          generalStock: { initial: genStock?.quantity || 0, final: finalGen.quantity, expected: Math.max(0, (genStock?.quantity || 0) - inputQty) }
        }
      };
    } catch (e) {
      return { success: false, error: String(e) };
    }
  })

});

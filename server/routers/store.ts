import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { checkRateLimit, getClientIp } from "../_core/rateLimit";
import { TRPCError } from "@trpc/server";
import {
  MOCK_PRODUCTS,
  MOCK_INVENTORY,
  MOCK_ORDERS,
  MOCK_ORDER_ITEMS,
  MOCK_CUSTOMERS,
  syncMocksToDisk,
  getStoreSettings,
  getDb,
} from "../db";
import * as schema from "../../drizzle/schema";
import { eq, desc, and } from "drizzle-orm";
import { scoreProductSearchMatch } from "../../shared/search";
import { computePackStock, parsePackItems } from "../../shared/storeCategories";

function buildStockMap(allInvRows: any[]): Record<number, number> {
  const stockByProductId: Record<number, number> = {};
  for (const row of allInvRows) {
    const pid = Number(row.productId || 0);
    if (!pid) continue;
    stockByProductId[pid] = (stockByProductId[pid] || 0) + Number(row.quantity || 0);
  }
  return stockByProductId;
}

function enrichStoreProduct(
  prod: any,
  productById: Map<number, any>,
  stockByProductId: Record<number, number>
) {
  const directStock = stockByProductId[prod.id] || 0;
  const parsedPackItems = parsePackItems(prod.packItemsJson);
  const packComponents = parsedPackItems
    .map((item) => {
      const comp = productById.get(item.productId);
      if (!comp) return null;
      return {
        id: comp.id,
        name: comp.name,
        imageUrl: comp.imageUrl,
        salePrice: Number(comp.salePrice || 0),
        discountPrice: Number(comp.discountPrice || 0),
        quantity: item.quantity,
        stock: stockByProductId[comp.id] || 0,
        unit: comp.unit,
        presentationQuantity: comp.presentationQuantity,
        presentationUnit: comp.presentationUnit,
        benefits: comp.benefits,
        symptoms: comp.symptoms,
      };
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const packRegularTotal = packComponents.reduce((sum, comp) => {
    const unitPrice =
      comp.discountPrice > 0 && comp.discountPrice < comp.salePrice
        ? comp.discountPrice
        : comp.salePrice;
    return sum + unitPrice * comp.quantity;
  }, 0);

  const effectivePrice =
    (prod.discountPrice || 0) > 0 && prod.discountPrice < prod.salePrice
      ? prod.discountPrice
      : prod.salePrice || 0;

  const packSavings =
    packRegularTotal > 0 && effectivePrice > 0
      ? Math.max(0, packRegularTotal - effectivePrice)
      : 0;

  const computedStock =
    parsedPackItems.length > 0 && directStock <= 0
      ? computePackStock(parsedPackItems, stockByProductId)
      : directStock;

  return {
    ...prod,
    stock: computedStock,
    hasDiscount: (prod.discountPrice || 0) > 0 && prod.discountPrice < prod.salePrice,
    savingsAmount: (prod.discountPrice || 0) > 0 ? prod.salePrice - prod.discountPrice : 0,
    packComponents,
    packRegularTotal,
    packSavings,
  };
}

const CATEGORIES_META = [
  {
    slug: "proteinas",
    storefrontCategory: "proteinas",
    name: "Proteínas",
    eyebrow: "Masa muscular y recuperación",
    description: "Proteínas vegetales puras, colágeno marino bioactivo y caseína para una óptima nutrición.",
    tint: "#E4F7EE", // Menta suave
    iconColor: "#005E31",
  },
  {
    slug: "vitaminas-y-minerales",
    storefrontCategory: "vitaminas_minerales",
    name: "Vitaminas y Minerales",
    eyebrow: "Nutrición esencial biodisponible",
    description: "Citrato de magnesio, Vitamina D3+K2 quelada y antioxidantes celulares para vitalidad diaria.",
    tint: "#FDF2E9", // Coral suave
    iconColor: "#C93E00",
  },
  {
    slug: "bienestar-natural",
    storefrontCategory: "bienestar_natural",
    name: "Bienestar Natural",
    eyebrow: "Adaptógenos y nootrópicos",
    description: "Ashwagandha KSM-66, Melena de León, probióticos y fórmulas herbales para equilibrio y descanso.",
    tint: "#EBF5FB", // Azul salvia suave
    iconColor: "#3FAE81",
  },
  {
    slug: "packs",
    storefrontCategory: "packs",
    name: "Packs y Tratamientos",
    eyebrow: "Sinergia con descuento",
    description: "Combinaciones clínicas y curas de 30 a 90 días diseñadas para objetivos específicos de salud.",
    tint: "#E8F8F5", // Verde bosque claro
    iconColor: "#003D20",
  },
];

export const storeRouter = router({
  // 1. Configuración pública de la tienda
  getSettings: publicProcedure.query(async () => {
    return await getStoreSettings();
  }),

  // 2. Categorías con conteo REAL de productos desde la base de datos
  listCategories: publicProcedure.query(async () => {
    const db = await getDb();
    let allProducts: any[] = [];

    if (db) {
      try {
        allProducts = await db.select().from(schema.products).where(eq(schema.products.status, "active"));
      } catch (e) {
        allProducts = MOCK_PRODUCTS.filter((p: any) => p.status === "active");
      }
    } else {
      allProducts = MOCK_PRODUCTS.filter((p: any) => p.status === "active");
    }

    const publishedProducts = allProducts.filter(
      (p: any) => p.inCatalog === 1 && p.category === "finished_product"
    );

    return CATEGORIES_META.map(cat => {
      const count = publishedProducts.filter(p => p.storefrontCategory === cat.storefrontCategory).length;
      return {
        ...cat,
        count,
      };
    });
  }),

  // 3. Listado público de productos con filtros
  listProducts: publicProcedure
    .input(
      z.object({
        category: z.string().optional(),
        subcategory: z.string().optional(),
        tag: z.string().optional(),
        search: z.string().optional(),
        onlyDiscounted: z.boolean().optional(),
        isFeatured: z.boolean().optional(),
        onlyNew: z.boolean().optional(),
        sortBy: z.string().optional(),
        limit: z.number().min(1).max(100).default(50),
        offset: z.number().min(0).default(0),
      })
    )
    .query(async ({ input }) => {
      const db = await getDb();
      let allProducts: any[] = [];

      if (db) {
        try {
          allProducts = await db.select().from(schema.products).where(eq(schema.products.status, "active"));
        } catch (e) {
          allProducts = MOCK_PRODUCTS.filter((p: any) => p.status === "active");
        }
      } else {
        allProducts = MOCK_PRODUCTS.filter((p: any) => p.status === "active");
      }

      // Asociar stock real desde tabla inventory y filtrar exclusivamente productos publicados en Catálogo
      const allInvRows = db ? await db.select().from(schema.inventory) : MOCK_INVENTORY;
      const stockByProductId = buildStockMap(allInvRows);
      const productById = new Map<number, any>(allProducts.map((p: any) => [p.id, p]));

      const productsWithStock = allProducts
        .filter(
          (p: any) =>
            p.inCatalog === 1 &&
            p.category === "finished_product"
        )
        .map((prod) => enrichStoreProduct(prod, productById, stockByProductId));

      let filtered = productsWithStock;

      if (input.category) {
        const catKey = input.category === "vitaminas-y-minerales" ? "vitaminas_minerales" : input.category === "bienestar-natural" ? "bienestar_natural" : input.category;
        filtered = filtered.filter(p => p.storefrontCategory === catKey);
      }

      if (input.subcategory) {
        filtered = filtered.filter(p => p.storefrontSubcategory === input.subcategory);
      }

      if (input.tag) {
        filtered = filtered.filter(p => p.tags && p.tags.includes(input.tag!));
      }

      if (input.search) {
        const searchTerm = input.search;
        filtered = filtered
          .map((p) => ({
            product: p,
            score: scoreProductSearchMatch(p, searchTerm, p.packComponents || []),
          }))
          .filter((entry) => entry.score > 0)
          .sort((a, b) => b.score - a.score)
          .map((entry) => entry.product);
      }

      if (input.onlyDiscounted) {
        filtered = filtered.filter(p => p.hasDiscount);
      }

      if (input.isFeatured) {
        filtered = filtered.filter(p => p.isFeatured === 1);
      }

      if (input.onlyNew) {
        // Filtrar productos marcados como nuevos o de reciente incorporación
        filtered = filtered.filter(p => {
          const tags = (p.tags || "").split(",").map((t: string) => t.trim());
          return tags.includes("nuevo") || (p.id >= 39);
        });
        filtered = [...filtered].sort((a, b) => {
          const timeA = a.createdAt ? new Date(a.createdAt).getTime() : a.id;
          const timeB = b.createdAt ? new Date(b.createdAt).getTime() : b.id;
          return timeB - timeA;
        });
      }

      const total = filtered.length;
      const paginated = filtered.slice(input.offset, input.offset + input.limit);

      return {
        products: paginated,
        total,
      };
    }),

  // 4. Detalle de producto por ID
  getProductById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const db = await getDb();
      let product: any = null;

      if (db) {
        try {
          const res = await db.select().from(schema.products).where(eq(schema.products.id, input.id)).limit(1);
          product = res[0] || null;
        } catch (e) {
          product = MOCK_PRODUCTS.find((p: any) => p.id === input.id) || null;
        }
      } else {
        product = MOCK_PRODUCTS.find((p: any) => p.id === input.id) || null;
      }

      if (!product || product.status !== "active" || product.inCatalog !== 1) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Producto no disponible en el catálogo de la tienda" });
      }

      // Stock real + componentes de pack y packs recomendados que incluyen este producto
      const allSource = db ? await db.select().from(schema.products) : MOCK_PRODUCTS;
      const allInvRows = db ? await db.select().from(schema.inventory) : MOCK_INVENTORY;
      const stockByProductId = buildStockMap(allInvRows);
      const productById = new Map<number, any>(allSource.map((p: any) => [p.id, p]));
      const enrichedProduct = enrichStoreProduct(product, productById, stockByProductId);

      // Packs publicados que incluyen este producto (para sugerir "Ahorra llevándolo en Pack")
      const recommendedPacks = allSource
        .filter(
          (p: any) =>
            p.id !== product.id &&
            p.status === "active" &&
            p.inCatalog === 1 &&
            parsePackItems(p.packItemsJson).some((item) => item.productId === product.id)
        )
        .map((p: any) => enrichStoreProduct(p, productById, stockByProductId))
        .slice(0, 3);

      // Productos relacionados de la misma categoría publicados en catálogo
      const related = allSource
        .filter(
          (p: any) =>
            p.id !== product.id &&
            p.status === "active" &&
            p.inCatalog === 1 &&
            p.storefrontCategory === product.storefrontCategory
        )
        .slice(0, 4);

      return {
        ...enrichedProduct,
        relatedProducts: related,
        recommendedPacks,
      };
    }),

  // 5. Datos para el Mega Menú (columnas y producto/combo destacado)
  getMegaMenuData: publicProcedure.query(async () => {
    const db = await getDb();
    const allSource = db ? await db.select().from(schema.products) : MOCK_PRODUCTS;
    const products = allSource.filter((p: any) => p.status === "active" && p.inCatalog === 1);

    const getFeaturedForCat = (cat: string) => {
      return (
        products.find((p: any) => p.storefrontCategory === cat && p.isFeatured === 1) ||
        products.find((p: any) => p.storefrontCategory === cat) ||
        null
      );
    };

    return {
      proteinas: {
        featured: getFeaturedForCat("proteinas"),
        columns: [
          {
            title: "Por tipo",
            links: [
              { label: "Proteína Vegetal Aislada", subcategory: "proteina_vegetal" },
              { label: "Colágeno Marino Bioactivo", subcategory: "colageno" },
              { label: "Caseína Micelar Noche", subcategory: "caseina" },
              { label: "Aisladas de Alta Pureza", subcategory: "aisladas" },
            ],
          },
          {
            title: "Por objetivo",
            links: [
              { label: "Recuperación Muscular", tag: "recuperacion" },
              { label: "Piel, Articulaciones y Uñas", tag: "articulaciones" },
              { label: "Bajas en Azúcar / Keto", tag: "sin_azucar" },
              { label: "100% Plant-Based", tag: "apto_vegano" },
            ],
          },
        ],
      },
      vitaminas_minerales: {
        featured: getFeaturedForCat("vitaminas_minerales"),
        columns: [
          {
            title: "Más buscados",
            links: [
              { label: "Citrato de Magnesio Puro", subcategory: "magnesio" },
              { label: "Vitamina D3 + K2 MK7", subcategory: "vitamina_d3" },
              { label: "Multivitamínico Esencial", subcategory: "multivitaminico" },
              { label: "Zinc Quelado + Cobre", subcategory: "zinc" },
            ],
          },
          {
            title: "Comprar por especialidad",
            links: [
              { label: "Apto Veganos Certificado", tag: "apto_vegano" },
              { label: "Sin Gluten / Sin Alérgenos", tag: "sin_gluten" },
              { label: "Formulación Liposomal", tag: "liposomal" },
              { label: "Refuerzo Inmunológico", tag: "inmunidad" },
            ],
          },
        ],
      },
      bienestar_natural: {
        featured: getFeaturedForCat("bienestar_natural"),
        columns: [
          {
            title: "Por necesidad",
            links: [
              { label: "Sueño Profundo y Relajación", subcategory: "sueno_relajacion" },
              { label: "Salud Digestiva y Probióticos", subcategory: "digestion" },
              { label: "Inmunidad y Defensas", subcategory: "inmunidad" },
              { label: "Energía y Foco Mental", tag: "enfoque" },
            ],
          },
          {
            title: "Adaptógenos y Hongos",
            links: [
              { label: "Ashwagandha KSM-66", subcategory: "adaptogenos" },
              { label: "Melena de León Nootrópico", subcategory: "adaptogenos" },
              { label: "Rhodiola Rosea Orgánica", subcategory: "adaptogenos" },
              { label: "Moduladores de Estrés", tag: "antiestres" },
            ],
          },
        ],
      },
      packs: {
        featured: getFeaturedForCat("packs"),
        columns: [
          {
            title: "Por objetivo",
            links: [
              { label: "Pack Digestivo y Gástrico", subcategory: "pack_digestivo" },
              { label: "Pack Sueño y Control del Estrés", subcategory: "pack_sueno_estres" },
              { label: "Pack Vitalidad & Energía Diaria", subcategory: "pack_energia" },
              { label: "Pack Inmunidad Blindada", subcategory: "pack_inmunidad" },
              { label: "Pack Belleza Celular & Piel", subcategory: "pack_belleza" },
            ],
          },
          {
            title: "Por duración",
            links: [
              { label: "Curas Intensivas de 30 Días", subcategory: "cura_30_dias" },
              { label: "Tratamiento de 90 Días (Máximo Ahorro)", subcategory: "cura_90_dias" },
              { label: "Combos Especiales con Descuento", tag: "combo" },
            ],
          },
        ],
      },
    };
  }),

  // 6. Creación de Pedido Público (estado "pending", sin descontar inventario, precios validados en servidor)
  createOrder: publicProcedure
    .input(
      z.object({
        customerName: z.string().trim().min(2, "Nombre requerido (mínimo 2 caracteres)").max(120),
        customerPhone: z.string().trim().min(6, "Teléfono / WhatsApp requerido").max(30),
        customerAddress: z.string().trim().max(300).optional(),
        customerCity: z.string().trim().max(100).optional(),
        deliveryZone: z.string().trim().max(120).optional(),
        paymentMethod: z.enum(["cash", "qr", "transfer"]).optional().default("cash"),
        notes: z.string().trim().max(500).optional(),
        items: z.array(
          z.object({
            productId: z.number().int().positive(),
            quantity: z.number().int().min(1).max(999),
            price: z.number().min(0).optional(), // Ignorado: el servidor recalcula el precio oficial
          })
        ).min(1, "El pedido debe contener al menos un producto").max(50),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const clientIp = getClientIp(ctx.req);
      const rate = checkRateLimit(`store_order:${clientIp}`, 10, 10 * 60 * 1000);
      if (!rate.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Demasiados pedidos desde esta conexión. Intenta nuevamente en ${rate.retryAfterSec}s.`,
        });
      }

      const db = await getDb();
      const settings = await getStoreSettings();

      // Resolver precios oficiales en el servidor (nunca confiar en el precio enviado por el cliente)
      const resolvedItems: { productId: number; quantity: number; price: number }[] = [];
      for (const item of input.items) {
        let product: any = MOCK_PRODUCTS.find((p: any) => Number(p.id) === item.productId);
        if (db) {
          const [dbProd] = await db
            .select()
            .from(schema.products)
            .where(eq(schema.products.id, item.productId))
            .limit(1);
          if (dbProd) product = dbProd;
        }
        if (!product || product.status === "inactive" || !product.storefrontCategory || product.storefrontCategory === "none") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Producto #${item.productId} no disponible en tienda online`,
          });
        }
        const salePrice = Number(product.salePrice || 0);
        const discountPrice = Number(product.discountPrice || 0);
        const officialPrice = discountPrice > 0 && discountPrice < salePrice ? discountPrice : salePrice;
        if (officialPrice <= 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: `Producto "${product.name}" no tiene precio válido configurado`,
          });
        }
        resolvedItems.push({
          productId: item.productId,
          quantity: item.quantity,
          price: officialPrice,
        });
      }

      // Calcular precio total oficial
      const totalPrice = resolvedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

      // Generar número de pedido único: VTL-YYYYMMDD-XXXX
      const today = new Date();
      const datePart = today.toISOString().slice(0, 10).replace(/-/g, "");
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `VTL-${datePart}-${randomSuffix}`;
      const zoneValue = input.deliveryZone?.trim() || input.customerCity?.trim() || "Por coordinar";

      // 1. Manejo de Cliente
      let customerId: number;
      const existingCustomer = MOCK_CUSTOMERS.find((c: any) => c.phone === input.customerPhone);
      if (existingCustomer) {
        customerId = existingCustomer.id;
      } else {
        customerId = MOCK_CUSTOMERS.length > 0 ? Math.max(...MOCK_CUSTOMERS.map((c: any) => c.id)) + 1 : 1;
        const newCustomer = {
          id: customerId,
          name: input.customerName,
          phone: input.customerPhone,
          address: input.customerAddress || null,
          zone: zoneValue,
          city: input.customerCity || "Bolivia",
          sourceChannel: "other" as const,
          status: "active" as const,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        MOCK_CUSTOMERS.push(newCustomer);
      }

      // 2. Creación del Pedido en MOCK / BD
      const orderId = MOCK_ORDERS.length > 0 ? Math.max(...MOCK_ORDERS.map((o: any) => o.id)) + 1 : 1;
      const newOrder = {
        id: orderId,
        orderNumber,
        branchId: 1, // Bodega Principal por defecto
        customerId,
        zone: zoneValue,
        status: "pending" as const, // Pendiente de confirmación por el admin
        totalPrice,
        paymentMethod: input.paymentMethod || "cash",
        paymentStatus: "pending" as const,
        sourceChannel: "other" as const, // Tienda Web Pública
        notes: `[TIENDA ONLINE VITALIA] ${input.notes || ""}${input.customerAddress ? ` | Dirección: ${input.customerAddress}` : ""}${zoneValue ? ` | Zona: ${zoneValue}` : ""}`,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      MOCK_ORDERS.push(newOrder);

      // 3. Guardar items del pedido (con precio oficial recalculado)
      for (const item of resolvedItems) {
        const orderItemId = MOCK_ORDER_ITEMS.length > 0 ? Math.max(...MOCK_ORDER_ITEMS.map((oi: any) => oi.id)) + 1 : 1;
        MOCK_ORDER_ITEMS.push({
          id: orderItemId,
          orderId,
          productId: item.productId,
          pricingType: "unit" as const,
          quantity: item.quantity,
          price: item.price,
          createdAt: new Date(),
        });
      }

      syncMocksToDisk();

      // Si hay base de datos MySQL, registrar también allí
      if (db) {
        try {
          await db.insert(schema.orders).values({
            orderNumber,
            branchId: 1,
            customerId,
            zone: zoneValue,
            status: "pending",
            totalPrice,
            paymentMethod: input.paymentMethod || "cash",
            paymentStatus: "pending",
            sourceChannel: "other",
            notes: newOrder.notes,
          });
        } catch (e) {
          console.warn("[StoreOrder] Could not insert to MySQL (non-critical):", e);
        }
      }

      return {
        success: true,
        orderId,
        orderNumber,
        totalPrice,
        currencySymbol: settings.currencySymbol || "Bs.",
        whatsappPhone: settings.whatsappPhone,
      };
    }),
});

import express from "express";
import crypto from "crypto";
import bcrypt from "bcrypt";
import fs from "fs/promises";
import { createServer } from "http";
import net from "net";
import multer from "multer";
import mysql from "mysql2/promise";
import path from "path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import superjson from "superjson";
import { registerOAuthRoutes } from "./oauth";
import { sdk } from "./sdk";
import { expressRateLimit } from "./rateLimit";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import * as schema from "../../drizzle/schema";
import { ensureTables } from "../../scripts/ensure_tables";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function saveUploadedFileLocally(fileName: string, buffer: Buffer) {
  const uploadsDir = path.resolve(process.cwd(), "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  const fullPath = path.join(uploadsDir, fileName);
  await fs.writeFile(fullPath, buffer);
  return `/uploads/${fileName}`;
}

async function runDatabaseMigrations() {
  if (!process.env.DATABASE_URL) {
    console.log("[Database] DATABASE_URL not configured; skipping migrations");
    return;
  }

  const migrationsFolder = path.resolve(process.cwd(), "drizzle");
  const pool = mysql.createPool(process.env.DATABASE_URL);
  const db = drizzle(pool, { schema, mode: "default" });

  try {
    console.log("[Database] Running migrations...");
    await migrate(db, { migrationsFolder });
    console.log("[Database] Migrations completed");
  } catch (err: any) {
    console.warn(
      "[Database] Drizzle migrate failed (often due to existing columns). ensureTables will run next to verify schema.",
      err.message
    );
  } finally {
    await pool.end();
  }
}

async function seedDefaultAdmin() {
  if (!process.env.DATABASE_URL) {
    return;
  }

  const { INTERNAL_ADMIN_USERNAME, INTERNAL_ADMIN_PASSWORD_HASH } = await import("../auth");
  const username = process.env.ADMIN_USERNAME || INTERNAL_ADMIN_USERNAME;
  const passwordHash = process.env.ADMIN_PASSWORD
    ? await bcrypt.hash(process.env.ADMIN_PASSWORD, 10)
    : INTERNAL_ADMIN_PASSWORD_HASH;
  const name = process.env.ADMIN_NAME || "Administrador";
  const email = process.env.ADMIN_EMAIL || "criss@vitalia.local";
  const connection = await mysql.createConnection(process.env.DATABASE_URL);

  try {
    await connection.query(
      `INSERT INTO users
        (openId, username, passwordHash, name, email, loginMethod, role, createdAt, updatedAt, lastSignedIn)
       VALUES (?, ?, ?, ?, ?, 'traditional', 'admin', NOW(), NOW(), NOW())
       ON DUPLICATE KEY UPDATE
        passwordHash = VALUES(passwordHash),
        name = VALUES(name),
        email = VALUES(email),
        loginMethod = VALUES(loginMethod),
        role = VALUES(role),
        updatedAt = NOW()`,
      [`local_${username}`, username, passwordHash, name, email]
    );
    console.log(`[Seed] Admin user ready: ${username}`);
  } finally {
    await connection.end();
  }
}

async function startServer() {
  await runDatabaseMigrations();
  if (process.env.DATABASE_URL) {
    await ensureTables().catch(err =>
      console.error("[StartServer] ensureTables failed:", err)
    );
  } else {
    console.log("[StartServer] Skipping ensureTables (no DATABASE_URL, running in demo mode)");
  }
  await seedDefaultAdmin();

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  // Cabeceras globales de seguridad HTTP
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(self)");
    res.setHeader("X-XSS-Protection", "0");
    if (req.secure || req.headers["x-forwarded-proto"] === "https") {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    next();
  });

  const server = createServer(app);
  const uploadsDir = path.resolve(process.cwd(), "uploads");
  const uploadsCacheDir = path.join(uploadsDir, ".cache");
  const ALLOWED_IMAGE_WIDTHS = [160, 320, 480, 900, 1600];

  const resolveWidthBucket = (rawW: unknown): number | null => {
    const parsed = Number(rawW);
    if (!Number.isFinite(parsed) || parsed <= 0) return null;
    for (const w of ALLOWED_IMAGE_WIDTHS) {
      if (parsed <= w) return w;
    }
    return ALLOWED_IMAGE_WIDTHS[ALLOWED_IMAGE_WIDTHS.length - 1];
  };

  // Configure body parser with bounded size limit
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  // Optimización automática bajo demanda (?w=160|320|480|900|1600 + WebP) con caché en disco
  app.get("/uploads/:filename", async (req, res, next) => {
    try {
      const requestedWidth = resolveWidthBucket(req.query.w);
      if (!requestedWidth || req.query.raw === "1") {
        return next();
      }

      const safeName = path.basename(req.params.filename || "");
      if (!safeName || safeName.startsWith(".")) {
        return next();
      }

      const sourcePath = path.resolve(uploadsDir, safeName);
      if (!sourcePath.startsWith(uploadsDir + path.sep)) {
        return res.status(403).end();
      }

      const stat = await fs.stat(sourcePath).catch(() => null);
      if (!stat || !stat.isFile()) {
        return next();
      }

      const acceptsWebp = String(req.headers.accept || "").includes("image/webp");
      const targetFormat = acceptsWebp ? "webp" : "jpeg";
      const cacheName = `${safeName}-w${requestedWidth}.${targetFormat}`;
      const cachePath = path.join(uploadsCacheDir, cacheName);

      let servedFromCache = await fs.access(cachePath).then(() => true).catch(() => false);
      if (!servedFromCache) {
        const sharpMod = (await import("sharp")).default;
        await fs.mkdir(uploadsCacheDir, { recursive: true });
        const pipeline = sharpMod(sourcePath)
          .rotate()
          .resize({
            width: requestedWidth,
            height: requestedWidth,
            fit: "inside",
            withoutEnlargement: true,
          });
        if (targetFormat === "webp") {
          await pipeline.webp({ quality: 82 }).toFile(cachePath);
        } else {
          await pipeline.jpeg({ quality: 82, mozjpeg: true }).toFile(cachePath);
        }
        servedFromCache = true;
      }

      if (servedFromCache) {
        res.setHeader("Content-Type", targetFormat === "webp" ? "image/webp" : "image/jpeg");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        res.setHeader("Vary", "Accept");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Security-Policy", "default-src 'none'");
        return res.sendFile(cachePath);
      }
      return next();
    } catch {
      return next();
    }
  });

  app.use(
    "/uploads",
    express.static(uploadsDir, {
      maxAge: "365d",
      immutable: true,
      setHeaders: (res) => {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Security-Policy", "default-src 'none'");
      },
    })
  );

  const kefirControlDir = path.resolve(
    process.cwd(),
    "client",
    "public",
    "kefir-control"
  );
  const kefirControlIndex = path.join(kefirControlDir, "index.html");
  const rootAppIndex =
    process.env.NODE_ENV === "development"
      ? path.resolve(process.cwd(), "client", "index.html")
      : path.resolve(process.cwd(), "dist", "public", "index.html");
  const setKefirControlCacheHeaders = (
    res: express.Response,
    filePath: string
  ) => {
    const normalizedFilePath = filePath.split(path.sep).join("/");

    if (normalizedFilePath.includes("/assets/")) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return;
    }

    if (normalizedFilePath.endsWith("/index.html")) {
      res.setHeader("Cache-Control", "no-cache");
    }
  };
  const sendRootAppIndex = (
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (process.env.NODE_ENV === "development") {
      next();
      return;
    }

    res.sendFile(rootAppIndex);
  };
  const sendKefirControlIndex = async (
    _req: express.Request,
    res: express.Response
  ) => {
    res.setHeader("Cache-Control", "no-cache");
    try {
      let html = await fs.readFile(kefirControlIndex, 'utf-8');
      
      const { getDb } = await import("../db");
      const db = await getDb();
      let storageData: Record<string, string> = {};
      
      if (db) {
        const pool = (db as any).session?.client || (global as any)._pool;
        if (pool) {
          try {
            // 1. Sincronizar el Inventario de Producción REAL
            // Intentamos obtener datos de production_inventory
            const [prodRows] = await pool.execute(`
              SELECT pi.productId as id, p.name, pi.quantity, p.unit, p.category, p.price as costPerUnit,
                     p.presentationQuantity, p.presentationUnit, p.presentationVolumeMl,
                     p.presentationWeightGr, p.productionRole
              FROM production_inventory pi
              INNER JOIN products p ON pi.productId = p.id
            `);

            let sanitizedProd = [];
            if (Array.isArray(prodRows) && prodRows.length > 0) {
              sanitizedProd = prodRows.map((row: any) => ({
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
              // FALLBACK: Si no hay nada en la tabla de inventario, buscamos traspasos completados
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
                sanitizedProd = Array.from(agg.values());
              }
            }
            storageData["kefir_inventory_v3"] = JSON.stringify(sanitizedProd);


            // 2. Recuperar el resto de configuraciones legacy de kefir_storage
            const [legacyRows] = await pool.execute('SELECT storage_key, storage_value FROM kefir_storage');
            if (Array.isArray(legacyRows)) {
              for (const row of legacyRows) {
                if (row.storage_key && row.storage_value && row.storage_key !== "kefir_inventory_v3") {
                  storageData[row.storage_key] = row.storage_value;
                }
              }
            }
          } catch (e) {
            console.error("Error reading kefir storage synthesis:", e);
          }
        }
      }
      
      const safeJson = JSON.stringify(storageData).replace(/</g, "\\u003c");
      const injection = `
      <script>
        try {
          window.__KEFIR_INITIAL_STATE__ = ${safeJson};
          
          // 1. Sincronizar DESDE la nube HACIA el navegador local
          for (const key in window.__KEFIR_INITIAL_STATE__) {
            if (window.__KEFIR_INITIAL_STATE__.hasOwnProperty(key)) {
              if (key.startsWith('kefir_')) {
                localStorage.setItem(key, window.__KEFIR_INITIAL_STATE__[key]);
              }
            }
          }
          
          // 2. Sincronizar DESDE el navegador HACIA la nube (para recuperar datos huérfanos del PC original)
          for (let i = 0; i < localStorage.length; i++) {
            const localKey = localStorage.key(i);
            if (localKey && localKey.startsWith('kefir_')) {
              // Si la nube no tiene esta llave, o es diferente, la subimos
              if (!window.__KEFIR_INITIAL_STATE__[localKey] || window.__KEFIR_INITIAL_STATE__[localKey] !== localStorage.getItem(localKey)) {
                try {
                  fetch("/api/trpc/production.setKefirStorage", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ 0: { key: localKey, value: localStorage.getItem(localKey) } }),
                  });
                } catch(e) {}
              }
            }
          }
        } catch(e) {
          console.error("Failed to inject and sync kefir storage state", e);
        }
      </script>
      `;
      
      html = html.replace('<head>', '<head>\\n' + injection);
      res.send(html);
    } catch (err) {
      console.error("Error serving kefir control index:", err);
      res.sendFile(kefirControlIndex);
    }
  };
  app.use(
    "/kefir-control",
    express.static(kefirControlDir, {
      index: false,
      setHeaders: setKefirControlCacheHeaders,
    })
  );
  app.get("/kefir-control", sendKefirControlIndex);
  app.get("/kefir-control/index.html", sendKefirControlIndex);
  app.get("/preview/kefir-control", sendRootAppIndex);
  app.get("/preview/kefir-control/index.html", sendRootAppIndex);
  app.get("/preview/kefir-control/inventory", sendRootAppIndex);
  app.get("/preview/kefir-control/kardex", sendRootAppIndex);
  app.get("/preview/kefir-control/lotes", sendRootAppIndex);
  app.get(/^\/preview\/kefir-control(?:\/.*)?$/, (req, res, next) => {
    const relativePath = req.path.replace(/^\/preview\/kefir-control\/?/, "");
    if (
      !relativePath ||
      relativePath === "index.html" ||
      !path.extname(relativePath)
    ) {
      if (process.env.NODE_ENV === "development") {
        next();
        return;
      }

      res.sendFile(rootAppIndex);
      return;
    }
    next();
  });
  app.get(/^\/kefir-control(?:\/.*)?$/, (req, res, next) => {
    const relativePath = req.path.replace(/^\/kefir-control\/?/, "");
    if (
      !relativePath ||
      relativePath === "index.html" ||
      !path.extname(relativePath)
    ) {
      sendKefirControlIndex(req, res);
      return;
    }
    next();
  });

  // Configurar multer para upload de imágenes (solo raster seguros: JPEG/PNG/WebP)
  const ALLOWED_IMAGE_MIMES = new Map<string, string>([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
  ]);

  const detectImageTypeFromBytes = (buf: Buffer): "jpg" | "png" | "webp" | null => {
    if (buf.length < 12) return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "png";
    if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") {
      return "webp";
    }
    return null;
  };

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB máximo
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error("Solo se permiten imágenes JPG, PNG o WebP"));
      }
    },
  });

  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);

  // Image upload endpoint (requiere autenticación y verificación de magic bytes)
  app.post(
    "/api/upload-image",
    expressRateLimit({ name: "upload", maxRequests: 25, windowMs: 10 * 60 * 1000 }),
    upload.single("file"),
    async (req, res) => {
      try {
        try {
          await sdk.authenticateRequest(req);
        } catch {
          return res.status(401).json({ error: "Autenticación requerida para subir imágenes" });
        }

        if (!req.file) {
          return res.status(400).json({ error: "No file provided" });
        }

        const verifiedExt = detectImageTypeFromBytes(req.file.buffer);
        if (!verifiedExt) {
          return res.status(400).json({ error: "Archivo inválido: solo imágenes reales JPG, PNG o WebP" });
        }

        // Optimizar imagen al subir para reducir peso (de ~2MB a ~120KB) manteniendo nitidez para zoom
        let outputBuffer = req.file.buffer;
        let outputExt: string = verifiedExt;
        let outputMime = req.file.mimetype;
        try {
          const sharpMod = (await import("sharp")).default;
          outputBuffer = await sharpMod(req.file.buffer)
            .rotate()
            .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 84 })
            .toBuffer();
          outputExt = "webp";
          outputMime = "image/webp";
        } catch (optErr) {
          console.warn("Image upload optimization fallback:", optErr);
        }

        const fileName = `product-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${outputExt}`;

        let url: string;

        try {
          const { storagePut } = await import("../storage");
          const uploaded = await storagePut(
            fileName,
            outputBuffer,
            outputMime
          );
          url = uploaded.url;
        } catch (error) {
          console.warn("Falling back to local upload storage:", error);
          url = await saveUploadedFileLocally(fileName, outputBuffer);
        }

        res.json({ url, success: true });
      } catch (error) {
        console.error("Error uploading image:", error);
        res.status(500).json({ error: "Error al subir la imagen" });
      }
    }
  );

  // Version endpoint for deployment verification (sin filtrar detalles sensibles de entorno)
  const APP_VERSION = "1.5.0";
  app.get("/api/version", (_req, res) => {
    res.json({
      version: APP_VERSION,
      status: "ok",
    });
  });

  const requireAdminDebugAccess = async (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (process.env.NODE_ENV === "production") {
      return res.status(404).json({ error: "Not found" });
    }
    try {
      const user = await sdk.authenticateRequest(req);
      if (user.role !== "admin") {
        return res.status(403).json({ error: "Forbidden" });
      }
      next();
    } catch {
      return res.status(401).json({ error: "Unauthorized" });
    }
  };

  app.get("/api/debug-db-status", requireAdminDebugAccess, async (_req, res) => {
    const { getDb, getDbInitError } = await import("../db");
    const db = await getDb();
    res.json({
      dbConnected: !!db,
      envHasDatabaseUrl: !!process.env.DATABASE_URL,
      initError: getDbInitError(),
    });
  });

  // Debug endpoint for order items table structure
  app.get("/api/debug-order-tables", requireAdminDebugAccess, async (_req, res) => {
    try {
      const mysql = await import("mysql2/promise");
      const connection = await mysql.default.createConnection(process.env.DATABASE_URL!);

      const [orderItemsColumns] = await connection.query("DESCRIBE orderItems");
      const [ordersColumns] = await connection.query("DESCRIBE orders");
      const [orders] = await connection.query("SELECT id, orderNumber FROM orders ORDER BY id DESC LIMIT 10");
      const [orderItems] = await connection.query("SELECT id, orderId, productId FROM orderItems ORDER BY id DESC LIMIT 10");

      await connection.end();

      res.json({
        orderItemsColumns,
        ordersColumns,
        recentOrders: orders,
        recentOrderItems: orderItems,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Debug endpoint to check specific order
  app.get("/api/debug-order/:orderId", requireAdminDebugAccess, async (req, res) => {
    try {
      const orderId = Number(req.params.orderId);
      if (!Number.isInteger(orderId) || orderId <= 0) {
        return res.status(400).json({ error: "Invalid orderId" });
      }
      const mysql = await import("mysql2/promise");
      const connection = await mysql.default.createConnection(process.env.DATABASE_URL!);

      const [orders] = await connection.query("SELECT * FROM orders WHERE id = ?", [orderId]);
      const [items] = await connection.query("SELECT * FROM orderItems WHERE orderId = ?", [orderId]);

      await connection.end();

      res.json({
        order: orders,
        items: items,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  console.log(`[App] Version ${APP_VERSION} starting...`);

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      // transformer: superjson,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, "0.0.0.0", () => {
    console.log(`[Server] [v1.5.0] Running on port ${port}`);
  });
}

startServer().catch(console.error);

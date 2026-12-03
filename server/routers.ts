import { parse as parseCookieHeader } from "cookie";
import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { getSessionCookieOptions } from "./_core/cookies";
import { checkRateLimit, getClientIp } from "./_core/rateLimit";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { ordersRouter } from "./routers/orders";
import { inventoryRouter } from "./routers/inventory";
import { trackingRouter } from "./routers/tracking";
import { customersRouter } from "./routers/customers";
import { statsRouter } from "./routers/stats";
import { usersRouter } from "./routers/users";
import { suppliersRouter } from "./routers/suppliers";
import { purchasesRouter } from "./routers/purchases";
import { financeRouter } from "./routers/finance";
import { salesRouter } from "./routers/sales";
import { auditRouter } from "./routers/audit";
import { reportsRouter } from "./routers/reports";
import { expensesRouter } from "./routers/expenses";
import { quotationsRouter } from "./routers/quotations";
import { productionRouter } from "./routers/production";
import { branchesRouter } from "./routers/branches";
import { creditRouter } from "./routers/credit";
import { storeRouter } from "./routers/store";
import { storeSettingsRouter } from "./routers/storeSettings";
import { backupRouter } from "./routers/backup";
import { authenticateUser, createSession, deleteSession, sanitizeUser } from "./auth";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => sanitizeUser(opts.ctx.user)),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const rawCookies = ctx.req.headers.cookie;
      if (rawCookies) {
        const parsed = parseCookieHeader(rawCookies);
        const sessionId = parsed[COOKIE_NAME];
        if (sessionId) {
          await deleteSession(sessionId).catch(() => {});
        }
      }
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
    loginTraditional: publicProcedure
      .input(
        z.object({
          username: z.string().trim().min(1, "Usuario requerido").max(80),
          password: z.string().min(1, "Contraseña requerida").max(200),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const clientIp = getClientIp(ctx.req);
        const ipLimit = checkRateLimit(`login_ip:${clientIp}`, 30, 15 * 60 * 1000);
        const accountLimit = checkRateLimit(
          `login_acct:${clientIp}:${input.username.toLowerCase()}`,
          10,
          15 * 60 * 1000
        );
        if (!ipLimit.allowed || !accountLimit.allowed) {
          const waitSec = Math.max(ipLimit.retryAfterSec, accountLimit.retryAfterSec);
          throw new TRPCError({
            code: "TOO_MANY_REQUESTS",
            message: `Demasiados intentos fallidos. Espera ${waitSec} segundos antes de reintentar.`,
          });
        }

        const user = await authenticateUser(input.username, input.password);

        if (!user) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message: "Usuario o contraseña incorrectos",
          });
        }

        const sessionId = await createSession(user.id);
        const cookieOptions = getSessionCookieOptions(ctx.req);

        ctx.res.cookie(COOKIE_NAME, sessionId, {
          ...cookieOptions,
          maxAge: 30 * 24 * 60 * 60 * 1000,
        });

        return {
          success: true,
          user: {
            id: user.id,
            username: user.username,
            name: user.name,
            role: user.role,
          },
        };
      }),
  }),

  orders: ordersRouter,
  inventory: inventoryRouter,
  tracking: trackingRouter,
  customers: customersRouter,
  stats: statsRouter,
  users: usersRouter,
  suppliers: suppliersRouter,
  purchases: purchasesRouter,
  finance: financeRouter,
  expenses: expensesRouter,
  sales: salesRouter,
  quotations: quotationsRouter,
  audit: auditRouter,
  reports: reportsRouter,
  production: productionRouter,
  branches: branchesRouter,
  credit: creditRouter,
  store: storeRouter,
  storeSettings: storeSettingsRouter,
  backup: backupRouter,
});

export type AppRouter = typeof appRouter;

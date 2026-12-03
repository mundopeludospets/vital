import { z } from "zod";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { getStoreSettings, updateStoreSettings } from "../db";

export const storeSettingsRouter = router({
  // Obtener configuración (disponible para admin y storefront)
  get: publicProcedure.query(async () => {
    return await getStoreSettings();
  }),

  // Actualizar configuración (solo administradores)
  update: protectedProcedure
    .input(
      z.object({
        whatsappPhone: z.string().min(6, "Número de WhatsApp requerido"),
        whatsappDefaultMessage: z.string().optional(),
        announcementText: z.string().optional(),
        announcementActive: z.number().min(0).max(1).optional(),
        currencySymbol: z.string().min(1).default("Bs."),
        minOrderAmount: z.number().min(0).default(0),
        storeStatus: z.enum(["open", "closed"]).default("open"),
        contactEmail: z.string().email().optional(),
        contactPhone: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      if (ctx.user?.role !== "admin") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Solo administradores pueden modificar la configuración de la tienda",
        });
      }

      const updated = await updateStoreSettings(input);
      return {
        success: true,
        settings: updated,
      };
    }),
});

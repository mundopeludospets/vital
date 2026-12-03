import { z } from "zod";
import { adminProcedure, router } from "../_core/trpc";
import { getAllPurchases, createPurchase, getPurchaseItems, getPurchaseById, updatePurchase } from "../db";

export const purchasesRouter = router({
  list: adminProcedure.query(async ({ ctx }) => {
    return await getAllPurchases(ctx.branchId);
  }),

  getItems: adminProcedure
    .input(z.object({ purchaseId: z.number() }))
    .query(async ({ input }) => {
      return await getPurchaseItems(input.purchaseId);
    }),

  getById: adminProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      return await getPurchaseById(input.id);
    }),

  create: adminProcedure
    .input(z.object({
      supplierId: z.number().optional().nullable(),
      purchaseNumber: z.string().min(1),
      orderDate: z.string().optional(),
      totalAmount: z.number(),
      status: z.enum(["pending", "received", "cancelled"]).default("pending"),
      paymentStatus: z.enum(["pending", "paid"]).default("pending"),
      paymentMethod: z.enum(["cash", "qr", "transfer"]).optional(),
      isCredit: z.number().default(0),
      dueDate: z.string().optional(),
      items: z.array(z.object({
        productId: z.number(),
        quantity: z.number(),
        price: z.number(),
        salePrice: z.number().optional(),
        expiryDate: z.string().optional(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const { items, ...purchaseData } = input;
      return await createPurchase({ ...purchaseData, branchId: ctx.branchId }, items, ctx.user!.id);
    }),

  update: adminProcedure
    .input(z.object({
      id: z.number(),
      supplierId: z.number().optional().nullable(),
      purchaseNumber: z.string().min(1),
      orderDate: z.string().optional(),
      totalAmount: z.number(),
      status: z.enum(["pending", "received", "cancelled"]).default("pending"),
      paymentStatus: z.enum(["pending", "paid"]).default("pending"),
      paymentMethod: z.enum(["cash", "qr", "transfer"]).optional(),
      isCredit: z.number().default(0),
      dueDate: z.string().optional(),
      items: z.array(z.object({
        productId: z.number(),
        quantity: z.number(),
        price: z.number(),
        salePrice: z.number().optional(),
        expiryDate: z.string().optional(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, items, ...purchaseData } = input;
      return await updatePurchase(id, purchaseData, items, ctx.user!.id);
    }),
});

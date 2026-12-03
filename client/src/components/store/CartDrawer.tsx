import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight, ShieldCheck, CheckCircle2, Phone, MapPin, User, Truck, Sparkles } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { cartDrawerVariants, cartOverlayVariants, cartItemVariants } from "@/lib/animations";
import { formatStoreCurrency } from "@/lib/currency";

export function CartDrawer() {
  const { items, addItem, isDrawerOpen, closeDrawer, removeItem, updateQuantity, clearCart, totalItems, subtotal } = useCart();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerCity, setCustomerCity] = useState("Santa Cruz / La Paz / Cochabamba");
  const [deliveryZone, setDeliveryZone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "qr" | "transfer">("cash");
  const [notes, setNotes] = useState("");
  const [orderCompleted, setOrderCompleted] = useState<{ orderNumber: string; waLink: string } | null>(null);

  const FREE_SHIPPING_THRESHOLD = 20000; // 200.00 Bs en centavos
  const safeSubtotal = Number.isFinite(subtotal) ? Math.max(0, subtotal) : 0;
  const shippingProgress = Math.min(100, Math.round((safeSubtotal / FREE_SHIPPING_THRESHOLD) * 100)) || 0;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - safeSubtotal);

  const { data: settings } = trpc.store.getSettings.useQuery();
  const whatsappPhone = settings?.whatsappPhone || "59170000000";
  const currency = settings?.currencySymbol || "Bs.";

  const createOrderMutation = trpc.store.createOrder.useMutation({
    onSuccess: (data) => {
      // Armar mensaje para WhatsApp con formato estructurado
      const itemsList = items
        .map((it) => `• ${it.quantity}x ${it.name} - ${formatStoreCurrency(it.price * it.quantity, currency)}`)
        .join("\n");

      const paymentLabel =
        paymentMethod === "qr"
          ? "Pago QR"
          : paymentMethod === "transfer"
            ? "Transferencia bancaria"
            : "Efectivo contra entrega";
      const waMessage =
        `🌿 *NUEVO PEDIDO VITALIA - #${data.orderNumber}*\n\n` +
        `👤 *Cliente:* ${customerName}\n` +
        `📱 *Teléfono:* ${customerPhone}\n` +
        (customerAddress ? `📍 *Dirección:* ${customerAddress} (${customerCity}${deliveryZone ? ` - Zona ${deliveryZone}` : ""})\n` : deliveryZone ? `📍 *Zona:* ${deliveryZone} (${customerCity})\n` : "") +
        `💳 *Pago preferido:* ${paymentLabel}\n` +
        (notes ? `📝 *Nota:* ${notes}\n` : "") +
        `\n🛒 *DETALLE DEL PEDIDO:*\n${itemsList}\n\n` +
        `💰 *TOTAL A PAGAR: ${formatStoreCurrency(subtotal, currency)}*\n\n` +
        `Hola Vitalia, acabo de generar mi pedido en la tienda online. ¿Me confirman el despacho y horario de entrega?`;

      const encodedMsg = encodeURIComponent(waMessage);
      const waLink = `https://wa.me/${whatsappPhone}?text=${encodedMsg}`;

      setOrderCompleted({
        orderNumber: data.orderNumber,
        waLink,
      });

      clearCart();
      toast.success("¡Pedido registrado exitosamente!", {
        description: `Código: ${data.orderNumber}`,
      });

      // Abrir WhatsApp en nueva pestaña automáticamente
      window.open(waLink, "_blank");
    },
    onError: (err) => {
      toast.error("Error al registrar el pedido", {
        description: err.message,
      });
    },
  });

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error("Por favor completa tu nombre y número de teléfono/WhatsApp");
      return;
    }

    createOrderMutation.mutate({
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim() || undefined,
      customerCity: customerCity.trim() || undefined,
      deliveryZone: deliveryZone.trim() || undefined,
      paymentMethod,
      notes: notes.trim() || undefined,
      items: items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        price: i.price,
      })),
    });
  };

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <div className="fixed inset-0 z-[70] overflow-hidden font-['Manrope']">
          {/* Overlay con blur y animación de opacidad */}
          <motion.div
            variants={cartOverlayVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={closeDrawer}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />

          {/* Drawer contenedor deslizable */}
          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <motion.div
              variants={cartDrawerVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="w-screen max-w-md bg-white shadow-2xl flex flex-col"
            >
              {/* Header del Carrito */}
              <div className="p-4 sm:p-5 border-b border-[#004B24]/10 flex items-center justify-between bg-[#F5F9F6]">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-[#EAF6EE] text-[#004B24]">
                    <ShoppingBag size={20} />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-[#031B03]">Tu Carrito</h3>
                    <p className="text-xs text-[#031B03]/60">
                      {totalItems} {totalItems === 1 ? "producto" : "productos"} seleccionados
                    </p>
                  </div>
                </div>

                <button
                  onClick={closeDrawer}
                  className="p-2 text-[#031B03]/60 hover:text-[#031B03] rounded-full hover:bg-black/5 transition-colors"
                  aria-label="Cerrar carrito"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Barra de Progreso de Envío Gratis (Incentivo de Conversión) */}
              {items.length > 0 && !orderCompleted && (
                <div className="px-5 py-3 bg-[#EAF6EE]/70 border-b border-[#004B24]/10 text-xs">
                  <div className="flex items-center justify-between mb-1.5 font-bold">
                    <span className="flex items-center gap-1.5 text-[#004B24]">
                      <Truck size={14} className="text-[#108A11]" />
                      {remainingForFreeShipping > 0
                        ? `Agrega ${formatStoreCurrency(remainingForFreeShipping, currency)} más para Envío Gratis 🇧🇴`
                        : "¡Felicidades! Calificas para Envío Gratis 🚚"}
                    </span>
                    <span className="text-[11px] font-extrabold text-[#004B24]">
                      {shippingProgress}%
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white border border-[#004B24]/10 overflow-hidden">
                    <motion.div
                      className="h-full bg-gradient-to-r from-[#108A11] to-[#FF7006] rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${shippingProgress}%` }}
                      transition={{ duration: 0.5, ease: "easeOut" }}
                    />
                  </div>
                </div>
              )}

              {/* Contenido: Pantalla de Éxito / Formulario / Lista de Ítems */}
              {orderCompleted ? (
                <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-[#EAF6EE] flex items-center justify-center text-[#004B24] mb-2">
                    <CheckCircle2 size={36} className="text-[#108A11]" />
                  </div>
                  <h4 className="text-xl font-extrabold text-[#031B03]">¡Pedido Registrado!</h4>
                  <p className="text-xs font-semibold text-[#004B24] bg-[#EAF6EE] px-3 py-1.5 rounded-full">
                    Orden: {orderCompleted.orderNumber}
                  </p>
                  <p className="text-xs text-[#031B03]/70 leading-relaxed">
                    Hemos abierto WhatsApp para que coordines el pago y la entrega directamente con un asesor de Vitalia.
                  </p>

                  <a
                    href={orderCompleted.waLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 bg-[#FF7006] hover:bg-[#E05E00] text-white py-3 px-4 rounded-xl font-extrabold text-sm shadow-lg transition-transform hover:scale-[1.02]"
                  >
                    <Phone size={18} />
                    <span>Reabrir chat de WhatsApp</span>
                  </a>

                  <button
                    onClick={() => {
                      setOrderCompleted(null);
                      setIsCheckingOut(false);
                      closeDrawer();
                    }}
                    className="text-xs font-bold text-[#004B24] hover:underline pt-2"
                  >
                    Seguir navegando por la tienda
                  </button>
                </div>
              ) : isCheckingOut ? (
                /* Paso 2: Formulario de datos para WhatsApp */
                <div className="flex-1 overflow-y-auto p-5">
                  <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#004B24]/10">
                    <span className="text-xs font-bold text-[#004B24] uppercase tracking-wide">
                      Datos para coordinar por WhatsApp
                    </span>
                    <button
                      onClick={() => setIsCheckingOut(false)}
                      className="text-xs text-[#031B03]/60 hover:text-[#004B24] font-semibold"
                    >
                      ← Volver a productos
                    </button>
                  </div>

                  <form onSubmit={handleCheckoutSubmit} className="space-y-4 text-xs font-medium">
                    <div>
                      <label className="block text-[#031B03] font-bold mb-1">Nombre Completo *</label>
                      <div className="relative">
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Ej. Roberto Méndez"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#004B24]/20 focus:border-[#004B24] focus:ring-1 focus:ring-[#004B24] outline-none"
                        />
                        <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#108A11]" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[#031B03] font-bold mb-1">WhatsApp / Teléfono *</label>
                      <div className="relative">
                        <input
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="Ej. 70012345"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#004B24]/20 focus:border-[#004B24] focus:ring-1 focus:ring-[#004B24] outline-none"
                        />
                        <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#108A11]" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[#031B03] font-bold mb-1">Dirección de Entrega (Opcional)</label>
                      <div className="relative">
                        <input
                          type="text"
                          value={customerAddress}
                          onChange={(e) => setCustomerAddress(e.target.value)}
                          placeholder="Calle, número, barrio o punto de referencia"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#004B24]/20 focus:border-[#004B24] focus:ring-1 focus:ring-[#004B24] outline-none"
                        />
                        <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#108A11]" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[#031B03] font-bold mb-1">Ciudad / Región</label>
                      <select
                        value={customerCity}
                        onChange={(e) => setCustomerCity(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#004B24]/20 focus:border-[#004B24] focus:ring-1 focus:ring-[#004B24] outline-none bg-white"
                      >
                        <option value="Santa Cruz">Santa Cruz de la Sierra</option>
                        <option value="La Paz">La Paz / El Alto</option>
                        <option value="Cochabamba">Cochabamba</option>
                        <option value="Sucre">Sucre</option>
                        <option value="Tarija">Tarija</option>
                        <option value="Oruro">Oruro</option>
                        <option value="Potosí">Potosí</option>
                        <option value="Beni">Beni / Trinidad</option>
                        <option value="Pando">Pando / Cobija</option>
                        <option value="Otro">Otra localidad (envío nacional)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[#031B03] font-bold mb-1">Notas especiales (Opcional)</label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ej. Entregar por la tarde, dejar en portería, etc."
                        className="w-full px-3 py-2 rounded-xl border border-[#004B24]/20 focus:border-[#004B24] focus:ring-1 focus:ring-[#004B24] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#031B03] font-bold mb-1">Zona / Barrio de entrega (Opcional)</label>
                      <input
                        type="text"
                        value={deliveryZone}
                        onChange={(e) => setDeliveryZone(e.target.value)}
                        placeholder="Ej. Equipetrol, Sopocachi, Cala Cala..."
                        className="w-full px-3 py-2.5 rounded-xl border border-[#004B24]/20 focus:border-[#004B24] focus:ring-1 focus:ring-[#004B24] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[#031B03] font-bold mb-1.5">Método de pago preferido</label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { value: "cash" as const, label: "💵 Efectivo" },
                          { value: "qr" as const, label: "📱 Pago QR" },
                          { value: "transfer" as const, label: "🏦 Transf." },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPaymentMethod(opt.value)}
                            className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                              paymentMethod === opt.value
                                ? "bg-[#004B24] text-white border-[#004B24] shadow-sm"
                                : "bg-white text-[#031B03] border-[#004B24]/20 hover:border-[#004B24]/50"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="bg-[#EAF6EE] p-3 rounded-xl border border-[#108A11]/30 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-[#004B24]">
                        <ShieldCheck size={16} />
                        <span>Sin cobro anticipado por web</span>
                      </div>
                      <p className="text-[11px] text-[#031B03]/70">
                        Tu pedido se creará en nuestro sistema con tu zona y método elegido, y serás redirigido a WhatsApp para confirmar horario de despacho.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={createOrderMutation.isPending}
                      className="w-full flex items-center justify-center gap-2 bg-[#FF7006] hover:bg-[#E05E00] text-white py-3.5 px-4 rounded-xl font-extrabold text-sm shadow-lg transition-transform hover:scale-[1.01] disabled:opacity-50"
                    >
                      <span>{createOrderMutation.isPending ? "Generando pedido..." : `Confirmar y Enviar por WhatsApp (${formatStoreCurrency(subtotal, currency)})`}</span>
                      <ArrowRight size={16} />
                    </button>
                  </form>
                </div>
              ) : items.length === 0 ? (
                /* Carrito Vacío */
                <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-3">
                  <div className="w-16 h-16 rounded-full bg-[#EAF6EE] flex items-center justify-center text-[#004B24]">
                    <ShoppingBag size={28} />
                  </div>
                  <h4 className="font-extrabold text-base text-[#031B03]">Tu carrito está vacío</h4>
                  <p className="text-xs text-[#031B03]/60 max-w-xs leading-relaxed">
                    Explora nuestros kéfires de leche, kéfir de agua, kombucha o cultivos probióticos para añadir a tu orden.
                  </p>
                  <button
                    onClick={closeDrawer}
                    className="inline-flex items-center gap-1.5 bg-[#004B24] text-white text-xs font-bold py-2.5 px-5 rounded-full hover:bg-[#031B03] transition-colors"
                  >
                    <span>Ver Catálogo</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              ) : (
                /* Lista de ítems en carrito */
                <div className="flex-1 overflow-y-auto p-4 space-y-3 divide-y divide-[#004B24]/10">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <motion.div
                        key={item.productId}
                        variants={cartItemVariants}
                        initial="initial"
                        exit="exit"
                        className="pt-3 first:pt-0 flex gap-3 items-center"
                      >
                        {/* Imagen de producto con tinte menta claro de fondo */}
                        <div className="w-16 h-16 rounded-xl bg-[#EAF6EE] overflow-hidden flex-shrink-0 border border-[#004B24]/10 flex items-center justify-center p-1">
                          <img
                            src={
                              typeof item.imageUrl === "string" && item.imageUrl.trim()
                                ? item.imageUrl.split(",")[0].trim()
                                : "/logo.png"
                            }
                            alt={item.name}
                            className="w-full h-full object-cover rounded-lg"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "/logo.png";
                            }}
                          />
                        </div>

                        {/* Datos del producto */}
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-xs text-[#031B03] truncate">{item.name}</h4>
                          <span className="text-[11px] text-[#031B03]/60 block">{item.presentationUnit || item.unit}</span>
                          <div className="flex items-baseline gap-2 mt-0.5">
                            <span className="font-extrabold text-xs text-[#004B24]">
                              {formatStoreCurrency(item.price, currency)}
                            </span>
                            {item.originalPrice && item.originalPrice > item.price && (
                              <span className="text-[10px] text-[#031B03]/40 line-through">
                                {formatStoreCurrency(item.originalPrice, currency)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Selector de cantidad y botón eliminar */}
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="flex items-center gap-1 border border-[#004B24]/20 rounded-lg p-0.5 bg-white">
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                              className="w-5 h-5 flex items-center justify-center text-[#031B03] hover:text-[#FF7006] rounded"
                              aria-label="Disminuir cantidad"
                            >
                              <Minus size={11} />
                            </button>
                            <span className="w-6 text-center text-xs font-bold text-[#031B03]">
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                              className="w-5 h-5 flex items-center justify-center text-[#031B03] hover:text-[#004B24] rounded"
                              aria-label="Aumentar cantidad"
                            >
                              <Plus size={11} />
                            </button>
                          </div>

                          <button
                            onClick={() => removeItem(item.productId)}
                            className="text-[#031B03]/40 hover:text-[#FF7006] p-1 transition-colors"
                            aria-label={`Eliminar ${item.name} del carrito`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}

              {/* Footer con Subtotal y Botón CTA "Continuar por WhatsApp" */}
              {items.length > 0 && !isCheckingOut && !orderCompleted && (
                <div className="p-4 sm:p-5 border-t border-[#004B24]/10 bg-[#F5F9F6] space-y-3">
                  {/* Complemento Inteligente 1-Clic para potenciar el pedido */}
                  {(() => {
                    const hasMagnesium = items.some((i) => i.name.toLowerCase().includes("magnesio"));
                    const addon = hasMagnesium
                      ? {
                          id: 6,
                          name: "Vitamina D3 5000 UI + K2 MK7",
                          salePrice: 11000,
                          discountPrice: 9500,
                          hasDiscount: true,
                          presentationUnit: "60 caps",
                          imageUrl: "https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=800&auto=format&fit=crop&q=80",
                        }
                      : {
                          id: 5,
                          name: "Citrato de Magnesio Puro 250g",
                          salePrice: 9500,
                          discountPrice: 8500,
                          hasDiscount: true,
                          presentationUnit: "Polvo 250g",
                          imageUrl: "https://images.unsplash.com/photo-1550572017-edd951aa8f72?w=800&auto=format&fit=crop&q=80",
                        };

                    const isAddonInCart = items.some((i) => i.productId === addon.id);
                    if (isAddonInCart) return null;

                    return (
                      <div className="p-2.5 rounded-xl bg-white border border-[#004B24]/15 shadow-xs flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={addon.imageUrl}
                            alt={addon.name}
                            className="w-10 h-10 object-contain rounded-lg bg-[#EAF6EE] p-0.5 flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-[10px] font-extrabold uppercase text-[#004B24] block">
                              Sinergia recomendada
                            </span>
                            <h5 className="font-extrabold text-xs text-[#031B03] truncate">
                              {addon.name}
                            </h5>
                            <span className="text-[11px] font-extrabold text-[#004B24]">
                              {formatStoreCurrency(addon.discountPrice || addon.salePrice, currency)}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => addItem(addon)}
                          className="flex-shrink-0 flex items-center gap-1 bg-[#EAF6EE] hover:bg-[#004B24] hover:text-white text-[#004B24] text-[11px] font-extrabold px-3 py-1.5 rounded-lg border border-[#004B24]/20 transition-colors"
                        >
                          <Plus size={13} />
                          <span>Añadir</span>
                        </button>
                      </div>
                    );
                  })()}

                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="text-[#031B03]/70 font-semibold">Subtotal</span>
                    <span className="font-extrabold text-base text-[#004B24]">
                      {formatStoreCurrency(subtotal, currency)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold text-[#108A11]">
                    <span>Coordinación de despacho</span>
                    <span>Directo por WhatsApp</span>
                  </div>

                  {/* Botón de mayor conversión: bold orange (#FF7006) */}
                  <button
                    onClick={() => setIsCheckingOut(true)}
                    className="w-full flex items-center justify-center gap-2 bg-[#FF7006] hover:bg-[#E05E00] text-white py-3.5 px-4 rounded-xl font-extrabold text-sm shadow-lg shadow-[#FF7006]/20 transition-all hover:scale-[1.01] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF7006]"
                  >
                    <span>Continuar por WhatsApp</span>
                    <ArrowRight size={16} />
                  </button>

                  <p className="text-[11px] text-center text-[#031B03]/60">
                    🔒 Compra segura • Pedido directo sin intermediarios
                  </p>
                </div>
              )}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

import { useState, useMemo, useCallback } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  ShoppingCart,
  Edit2,
  Globe,
  ExternalLink,
  Copy,
  Share2,
  Package,
  Store,
  Settings,
  CheckCircle2,
  AlertTriangle,
  Boxes,
} from "lucide-react";
import { EditProductDialog } from "@/components/EditProductDialog";
import { StoreSettings } from "@/pages/store/StoreSettings";
import { formatCurrency } from "@/lib/currency";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const STOREFRONT_CAT_LABELS: Record<string, string> = {
  proteinas: "Proteínas",
  vitaminas_minerales: "Vitaminas y Minerales",
  bienestar_natural: "Bienestar Natural",
  packs: "Packs y Tratamientos",
};

function isSellableCatalogCandidate(p: any) {
  return (
    p.category === "finished_product" &&
    p.productionRole !== "milk" &&
    p.productionRole !== "sugar" &&
    p.productionRole !== "culture" &&
    p.productionRole !== "bottle" &&
    p.productionRole !== "cap" &&
    p.productionRole !== "label" &&
    p.productionRole !== "packaging"
  );
}

export default function Catalog() {
  const { user } = useAuth();
  const utils = trpc.useContext();

  const { data: products, isLoading, refetch } = trpc.inventory.getProductsWithStock.useQuery(undefined, {
    staleTime: 30_000,
  });

  const [activeMainTab, setActiveMainTab] = useState<"catalog" | "settings">("catalog");
  const [searchTerm, setSearchTerm] = useState("");
  const [originFilter, setOriginFilter] = useState<"all" | "kefir" | "resale">("all");
  const [publishFilter, setPublishFilter] = useState<"all" | "published" | "unpublished" | "in_stock">("all");
  const [selectedProduct, setSelectedProduct] = useState<any>(null);

  const toggleCatalogMutation = trpc.inventory.toggleCatalogStatus.useMutation({
    onSuccess: (_data, variables) => {
      toast.success(
        variables.inCatalog === 1
          ? "Producto publicado en el Catálogo y Tienda Online"
          : "Producto retirado del Catálogo público"
      );
      utils.inventory.getProductsWithStock.invalidate();
      utils.inventory.listProducts.invalidate();
      utils.inventory.getCatalogProductsForSale.invalidate();
    },
    onError: (err) => {
      toast.error(`Error al actualizar catálogo: ${err.message}`);
    },
  });

  const sellableProducts = useMemo(() => {
    if (!products) return [];
    return (products as any[]).filter(isSellableCatalogCandidate);
  }, [products]);

  const counts = useMemo(() => {
    const active = sellableProducts.filter((p) => p.status !== "inactive");
    const published = active.filter((p) => p.inCatalog === 1);
    const unpublished = active.filter((p) => p.inCatalog !== 1);
    const inStock = active.filter((p) => (p.availableStock ?? p.stock ?? 0) > 0);
    return {
      total: active.length,
      published: published.length,
      unpublished: unpublished.length,
      inStock: inStock.length,
    };
  }, [sellableProducts]);

  const filteredProducts = useMemo(() => {
    return sellableProducts.filter((p: any) => {
      if (p.status === "inactive") return false;

      const matchesSearch =
        p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.code?.toLowerCase().includes(searchTerm.toLowerCase());

      const isKefir = p.productionRole === "finished_good";
      const matchesOrigin =
        originFilter === "all" ||
        (originFilter === "kefir" && isKefir) ||
        (originFilter === "resale" && !isKefir);

      const stock = p.availableStock ?? p.stock ?? 0;
      const matchesPublish =
        publishFilter === "all" ||
        (publishFilter === "published" && p.inCatalog === 1) ||
        (publishFilter === "unpublished" && p.inCatalog !== 1) ||
        (publishFilter === "in_stock" && stock > 0);

      return matchesSearch && matchesOrigin && matchesPublish;
    });
  }, [sellableProducts, searchTerm, originFilter, publishFilter]);

  const handleCopyCatalogUrl = useCallback(() => {
    const url = `${window.location.origin}/catalogo`;
    navigator.clipboard.writeText(url);
    toast.success("Enlace del Catálogo copiado al portapapeles");
  }, []);

  const handleShareWhatsApp = useCallback(() => {
    const url = `${window.location.origin}/catalogo`;
    const publishedList = sellableProducts
      .filter((p) => p.status !== "inactive" && p.inCatalog === 1)
      .slice(0, 8)
      .map((p) => `• ${p.name}: ${formatCurrency(p.salePrice || 0)}`)
      .join("\n");

    const text = encodeURIComponent(
      `🌿 *Catálogo Vitalia*\nMira nuestros productos disponibles y haz tu pedido aquí:\n${url}\n\n${
        publishedList ? `*Destacados:*\n${publishedList}` : ""
      }`
    );
    window.open(`https://wa.me/?text=${text}`, "_blank", "noopener,noreferrer");
  }, [sellableProducts]);

  return (
    <div className="min-h-full bg-background p-4 md:p-6 mb-20 md:mb-0">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700 uppercase tracking-wider mb-1">
              <Globe className="w-4 h-4" />
              <span>Vitrina Comercial y Tienda Online</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Catálogo para <span className="text-emerald-600">Clientes</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 max-w-3xl">
              Gestiona los productos habilitados para la venta directa y la <strong>Tienda Online pública</strong>. Solo se muestran productos terminados o de reventa con precio y disponibilidad conectada a Inventario.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 rounded-xl border-slate-200 font-bold"
              onClick={handleCopyCatalogUrl}
            >
              <Copy className="h-4 w-4 text-slate-600" />
              Copiar Link
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5 rounded-xl border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-bold"
              onClick={handleShareWhatsApp}
            >
              <Share2 className="h-4 w-4" />
              Enviar por WhatsApp
            </Button>

            <a href="/catalogo" target="_blank" rel="noopener noreferrer">
              <Button
                size="sm"
                className="gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm"
              >
                <ExternalLink className="h-4 w-4" />
                Ver Tienda Online
              </Button>
            </a>
          </div>
        </div>

        {/* Tabs principales: Catálogo Comercial vs Configuración Tienda Online */}
        <Tabs value={activeMainTab} onValueChange={(v) => setActiveMainTab(v as any)} className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2 rounded-2xl bg-slate-100 p-1">
            <TabsTrigger value="catalog" className="rounded-xl font-bold text-xs gap-1.5 h-10">
              <Store className="w-4 h-4" />
              Catálogo de Venta ({counts.published})
            </TabsTrigger>
            <TabsTrigger value="settings" className="rounded-xl font-bold text-xs gap-1.5 h-10">
              <Settings className="w-4 h-4" />
              Configuración Tienda Online
            </TabsTrigger>
          </TabsList>

          <TabsContent value="catalog" className="space-y-6">
            {/* Resumen KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                onClick={() => setPublishFilter("all")}
                className={`p-3.5 rounded-2xl text-left border transition-all ${
                  publishFilter === "all"
                    ? "bg-slate-900 text-white border-slate-900 shadow-md"
                    : "bg-white text-slate-700 border-slate-100 hover:border-slate-200"
                }`}
              >
                <p className="text-[11px] font-bold opacity-75">Productos Vendibles</p>
                <p className="text-2xl font-black">{counts.total}</p>
              </button>

              <button
                onClick={() => setPublishFilter("published")}
                className={`p-3.5 rounded-2xl text-left border transition-all ${
                  publishFilter === "published"
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-md"
                    : "bg-white text-emerald-700 border-emerald-100 hover:border-emerald-200"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <p className="text-[11px] font-bold opacity-90">Publicados en Tienda</p>
                </div>
                <p className="text-2xl font-black">{counts.published}</p>
              </button>

              <button
                onClick={() => setPublishFilter("unpublished")}
                className={`p-3.5 rounded-2xl text-left border transition-all ${
                  publishFilter === "unpublished"
                    ? "bg-amber-600 text-white border-amber-600 shadow-md"
                    : "bg-white text-amber-800 border-amber-100 hover:border-amber-200"
                }`}
              >
                <p className="text-[11px] font-bold opacity-90">Sin Publicar (Ocultos)</p>
                <p className="text-2xl font-black">{counts.unpublished}</p>
              </button>

              <button
                onClick={() => setPublishFilter("in_stock")}
                className={`p-3.5 rounded-2xl text-left border transition-all ${
                  publishFilter === "in_stock"
                    ? "bg-blue-600 text-white border-blue-600 shadow-md"
                    : "bg-white text-blue-700 border-blue-100 hover:border-blue-200"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Boxes className="w-3.5 h-3.5 opacity-80" />
                  <p className="text-[11px] font-bold opacity-90">Con Stock Disponible</p>
                </div>
                <p className="text-2xl font-black">{counts.inStock}</p>
              </button>
            </div>

            {/* Filtros */}
            <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[1.5rem] bg-white/95 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <div className="relative flex-1 group">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
                  <Input
                    placeholder="Buscar producto vendible por nombre o código..."
                    className="pl-11 h-11 rounded-xl border-slate-200 bg-slate-50/50"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "all", label: "Todos" },
                    { id: "kefir", label: "🍶 Kéfir Producido" },
                    { id: "resale", label: "💊 Reventa / Suplementos" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setOriginFilter(tab.id as any)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                        originFilter === tab.id
                          ? "bg-slate-900 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </Card>

            {/* Grid de productos */}
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="rounded-[1.5rem] bg-slate-100 animate-pulse h-64" />
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4 bg-white rounded-[2rem] border border-slate-100 text-center px-4">
                <div className="w-20 h-20 rounded-[1.5rem] bg-slate-100 flex items-center justify-center">
                  <Store className="h-8 w-8 text-slate-400" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">No hay productos vendibles que coincidan</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md">
                    Solo aparecen productos terminados (Kéfir Producido o Reventa/Suplementos). Si falta un producto, regístralo primero en el módulo de <strong>Productos</strong>.
                  </p>
                </div>
                <Link href="/products">
                  <Button variant="outline" size="sm" className="rounded-xl font-bold">
                    Ir al módulo Productos
                  </Button>
                </Link>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key="catalog-grid"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
                >
                  {filteredProducts.map((product: any) => {
                    const isPublished = product.inCatalog === 1;
                    const available = product.availableStock ?? product.stock ?? 0;
                    const committed = product.committedStock ?? 0;
                    const hasSalePrice = (product.salePrice || 0) > 0;
                    const isKefir = product.productionRole === "finished_good";

                    return (
                      <Card
                        key={product.id}
                        className={`overflow-hidden border rounded-[1.5rem] bg-white transition-all duration-300 hover:shadow-lg ${
                          isPublished
                            ? "border-emerald-200 shadow-xs"
                            : "border-slate-200 opacity-90"
                        }`}
                      >
                        <div className="aspect-[4/3] bg-gradient-to-br from-slate-50 to-slate-100 relative">
                          {product.imageUrl ? (
                            <img
                              src={product.imageUrl.split(",")[0]}
                              alt={product.name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="h-12 w-12 text-slate-300" />
                            </div>
                          )}

                          <div className="absolute top-3 left-3">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border shadow-2xs ${
                                isKefir
                                  ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                                  : "bg-blue-100 text-blue-900 border-blue-200"
                              }`}
                            >
                              {isKefir ? "🍶 Kéfir Producido" : "💊 Reventa"}
                            </span>
                          </div>

                          <div className="absolute top-3 right-3">
                            {isPublished ? (
                              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white border-0 text-[10px] font-black gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                En Tienda
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="bg-white/90 text-slate-600 border-slate-300 text-[10px] font-bold">
                                Oculto
                              </Badge>
                            )}
                          </div>
                        </div>

                        <CardContent className="p-4 space-y-3">
                          <div>
                            <h3 className="font-black text-slate-900 text-base leading-tight line-clamp-2">
                              {product.name}
                            </h3>
                            <div className="flex items-center justify-between mt-1">
                              <span className="text-[11px] text-slate-400 font-mono">#{product.code}</span>
                              <span className="text-[10px] font-bold text-emerald-700">
                                {product.storefrontCategory
                                  ? STOREFRONT_CAT_LABELS[product.storefrontCategory] || product.storefrontCategory
                                  : "Sin categoría web"}
                              </span>
                            </div>
                          </div>

                          {/* Stock desde Inventario */}
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                            <span className="text-[11px] font-bold text-slate-600">Stock Inventario:</span>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-sm font-black ${
                                  available > 0 ? "text-emerald-700" : "text-rose-600"
                                }`}
                              >
                                {available} disp.
                              </span>
                              {committed > 0 && (
                                <span className="text-[10px] font-bold text-amber-600">
                                  ({committed} res.)
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Precios de venta */}
                          <div className="grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-2.5 text-center">
                            <div className="bg-slate-50 rounded-lg p-1.5">
                              <p className="text-[8px] font-black text-slate-400 uppercase">Público</p>
                              <p className="text-xs font-black text-slate-900">
                                {hasSalePrice ? formatCurrency(product.salePrice) : "—"}
                              </p>
                            </div>
                            <div className="bg-emerald-50/50 rounded-lg p-1.5">
                              <p className="text-[8px] font-black text-emerald-600 uppercase">Descuento</p>
                              <p className="text-xs font-black text-emerald-800">
                                {product.discountPrice ? formatCurrency(product.discountPrice) : "—"}
                              </p>
                            </div>
                            <div className="bg-violet-50/50 rounded-lg p-1.5">
                              <p className="text-[8px] font-black text-violet-600 uppercase">Mayorista</p>
                              <p className="text-xs font-black text-violet-800">
                                {product.wholesalePrice ? formatCurrency(product.wholesalePrice) : "—"}
                              </p>
                            </div>
                          </div>

                          {!hasSalePrice && (
                            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>Asigna precio de venta antes de publicar</span>
                            </div>
                          )}

                          {/* Switch Tienda Online */}
                          {user?.role === "admin" && (
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-100">
                              <div className="space-y-0.5">
                                <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                                  <ShoppingCart className="w-3 h-3 text-emerald-600" />
                                  Mostrar en Tienda Online
                                </span>
                                <p className="text-[9px] text-slate-500">
                                  {isPublished ? "Visible para clientes" : "Oculto en vitrina"}
                                </p>
                              </div>
                              <Switch
                                checked={isPublished}
                                disabled={toggleCatalogMutation.isPending}
                                onCheckedChange={(checked) => {
                                  if (checked && !hasSalePrice) {
                                    toast.warning("Asigna primero el precio de venta en 'Editar Ficha Comercial'");
                                    return;
                                  }
                                  toggleCatalogMutation.mutate({
                                    productId: product.id,
                                    inCatalog: checked ? 1 : 0,
                                  });
                                }}
                              />
                            </div>
                          )}

                          {/* Acción Editar Ficha Comercial */}
                          {user?.role === "admin" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full gap-1.5 rounded-xl text-xs h-9 border-slate-200 hover:bg-slate-900 hover:text-white"
                              onClick={() => setSelectedProduct(product)}
                            >
                              <Edit2 className="h-3 w-3" />
                              Editar Ficha Comercial
                            </Button>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            )}
          </TabsContent>

          <TabsContent value="settings">
            <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm">
              <StoreSettings />
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {selectedProduct && (
        <EditProductDialog
          product={selectedProduct}
          isOpen={!!selectedProduct}
          onOpenChange={(open) => {
            if (!open) setSelectedProduct(null);
          }}
          onProductUpdated={() => {
            setSelectedProduct(null);
            refetch();
            utils.inventory.listProducts.invalidate();
            utils.inventory.getCatalogProductsForSale.invalidate();
          }}
        />
      )}
    </div>
  );
}

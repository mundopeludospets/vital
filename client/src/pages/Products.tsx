import { useState, useMemo, useCallback } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Search,
  Edit2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Package,
  Factory,
  ArrowRight,
  ShoppingBag,
  Globe,
  Boxes,
} from "lucide-react";
import { AddProductDialog } from "@/components/AddProductDialog";
import { EditProductDialog } from "@/components/EditProductDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatCurrency } from "@/lib/currency";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

const ITEMS_PER_PAGE = 12;

function getProductKind(p: any): "raw_material" | "insumo" | "kefir_produced" | "resale" {
  if (p.category === "raw_material") return "raw_material";
  if (p.category === "insumo" || p.category === "supplies") return "insumo";
  if (p.productionRole === "finished_good") return "kefir_produced";
  return "resale";
}

export default function Products() {
  const { user } = useAuth();
  const utils = trpc.useContext();

  const { data: products, isLoading, refetch } = trpc.inventory.listProducts.useQuery(undefined, {
    staleTime: 30_000,
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all"); // "all" | "active" | "production" | "inactive"
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [productToDelete, setProductToDelete] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const deleteProductMutation = trpc.inventory.deleteProductSafe.useMutation({
    onSuccess: (res: any) => {
      if (res?.archived) {
        toast.info(res.message || "Producto archivado e inactivado para proteger el historial.");
      } else {
        toast.success(res.message || "Producto eliminado exitosamente.");
      }
      setProductToDelete(null);
      utils.inventory.listProducts.invalidate();
      utils.inventory.getProductsWithStock.invalidate();
      utils.inventory.getCatalogProductsForSale.invalidate();
      utils.inventory.listInventory.invalidate();
    },
    onError: (err) => {
      toast.error(`Error al eliminar producto: ${err.message}`);
      setProductToDelete(null);
    },
  });

  const filteredProducts = useMemo(() => {
    setCurrentPage(1);
    if (!products) return [];
    return products.filter((p: any) => {
      const matchesSearch =
        p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.code?.toLowerCase().includes(searchTerm.toLowerCase());

      const kind = getProductKind(p);
      const matchesCategory = categoryFilter === "all" || kind === categoryFilter;

      let matchesStatus = true;
      if (statusFilter === "active") {
        matchesStatus = p.status !== "inactive";
      } else if (statusFilter === "production") {
        matchesStatus = (kind === "raw_material" || kind === "insumo") && p.status !== "inactive";
      } else if (statusFilter === "sellable") {
        matchesStatus = (kind === "kefir_produced" || kind === "resale") && p.status !== "inactive";
      } else if (statusFilter === "inactive") {
        matchesStatus = p.status === "inactive";
      }

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [products, searchTerm, categoryFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredProducts.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredProducts, currentPage]);

  const categories = [
    { id: "all", label: "Todos los Productos" },
    { id: "raw_material", label: "🥛 Materias Primas" },
    { id: "insumo", label: "🍾 Insumos / Empaques" },
    { id: "kefir_produced", label: "🍶 Kéfir Producido" },
    { id: "resale", label: "💊 Reventa / Suplementos" },
  ];

  const handleEditClick = useCallback((product: any) => {
    setSelectedProduct(product);
  }, []);

  const handleEditClose = useCallback(() => {
    setSelectedProduct(null);
  }, []);

  const handleProductUpdated = useCallback(() => {
    setSelectedProduct(null);
    refetch();
    utils.inventory.getProductsWithStock.invalidate();
    utils.inventory.getCatalogProductsForSale.invalidate();
  }, [refetch, utils]);

  const productCounts = useMemo(() => {
    if (!products) {
      return {
        total: 0,
        production: 0,
        sellable: 0,
        inactive: 0,
        raw_material: 0,
        insumo: 0,
        kefir_produced: 0,
        resale: 0,
      };
    }
    let production = 0;
    let sellable = 0;
    let inactive = 0;
    let raw_material = 0;
    let insumo = 0;
    let kefir_produced = 0;
    let resale = 0;

    for (const p of products as any[]) {
      const kind = getProductKind(p);
      if (kind === "raw_material") raw_material++;
      else if (kind === "insumo") insumo++;
      else if (kind === "kefir_produced") kefir_produced++;
      else resale++;

      if (p.status === "inactive") {
        inactive++;
      } else if (kind === "raw_material" || kind === "insumo") {
        production++;
      } else {
        sellable++;
      }
    }

    return {
      total: products.length,
      production,
      sellable,
      inactive,
      raw_material,
      insumo,
      kefir_produced,
      resale,
    };
  }, [products]);

  const kindMeta: Record<
    "raw_material" | "insumo" | "kefir_produced" | "resale",
    { badge: string; color: string; destination: string; icon: string }
  > = {
    raw_material: {
      badge: "🥛 Materia Prima",
      color: "bg-amber-100 text-amber-900 border-amber-200",
      destination: "Uso: Producción Kéfir",
      icon: "🥛",
    },
    insumo: {
      badge: "🍾 Insumo / Empaque",
      color: "bg-indigo-100 text-indigo-900 border-indigo-200",
      destination: "Uso: Envasado / Producción",
      icon: "🍾",
    },
    kefir_produced: {
      badge: "🍶 Kéfir Producido",
      color: "bg-emerald-100 text-emerald-900 border-emerald-200",
      destination: "Origen: Producción → Venta",
      icon: "🍶",
    },
    resale: {
      badge: "💊 Reventa / Suplemento",
      color: "bg-blue-100 text-blue-900 border-blue-200",
      destination: "Origen: Compra → Venta Directa",
      icon: "💊",
    },
  };

  if (isLoading) {
    return (
      <div className="min-h-full bg-background p-4 md:p-6 mb-20 md:mb-0">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">Productos</h1>
            <p className="text-sm text-slate-500 mt-1.5">Cargando fichas de productos...</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="rounded-[1.5rem] bg-slate-100 animate-pulse h-56" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-background p-4 md:p-6 mb-20 md:mb-0">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Registro de <span className="text-blue-600">Productos</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 max-w-3xl">
              Define todos los artículos del negocio: materias primas, insumos, empaques, kéfir producido y suplementos de reventa. El stock, ubicación y vencimientos se ven en <strong>Inventario</strong>; la venta al público se gestiona en <strong>Catálogo</strong>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/purchases">
              <Button variant="outline" size="sm" className="gap-1.5 rounded-xl border-slate-200 font-bold">
                <ShoppingBag className="h-4 w-4 text-blue-600" />
                Compras
              </Button>
            </Link>
            <Link href="/inventory">
              <Button variant="outline" size="sm" className="gap-1.5 rounded-xl border-slate-200 font-bold">
                <Boxes className="h-4 w-4 text-emerald-600" />
                Inventario
              </Button>
            </Link>
            <Link href="/catalog">
              <Button variant="outline" size="sm" className="gap-1.5 rounded-xl border-slate-200 font-bold">
                <Globe className="h-4 w-4 text-indigo-600" />
                Catálogo
              </Button>
            </Link>
            {user?.role === "admin" && (
              <AddProductDialog
                onProductAdded={() => {
                  refetch();
                  utils.inventory.getProductsWithStock.invalidate();
                  utils.inventory.getCatalogProductsForSale.invalidate();
                }}
              />
            )}
          </div>
        </div>

        {/* Flujo Operativo */}
        <div className="hidden md:flex items-center justify-between gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 text-white text-xs shadow-md">
          <div className="flex items-center gap-2 font-bold">
            <span className="px-2.5 py-1 rounded-lg bg-blue-500/30 border border-blue-400/40 text-blue-200">
              1. Productos (Aquí)
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200">
              2. Compras / Producción
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200">
              3. Inventario (Stock, Ubicación, Vencimiento)
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-200">
              4. Catálogo y Tienda Online
            </span>
          </div>
          <span className="text-[11px] text-slate-300 font-medium">
            {productCounts.total} productos registrados
          </span>
        </div>

        {/* Resumen Superior */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            onClick={() => setStatusFilter("all")}
            className={`p-3.5 rounded-2xl text-left border transition-all ${
              statusFilter === "all"
                ? "bg-slate-900 text-white border-slate-900 shadow-md"
                : "bg-white text-slate-700 border-slate-100 hover:border-slate-200"
            }`}
          >
            <p className="text-[11px] font-bold opacity-75">Total Registrados</p>
            <p className="text-2xl font-black">{productCounts.total}</p>
          </button>

          <button
            onClick={() => setStatusFilter("production")}
            className={`p-3.5 rounded-2xl text-left border transition-all ${
              statusFilter === "production"
                ? "bg-amber-600 text-white border-amber-600 shadow-md"
                : "bg-white text-amber-800 border-amber-100 hover:border-amber-200"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Factory className="w-3.5 h-3.5 opacity-80" />
              <p className="text-[11px] font-bold opacity-90">Insumos y M. Prima</p>
            </div>
            <p className="text-2xl font-black">{productCounts.production}</p>
          </button>

          <button
            onClick={() => setStatusFilter("sellable")}
            className={`p-3.5 rounded-2xl text-left border transition-all ${
              statusFilter === "sellable"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-md"
                : "bg-white text-emerald-700 border-emerald-100 hover:border-emerald-200"
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 opacity-80" />
              <p className="text-[11px] font-bold opacity-90">Terminados y Reventa</p>
            </div>
            <p className="text-2xl font-black">{productCounts.sellable}</p>
          </button>

          <button
            onClick={() => setStatusFilter("inactive")}
            className={`p-3.5 rounded-2xl text-left border transition-all ${
              statusFilter === "inactive"
                ? "bg-rose-700 text-white border-rose-700 shadow-md"
                : "bg-white text-rose-700 border-rose-100 hover:border-rose-200"
            }`}
          >
            <p className="text-[11px] font-bold opacity-75">Inactivos / Archivados</p>
            <p className="text-2xl font-black">{productCounts.inactive}</p>
          </button>
        </div>

        {/* Barra de filtros */}
        <Card className="border-none shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-[1.5rem] bg-white/95 p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <div className="relative flex-1 group">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-blue-500 transition-colors" />
              <Input
                placeholder="Buscar producto por nombre o código SKU..."
                className="pl-11 h-11 rounded-xl border-slate-200 bg-slate-50/50 focus:ring-2 focus:ring-blue-500/20 transition-all"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                    categoryFilter === cat.id
                      ? "bg-slate-900 text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {statusFilter !== "all" && (
              <button
                onClick={() => setStatusFilter("all")}
                className="text-xs text-blue-600 hover:underline font-bold"
              >
                Ver todos
              </button>
            )}
          </div>
        </Card>

        {/* Contador */}
        <div className="flex items-center justify-between px-1">
          <p className="text-sm text-slate-500 font-medium">
            <span className="font-black text-slate-800">{filteredProducts.length}</span> productos encontrados
            {searchTerm && (
              <>
                {" "}
                · búsqueda: "<span className="text-blue-600 font-bold">{searchTerm}</span>"
              </>
            )}
          </p>
          {totalPages > 1 && (
            <p className="text-xs text-slate-400 font-medium">
              Página {currentPage} de {totalPages}
            </p>
          )}
        </div>

        {/* Grid */}
        <AnimatePresence mode="wait">
          {paginatedProducts.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center py-20 gap-4 bg-white rounded-[2rem] border border-slate-100"
            >
              <div className="w-20 h-20 rounded-[1.5rem] bg-slate-100 flex items-center justify-center">
                <Package className="h-8 w-8 text-slate-400" />
              </div>
              <div className="text-center">
                <h3 className="text-lg font-black text-slate-800">No se encontraron productos</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm">
                  {searchTerm
                    ? `No hay productos que coincidan con "${searchTerm}".`
                    : "Registra materias primas, botellas, etiquetas, kéfir producido o suplementos usando el botón Nuevo Producto."}
                </p>
              </div>
              {(searchTerm || categoryFilter !== "all" || statusFilter !== "all") && (
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-xl text-xs"
                  onClick={() => {
                    setSearchTerm("");
                    setCategoryFilter("all");
                    setStatusFilter("all");
                  }}
                >
                  Restablecer filtros
                </Button>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
            >
              {paginatedProducts.map((product: any, idx: number) => {
                const kind = getProductKind(product);
                const meta = kindMeta[kind];
                const isSellableKind = kind === "kefir_produced" || kind === "resale";
                const isInactive = product.status === "inactive";

                return (
                  <motion.div
                    key={product.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                  >
                    <Card
                      className={`group overflow-hidden border rounded-[1.5rem] bg-white transition-all duration-300 hover:shadow-lg ${
                        isInactive
                          ? "border-slate-200 opacity-60 bg-slate-50/50"
                          : "border-slate-200 shadow-xs hover:border-slate-300"
                      }`}
                    >
                      <div className="aspect-[16/10] bg-gradient-to-br from-slate-50 to-slate-100 relative">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl.split(",")[0]}
                            alt={product.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1">
                            <span className="text-3xl">{meta.icon}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                              {product.unit || "unidad"}
                            </span>
                          </div>
                        )}

                        <div className="absolute top-2.5 left-2.5">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border shadow-2xs ${meta.color}`}>
                            {meta.badge}
                          </span>
                        </div>

                        {isInactive && (
                          <div className="absolute top-2.5 right-2.5">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-50 text-rose-700 border border-rose-200">
                              Inactivo
                            </span>
                          </div>
                        )}
                      </div>

                      <CardContent className="p-4 space-y-3">
                        <div>
                          <h3 className="font-black text-slate-900 text-base leading-tight line-clamp-2">
                            {product.name}
                          </h3>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-[11px] text-slate-400 font-mono">#{product.code}</span>
                            <span className="text-[10px] font-bold text-slate-500">{meta.destination}</span>
                          </div>
                        </div>

                        {/* Presentación */}
                        <div className="p-2.5 rounded-xl bg-slate-50/90 border border-slate-100 flex items-center justify-between text-xs">
                          <span className="text-slate-500 font-semibold">Presentación:</span>
                          <span className="font-bold text-slate-800">
                            {product.presentationQuantity || 1} {product.presentationUnit || product.unit || "unidad"}
                            {product.presentationVolumeMl ? ` (${product.presentationVolumeMl} ml)` : ""}
                            {product.presentationWeightGr ? ` (${product.presentationWeightGr} g)` : ""}
                          </span>
                        </div>

                        {/* Precios de ficha */}
                        {isSellableKind ? (
                          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5">
                            <div>
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
                                Costo Ref.
                              </p>
                              <p className="text-sm font-black text-blue-600">
                                {product.price ? formatCurrency(product.price) : "—"}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
                                P. Venta Sugerido
                              </p>
                              <p className="text-sm font-black text-emerald-600">
                                {product.salePrice ? formatCurrency(product.salePrice) : "Sin definir"}
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                            <div>
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
                                Costo de Compra Ref.
                              </p>
                              <p className="text-sm font-black text-sky-700">
                                {product.price ? formatCurrency(product.price) : "Por comprar"}
                              </p>
                            </div>
                            <span className="text-[10px] font-semibold text-slate-500">
                              por {product.unit || "unidad"}
                            </span>
                          </div>
                        )}

                        {/* Botones */}
                        {user?.role === "admin" && (
                          <div className="flex items-center gap-1.5 pt-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-1 gap-1.5 rounded-xl text-xs h-9 border-slate-200 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all duration-200"
                              onClick={() => handleEditClick(product)}
                            >
                              <Edit2 className="h-3 w-3" />
                              Editar Ficha
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              className="h-9 px-2.5 rounded-xl border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                              title="Eliminar o archivar producto"
                              onClick={() => setProductToDelete(product)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <Button
              variant="outline"
              size="icon"
              className="rounded-xl h-10 w-10 border-slate-200"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>

            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`w-10 h-10 rounded-xl text-sm font-bold transition-all duration-200 ${
                    currentPage === page
                      ? "bg-slate-900 text-white shadow-md"
                      : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                  }`}
                >
                  {page}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="icon"
              className="rounded-xl h-10 w-10 border-slate-200"
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Métricas por Tipo */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          {[
            { label: "Materias Primas", count: productCounts.raw_material, color: "text-amber-600" },
            { label: "Insumos / Empaque", count: productCounts.insumo, color: "text-indigo-600" },
            { label: "Kéfir Producido", count: productCounts.kefir_produced, color: "text-emerald-600" },
            { label: "Reventa / Suplementos", count: productCounts.resale, color: "text-blue-600" },
          ].map((item) => (
            <div key={item.label} className="text-center p-3 rounded-2xl bg-white border border-slate-100">
              <p className={`text-xl font-black ${item.color}`}>{item.count}</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide mt-0.5">{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      {selectedProduct && (
        <EditProductDialog
          product={selectedProduct}
          isOpen={!!selectedProduct}
          onOpenChange={(open) => {
            if (!open) handleEditClose();
          }}
          onProductUpdated={handleProductUpdated}
        />
      )}

      <AlertDialog
        open={!!productToDelete}
        onOpenChange={(open) => {
          if (!open) setProductToDelete(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">
              ¿Eliminar o archivar "{productToDelete?.name}"?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500 space-y-2">
              <p>
                Si este producto tiene historial de pedidos, compras o movimientos, el sistema lo{" "}
                <strong>archivará e inactivará de forma segura</strong> para preservar la contabilidad.
              </p>
              <p>
                Si es un producto nuevo sin historial, será <strong>eliminado definitivamente</strong>.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="rounded-xl text-xs">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl text-xs bg-red-600 hover:bg-red-700 text-white"
              onClick={() => {
                if (productToDelete) {
                  deleteProductMutation.mutate({ productId: productToDelete.id });
                }
              }}
            >
              {deleteProductMutation.isPending ? "Procesando..." : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { parseInputAmount } from "@/lib/currency";
import { Edit2, X, Globe, Sparkles, Tag, ShieldCheck, HeartPulse } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

interface EditProductDialogProps {
  product: any;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onProductUpdated?: () => void;
}

export function EditProductDialog({ product, isOpen: externalIsOpen, onOpenChange: externalOnOpenChange, onProductUpdated }: EditProductDialogProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = externalIsOpen !== undefined ? externalIsOpen : internalIsOpen;
  const setIsOpen = externalOnOpenChange || setInternalIsOpen;
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    category: "finished_product",
    price: "",
    salePrice: "",
    wholesalePrice: "",
    discountPrice: "",
    imageUrl: "",
    imageUrl2: "",
    imageUrl3: "",
    status: "active",
    unit: "unidad",
    presentationQuantity: "1",
    presentationUnit: "unidad",
    presentationVolumeMl: "",
    presentationWeightGr: "",
    productionRole: "none",
    storageLocation: "",
    supplierName: "",
    productionNotes: "",
    // Campos de Tienda Online
    storefrontCategory: "none",
    storefrontSubcategory: "",
    description: "",
    benefits: "",
    nutritionalInfo: "",
    isFeatured: 0,
    tags: [] as string[],
  });
  const [activeImageIndex, setActiveImageIndex] = useState<1 | 2 | 3>(1);
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);

  const STOREFRONT_CATEGORIES = [
    { value: "none", label: "No mostrar en Tienda Online (Solo Inventario Interno)" },
    { value: "proteinas", label: "Proteínas" },
    { value: "vitaminas_minerales", label: "Vitaminas y Minerales" },
    { value: "bienestar_natural", label: "Bienestar Natural" },
    { value: "packs", label: "Packs y Tratamientos" },
  ];

  const POPULAR_TAGS = [
    { id: "apto_vegano", label: "Apto Vegano" },
    { id: "sin_gluten", label: "Sin Gluten" },
    { id: "organico", label: "Orgánico" },
    { id: "mas_vendido", label: "Más Vendido" },
    { id: "inmunidad", label: "Inmunidad" },
    { id: "energia", label: "Energía" },
    { id: "nuevo", label: "Nuevo Lanzamiento" },
  ];

  const handleToggleTag = (tagId: string) => {
    setFormData((prev) => {
      const exists = prev.tags.includes(tagId);
      const newTags = exists
        ? prev.tags.filter((t) => t !== tagId)
        : [...prev.tags, tagId];
      return { ...prev, tags: newTags };
    });
  };

  useEffect(() => {
    if (product && isOpen) {
      const initialTags = product.tags
        ? product.tags.split(",").map((t: string) => t.trim()).filter(Boolean)
        : [];

      const rawImg = product.imageUrl || "";
      const imgs = rawImg.includes(",") ? rawImg.split(",").map((s: string) => s.trim()) : [rawImg];

      setFormData({
        code: product.code || "",
        name: product.name || "",
        category: product.category || "finished_product",
        price: product.price ? (product.price / 100).toString() : "",
        salePrice: product.salePrice ? (product.salePrice / 100).toString() : "",
        wholesalePrice: product.wholesalePrice ? (product.wholesalePrice / 100).toString() : "",
        discountPrice: product.discountPrice ? (product.discountPrice / 100).toString() : "",
        imageUrl: imgs[0] || "",
        imageUrl2: imgs[1] || "",
        imageUrl3: imgs[2] || "",
        status: product.status || "active",
        unit: product.unit || "unidad",
        presentationQuantity: product.presentationQuantity ? product.presentationQuantity.toString() : "1",
        presentationUnit: product.presentationUnit || "unidad",
        presentationVolumeMl: product.presentationVolumeMl ? product.presentationVolumeMl.toString() : "",
        presentationWeightGr: product.presentationWeightGr ? product.presentationWeightGr.toString() : "",
        productionRole: product.productionRole || "none",
        storageLocation: product.storageLocation || "",
        supplierName: product.supplierName || "",
        productionNotes: product.productionNotes || "",
        storefrontCategory: product.storefrontCategory || "none",
        storefrontSubcategory: product.storefrontSubcategory || "",
        description: product.description || "",
        benefits: product.benefits || "",
        nutritionalInfo: product.nutritionalInfo || "",
        isFeatured: product.isFeatured || 0,
        tags: initialTags,
      });
      setActiveImageIndex(1);
    }
  }, [product, isOpen]);

  const getCurrentImageUrl = (slot: 1 | 2 | 3) => {
    if (slot === 1) return formData.imageUrl;
    if (slot === 2) return formData.imageUrl2;
    return formData.imageUrl3;
  };

  const setImageUrlForSlot = (slot: 1 | 2 | 3, url: string) => {
    if (slot === 1) setFormData((prev) => ({ ...prev, imageUrl: url }));
    else if (slot === 2) setFormData((prev) => ({ ...prev, imageUrl2: url }));
    else setFormData((prev) => ({ ...prev, imageUrl3: url }));
  };

  const uploadFileForSlot = async (file: File, slot: 1 | 2 | 3) => {
    setUploadingSlot(slot);
    try {
      const formDataToSend = new FormData();
      formDataToSend.append("file", file);

      const response = await fetch("/api/upload-image", {
        method: "POST",
        body: formDataToSend,
      });

      if (!response.ok) {
        throw new Error("Error al subir la imagen");
      }

      const data = await response.json();
      setImageUrlForSlot(slot, data.url);
      toast.success(`Foto #${slot} subida exitosamente`);
    } catch (error) {
      console.error("Error uploading image:", error);
      toast.error(`Error al subir la foto #${slot}`);
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleFileSelectForSlot = async (e: ChangeEvent<HTMLInputElement>, slot: 1 | 2 | 3) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Por favor selecciona un archivo de imagen válido");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen no debe superar 5MB");
      return;
    }

    await uploadFileForSlot(file, slot);
  };

  const handleRemoveImageSlot = (slot: 1 | 2 | 3) => {
    setImageUrlForSlot(slot, "");
  };

  const updateProductMutation = trpc.inventory.updateProduct.useMutation({
    onSuccess: () => {
      toast.success("Producto actualizado exitosamente");
      setIsOpen(false);
      onProductUpdated?.();
    },
    onError: (error: any) => {
      toast.error(error.message || "Error al actualizar el producto");
    },
  });

  const handleSubmit = () => {
    // Combinar las 3 imágenes (la principal y las adicionales separadas por coma)
    const allImages = [formData.imageUrl, formData.imageUrl2, formData.imageUrl3]
      .map((url) => url.trim())
      .filter(Boolean);
    const combinedImageUrl = allImages.length > 0 ? allImages.join(",") : "";

    updateProductMutation.mutate({
      id: product.id,
      code: formData.code,
      name: formData.name,
      category: formData.category as "finished_product" | "raw_material" | "supplies" | "insumo",
      price: Math.max(0, parseInputAmount(formData.price)),
      salePrice: formData.salePrice ? Math.max(0, parseInputAmount(formData.salePrice)) : 0,
      wholesalePrice: formData.wholesalePrice ? Math.max(0, parseInputAmount(formData.wholesalePrice)) : 0,
      discountPrice: formData.discountPrice ? Math.max(0, parseInputAmount(formData.discountPrice)) : 0,
      imageUrl: combinedImageUrl,
      status: formData.status as "active" | "production" | "inactive",
      unit: formData.unit,
      presentationQuantity: formData.presentationQuantity ? parseInt(formData.presentationQuantity, 10) : 1,
      presentationUnit: formData.presentationUnit,
      presentationVolumeMl: formData.presentationVolumeMl ? parseInt(formData.presentationVolumeMl, 10) : 0,
      presentationWeightGr: formData.presentationWeightGr ? parseInt(formData.presentationWeightGr, 10) : 0,
      productionRole: formData.productionRole as any,
      storageLocation: formData.storageLocation || null,
      supplierName: formData.supplierName || null,
      productionNotes: formData.productionNotes || null,
      storefrontCategory: formData.storefrontCategory !== "none" ? formData.storefrontCategory : null,
      storefrontSubcategory: formData.storefrontSubcategory || null,
      description: formData.description || null,
      benefits: formData.benefits || null,
      nutritionalInfo: formData.nutritionalInfo || null,
      isFeatured: formData.isFeatured ? 1 : 0,
      tags: formData.tags.length > 0 ? formData.tags.join(",") : null,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(v) => setIsOpen(v)}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2">
          <Edit2 className="h-4 w-4" />
          Editar
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-950 border-white/40 shadow-2xl rounded-[1.8rem]">
        <DialogHeader>
          <DialogTitle>Editar Producto</DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Modifica los detalles del producto seleccionado.
          </p>
        </DialogHeader>

        <div className="space-y-6">
          <div>
            <Label htmlFor={`name-${product.id}`}>Nombre del Producto</Label>
            <Input
              id={`name-${product.id}`}
              placeholder="Ej: Camiseta Algodon Premium"
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor={`code-${product.id}`} className="text-sm font-semibold text-slate-700">SKU (Codigo)</Label>
              <Input
                id={`code-${product.id}`}
                placeholder="Ej: COCO-001"
                value={formData.code}
                className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white"
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, code: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`category-${product.id}`} className="text-sm font-semibold text-slate-700">Categoria</Label>
              <Select
                value={formData.category}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, category: value }))
                }
              >
                <SelectTrigger id={`category-${product.id}`} className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="finished_product">Producto Terminado</SelectItem>
                  <SelectItem value="raw_material">Materia Prima</SelectItem>
                  <SelectItem value="supplies">Suministro</SelectItem>
                  <SelectItem value="insumo">Insumo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <Label htmlFor={`price-${product.id}`} className="text-sm font-semibold text-slate-700">Precio de Compra (Bs.)</Label>
              <Input
                id={`price-${product.id}`}
                type="number"
                step="any"
                inputMode="decimal"
                onFocus={(e) => e.target.select()}
                placeholder="0"
                value={formData.price}
                className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white"
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, price: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <Label htmlFor={`status-${product.id}`}>Estado del Producto</Label>
              <Select
                value={formData.status}
                onValueChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    status: value,
                    category: value === "production" && prev.category === "finished_product" ? "raw_material" : prev.category
                  }))
                }
              >
                <SelectTrigger id={`status-${product.id}`} className="h-12 rounded-xl bg-slate-50/50 border-slate-200">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                      <span>Disponible para la venta (Tienda Online y Pedidos)</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="production">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                      <span>Disponible para producción (Materia prima / Insumo)</span>
                    </span>
                  </SelectItem>
                  <SelectItem value="inactive">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" />
                      <span>Inactivo</span>
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Precios de venta: solo visibles si está disponible para venta */}
          {formData.status === "active" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`salePrice-${product.id}`} className="text-sm font-semibold text-slate-700">Precio de Venta (Bs.)</Label>
                  <Input
                    id={`salePrice-${product.id}`}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    onFocus={(e) => e.target.select()}
                    placeholder="0"
                    value={formData.salePrice}
                    className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white"
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, salePrice: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`wholesalePrice-${product.id}`} className="text-sm font-semibold text-slate-700">Precio Mayorista (Bs.)</Label>
                  <Input
                    id={`wholesalePrice-${product.id}`}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    onFocus={(e) => e.target.select()}
                    placeholder="0"
                    value={formData.wholesalePrice}
                    className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white"
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, wholesalePrice: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`discountPrice-${product.id}`} className="text-sm font-semibold text-slate-700">Precio Descuento (Bs.)</Label>
                  <Input
                    id={`discountPrice-${product.id}`}
                    type="number"
                    step="any"
                    inputMode="decimal"
                    onFocus={(e) => e.target.select()}
                    placeholder="0"
                    value={formData.discountPrice}
                    className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white"
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, discountPrice: e.target.value }))
                    }
                  />
                </div>
              </div>
            </div>
          )}

          {/* Datos técnicos para producción: visibles si es materia prima/insumo O si su estado es 'production' */}
          {(formData.status === "production" || formData.category === "raw_material" || formData.category === "insumo") && (
            <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-4 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
              <div>
                <Label className="text-base font-semibold text-slate-800">Datos técnicos para producción</Label>
                <p className="text-xs text-muted-foreground mt-1">
                  Estos campos conectan compras, inventario y producción con la misma ficha de insumo.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`unit-${product.id}`}>Unidad operativa</Label>
                  <Select value={formData.unit} onValueChange={(value) => setFormData((prev) => ({ ...prev, unit: value }))}>
                    <SelectTrigger id={`unit-${product.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unidad">Unidad</SelectItem>
                      <SelectItem value="L">Litro</SelectItem>
                      <SelectItem value="ml">Mililitro</SelectItem>
                      <SelectItem value="kg">Kilogramo</SelectItem>
                      <SelectItem value="g">Gramo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`presentationQuantity-${product.id}`}>Cantidad por presentacion</Label>
                  <Input
                    id={`presentationQuantity-${product.id}`}
                    type="number"
                    min="1"
                    value={formData.presentationQuantity}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationQuantity: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`presentationUnit-${product.id}`}>Unidad de compra</Label>
                  <Input
                    id={`presentationUnit-${product.id}`}
                    placeholder="Ej: bolsa, botella, paquete"
                    value={formData.presentationUnit}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationUnit: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`productionRole-${product.id}`}>Rol en produccion</Label>
                  <Select value={formData.productionRole} onValueChange={(value) => setFormData((prev) => ({ ...prev, productionRole: value }))}>
                    <SelectTrigger id={`productionRole-${product.id}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sin rol productivo</SelectItem>
                      <SelectItem value="milk">Leche / base liquida</SelectItem>
                      <SelectItem value="sugar">Azucar / endulzante</SelectItem>
                      <SelectItem value="culture">Nodulo / cultivo</SelectItem>
                      <SelectItem value="bottle">Envase / botella</SelectItem>
                      <SelectItem value="cap">Tapa</SelectItem>
                      <SelectItem value="label">Etiqueta</SelectItem>
                      <SelectItem value="packaging">Empaque</SelectItem>
                      <SelectItem value="finished_good">Producto terminado</SelectItem>
                      <SelectItem value="other">Otro insumo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`presentationVolumeMl-${product.id}`}>Volumen por presentacion (ml)</Label>
                  <Input
                    id={`presentationVolumeMl-${product.id}`}
                    type="number"
                    placeholder="Ej: 800"
                    value={formData.presentationVolumeMl}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationVolumeMl: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`presentationWeightGr-${product.id}`}>Peso por presentacion (g)</Label>
                  <Input
                    id={`presentationWeightGr-${product.id}`}
                    type="number"
                    placeholder="Ej: 1000"
                    value={formData.presentationWeightGr}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationWeightGr: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor={`storageLocation-${product.id}`}>Ubicacion / almacenamiento</Label>
                  <Input
                    id={`storageLocation-${product.id}`}
                    placeholder="Ej: Camara fria, estante A"
                    value={formData.storageLocation}
                    onChange={(e) => setFormData((prev) => ({ ...prev, storageLocation: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`supplierName-${product.id}`}>Proveedor habitual</Label>
                  <Input
                    id={`supplierName-${product.id}`}
                    placeholder="Ej: Proveedor leche"
                    value={formData.supplierName}
                    onChange={(e) => setFormData((prev) => ({ ...prev, supplierName: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor={`productionNotes-${product.id}`}>Notas de uso en produccion</Label>
                <Input
                  id={`productionNotes-${product.id}`}
                  placeholder="Ej: usar primero lotes abiertos, mantener refrigerado"
                  value={formData.productionNotes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, productionNotes: e.target.value }))}
                />
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* SECCIÓN: TIENDA ONLINE & CARACTERÍSTICAS DE LA FICHA DEL PRODUCTO */}
          {/* Solo visible si el producto está destinado a la venta */}
          {/* ================================================================ */}
          {formData.status === "active" && (
            <div className="border border-[#004B24]/20 rounded-2xl p-5 bg-[#F5F9F6] dark:bg-slate-900/60 space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 pb-2 border-b border-[#004B24]/10">
                <Globe className="h-5 w-5 text-[#004B24]" />
                <div>
                  <Label className="text-base font-extrabold text-[#031B03] dark:text-white block">
                    Visibilidad y Ficha en Tienda Online
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Configura cómo se verá este producto en la web pública, categorías, badges y descripción clínica.
                  </p>
                </div>
              </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor={`storefrontCategory-${product.id}`} className="text-xs font-bold text-slate-700">
                  Categoría en Tienda Online
                </Label>
                <Select
                  value={formData.storefrontCategory}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, storefrontCategory: value }))}
                >
                  <SelectTrigger id={`storefrontCategory-${product.id}`} className="h-11 rounded-xl bg-white border-[#004B24]/20">
                    <SelectValue placeholder="Seleccionar categoría web" />
                  </SelectTrigger>
                  <SelectContent>
                    {STOREFRONT_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.value} value={cat.value}>
                        {cat.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor={`storefrontSubcategory-${product.id}`} className="text-xs font-bold text-slate-700">
                  Subcategoría / Presentación
                </Label>
                <Input
                  id={`storefrontSubcategory-${product.id}`}
                  placeholder="Ej: Polvo, Cápsulas, Aceite, Gomitas"
                  value={formData.storefrontSubcategory}
                  className="h-11 rounded-xl bg-white border-[#004B24]/20"
                  onChange={(e) => setFormData((prev) => ({ ...prev, storefrontSubcategory: e.target.value }))}
                />
              </div>
            </div>

            {/* Checkbox de Destacado */}
            <div className="flex flex-wrap items-center gap-6 pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-[#031B03]">
                <Checkbox
                  checked={formData.isFeatured === 1}
                  onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, isFeatured: checked ? 1 : 0 }))}
                />
                <span className="flex items-center gap-1">
                  <Sparkles size={14} className="text-[#FF7006]" />
                  Producto Destacado (Aparece en "Los Más Elegidos" y Mega Menú)
                </span>
              </label>
            </div>

            {/* Selector de Etiquetas y Filtros Rápidos (Apto Vegano, Sin Gluten, etc.) */}
            <div className="space-y-2 pt-2">
              <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Tag size={13} className="text-[#004B24]" />
                Filtros y Etiquetas del Producto (Tags):
              </Label>
              <div className="flex flex-wrap gap-2">
                {POPULAR_TAGS.map((tag) => {
                  const isSelected = formData.tags.includes(tag.id);
                  return (
                    <button
                      type="button"
                      key={tag.id}
                      onClick={() => handleToggleTag(tag.id)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-full transition-all border ${
                        isSelected
                          ? "bg-[#004B24] text-white border-[#004B24] shadow-xs"
                          : "bg-white text-[#031B03]/80 border-[#004B24]/20 hover:bg-[#EAF6EE]"
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Campos de texto para las Pestañas de la Ficha del Producto */}
            <div className="space-y-3 pt-3 border-t border-[#004B24]/10">
              <div className="space-y-1.5">
                <Label htmlFor={`description-${product.id}`} className="text-xs font-bold text-slate-700">
                  Descripción y Acción (Pestaña 1)
                </Label>
                <Textarea
                  id={`description-${product.id}`}
                  rows={2}
                  placeholder="Ej: Fórmula natural de grado clínico desarrollada para máxima absorción y biodisponibilidad..."
                  value={formData.description}
                  className="bg-white border-[#004B24]/20 rounded-xl text-xs"
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor={`benefits-${product.id}`} className="text-xs font-bold text-slate-700">
                    Beneficios Clínicos (Pestaña 2)
                  </Label>
                  <Textarea
                    id={`benefits-${product.id}`}
                    rows={2}
                    placeholder="Ej: Refuerza el sistema inmunológico, salud ósea, reduce estrés..."
                    value={formData.benefits}
                    className="bg-white border-[#004B24]/20 rounded-xl text-xs"
                    onChange={(e) => setFormData((prev) => ({ ...prev, benefits: e.target.value }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`nutritionalInfo-${product.id}`} className="text-xs font-bold text-slate-700">
                    Información Nutricional (Pestaña 3)
                  </Label>
                  <Textarea
                    id={`nutritionalInfo-${product.id}`}
                    rows={2}
                    placeholder="Ej: Por cápsula: Vitamina D3 5000 UI, K2 MK7 100mcg..."
                    value={formData.nutritionalInfo}
                    className="bg-white border-[#004B24]/20 rounded-xl text-xs"
                    onChange={(e) => setFormData((prev) => ({ ...prev, nutritionalInfo: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          </div>
          )}

          {/* ================================================================ */}
          {/* SECCIÓN: 3 IMÁGENES DEL PRODUCTO (Principal, Secundaria, Detalle) */}
          {/* ================================================================ */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-5 bg-slate-50/50 dark:bg-slate-900/40 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div>
                <Label className="text-base font-extrabold text-[#031B03] dark:text-white block">
                  Galería de Fotos del Producto (Hasta 3 imágenes)
                </Label>
                <p className="text-xs text-muted-foreground">
                  Sube foto frontal (principal), reverso o tabla nutricional, y foto de uso o frasco abierto.
                </p>
              </div>
            </div>

            {/* Selector de Slot de Imagen Activo (Pestañas 1, 2, 3) */}
            <div className="grid grid-cols-3 gap-3">
              {[
                { slot: 1 as const, title: "Foto 1 (Principal)" },
                { slot: 2 as const, title: "Foto 2 (Secundaria)" },
                { slot: 3 as const, title: "Foto 3 (Detalle)" },
              ].map(({ slot, title }) => {
                const imgUrl = getCurrentImageUrl(slot);
                const isSelected = activeImageIndex === slot;
                return (
                  <div
                    key={slot}
                    onClick={() => setActiveImageIndex(slot)}
                    className={`relative rounded-xl border-2 p-2.5 cursor-pointer transition-all flex flex-col items-center justify-center text-center ${
                      isSelected
                        ? "border-[#004B24] bg-white shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-slate-100/60"
                    }`}
                  >
                    <div className="w-full aspect-square rounded-lg bg-slate-200/70 overflow-hidden flex items-center justify-center mb-1.5 border border-slate-200">
                      {imgUrl ? (
                        <img src={imgUrl} alt={title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[11px] font-bold text-slate-400">Sin foto</span>
                      )}
                    </div>
                    <span className="text-[11px] font-extrabold text-slate-800 line-clamp-1 block">
                      {title}
                    </span>
                    {imgUrl && (
                      <span className="text-[10px] text-[#004B24] font-bold">Cargada</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Editor de la foto seleccionada (1, 2 o 3) */}
            <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#004B24] uppercase tracking-wider">
                  Editando: Foto #{activeImageIndex} ({activeImageIndex === 1 ? "Principal" : activeImageIndex === 2 ? "Secundaria" : "Detalle"})
                </span>
                {getCurrentImageUrl(activeImageIndex) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleRemoveImageSlot(activeImageIndex)}
                    className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 gap-1 px-2"
                  >
                    <X className="h-3.5 w-3.5" />
                    Quitar esta foto
                  </Button>
                )}
              </div>

              <div>
                <Label htmlFor={`fileInput-${product.id}-${activeImageIndex}`} className="text-xs font-bold text-slate-700 block mb-1">
                  Subir desde archivo (JPG, PNG, WebP máx 5MB)
                </Label>
                <Input
                  id={`fileInput-${product.id}-${activeImageIndex}`}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileSelectForSlot(e, activeImageIndex)}
                  disabled={uploadingSlot !== null}
                  className="h-10 text-xs"
                />
              </div>

              <div>
                <Label htmlFor={`imageUrl-${product.id}-${activeImageIndex}`} className="text-xs font-bold text-slate-700 block mb-1">
                  O pegar enlace directo URL
                </Label>
                <Input
                  id={`imageUrl-${product.id}-${activeImageIndex}`}
                  placeholder="https://..."
                  value={getCurrentImageUrl(activeImageIndex)}
                  onChange={(e) => setImageUrlForSlot(activeImageIndex, e.target.value)}
                  disabled={uploadingSlot !== null}
                  className="h-10 text-xs"
                />
              </div>

              {uploadingSlot === activeImageIndex && (
                <p className="text-xs font-bold text-[#004B24] animate-pulse">
                  Subiendo foto #{activeImageIndex}...
                </p>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={isUploading}
              className="flex-1"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={updateProductMutation.isPending || isUploading}
              className="flex-1"
            >
              {isUploading
                ? "Subiendo imagen..."
                : updateProductMutation.isPending
                  ? "Guardando..."
                  : "Guardar Cambios"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

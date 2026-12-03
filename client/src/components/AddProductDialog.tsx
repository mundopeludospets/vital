import { type ChangeEvent, useRef, useState } from "react";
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
import { Plus, X, Globe, Sparkles, Tag, ShieldCheck, HeartPulse } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

interface AddProductDialogProps {
  onProductAdded?: () => void;
}

export function AddProductDialog({ onProductAdded }: AddProductDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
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
    // Campos específicos para Tienda Online / Ficha de Producto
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

  const createProductMutation = trpc.inventory.createProduct.useMutation({
    onSuccess: () => {
      toast.success("Producto creado exitosamente");
      setIsOpen(false);
      setFormData({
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
        storefrontCategory: "none",
        storefrontSubcategory: "",
        description: "",
        benefits: "",
        nutritionalInfo: "",
        isFeatured: 0,
        tags: [],
      });
      setActiveImageIndex(1);
      onProductAdded?.();
    },
    onError: (error: any) => {
      toast.error(error.message || "Error al crear el producto");
    },
  });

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

  const applyProductPreset = (preset: "raw_material" | "insumo" | "kefir_produced" | "resale") => {
    if (preset === "raw_material") {
      setFormData((prev) => ({
        ...prev,
        category: "raw_material",
        status: "production",
        productionRole: "milk",
        unit: "L",
        presentationUnit: "bolsa",
        storefrontCategory: "none",
      }));
    } else if (preset === "insumo") {
      setFormData((prev) => ({
        ...prev,
        category: "insumo",
        status: "production",
        productionRole: "bottle",
        unit: "unidad",
        presentationUnit: "unidad",
        storefrontCategory: "none",
      }));
    } else if (preset === "kefir_produced") {
      setFormData((prev) => ({
        ...prev,
        category: "finished_product",
        status: "active",
        productionRole: "finished_good",
        unit: "unidad",
        presentationUnit: "botella",
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        category: "finished_product",
        status: "active",
        productionRole: "none",
        unit: "unidad",
        presentationUnit: "frasco",
      }));
    }
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast.error("Por favor ingresa el nombre del producto o artículo");
      return;
    }

    const prefix =
      formData.category === "raw_material"
        ? "MP"
        : formData.category === "insumo" || formData.category === "supplies"
          ? "INS"
          : formData.productionRole === "finished_good"
            ? "KEF"
            : "SUP";
    const resolvedCode =
      formData.code.trim() || `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    const resolvedPrice = formData.price ? Math.max(0, parseInputAmount(formData.price)) : 0;

    // Combinar las 3 imágenes (la principal y las adicionales separadas por coma)
    const allImages = [formData.imageUrl, formData.imageUrl2, formData.imageUrl3]
      .map((url) => url.trim())
      .filter(Boolean);
    const combinedImageUrl = allImages.length > 0 ? allImages.join(",") : undefined;

    createProductMutation.mutate({
      code: resolvedCode,
      name: formData.name.trim(),
      category: formData.category as "finished_product" | "raw_material" | "supplies" | "insumo",
      price: Number.isFinite(resolvedPrice) ? resolvedPrice : 0,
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
      storageLocation: formData.storageLocation || undefined,
      supplierName: formData.supplierName || undefined,
      productionNotes: formData.productionNotes || undefined,
      storefrontCategory: formData.storefrontCategory !== "none" ? formData.storefrontCategory : undefined,
      storefrontSubcategory: formData.storefrontSubcategory || undefined,
      description: formData.description || undefined,
      benefits: formData.benefits || undefined,
      nutritionalInfo: formData.nutritionalInfo || undefined,
      isFeatured: formData.isFeatured ? 1 : 0,
      tags: formData.tags.length > 0 ? formData.tags.join(",") : undefined,
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm">
          <Plus className="h-4 w-4" />
          Nuevo Producto
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-950 border-white/40 shadow-2xl rounded-[1.8rem]">
        <DialogHeader>
          <DialogTitle className="text-xl font-black text-slate-900">Registrar Producto</DialogTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Registra aquí cualquier artículo del negocio (sin cargar stock). Luego podrás ingresar existencias en <strong>Compras</strong> o <strong>Producción</strong>, controlarlas en <strong>Inventario</strong> y publicarlas a la venta en <strong>Catálogo</strong>.
          </p>
        </DialogHeader>

        <div className="space-y-6">
          {/* Selector rápido por tipo de flujo ERP */}
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Tipo de Artículo en el Negocio *
            </Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => applyProductPreset("raw_material")}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  formData.category === "raw_material"
                    ? "border-amber-500 bg-amber-50 text-amber-900 ring-2 ring-amber-500/20"
                    : "border-slate-200 hover:bg-slate-50 text-slate-600"
                }`}
              >
                <span className="text-lg block mb-1">🥛</span>
                <span className="text-xs font-black block">Materia Prima</span>
                <span className="text-[10px] opacity-75 block leading-tight">Leche, azúcar, cultivo</span>
              </button>

              <button
                type="button"
                onClick={() => applyProductPreset("insumo")}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  formData.category === "insumo" || formData.category === "supplies"
                    ? "border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-500/20"
                    : "border-slate-200 hover:bg-slate-50 text-slate-600"
                }`}
              >
                <span className="text-lg block mb-1">🍾</span>
                <span className="text-xs font-black block">Insumo / Empaque</span>
                <span className="text-[10px] opacity-75 block leading-tight">Botellas, tapas, etiquetas</span>
              </button>

              <button
                type="button"
                onClick={() => applyProductPreset("kefir_produced")}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  formData.category === "finished_product" && formData.productionRole === "finished_good"
                    ? "border-emerald-500 bg-emerald-50 text-emerald-900 ring-2 ring-emerald-500/20"
                    : "border-slate-200 hover:bg-slate-50 text-slate-600"
                }`}
              >
                <span className="text-lg block mb-1">🍶</span>
                <span className="text-xs font-black block">Kéfir Producido</span>
                <span className="text-[10px] opacity-75 block leading-tight">Producción propia → Venta</span>
              </button>

              <button
                type="button"
                onClick={() => applyProductPreset("resale")}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  formData.category === "finished_product" && formData.productionRole !== "finished_good"
                    ? "border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-blue-500/20"
                    : "border-slate-200 hover:bg-slate-50 text-slate-600"
                }`}
              >
                <span className="text-lg block mb-1">💊</span>
                <span className="text-xs font-black block">Reventa / Suplemento</span>
                <span className="text-[10px] opacity-75 block leading-tight">Compra directa → Venta</span>
              </button>
            </div>
          </div>

          <div>
            <Label htmlFor="name" className="text-sm font-semibold text-slate-700">Nombre del Artículo *</Label>
            <Input
              id="name"
              placeholder={
                formData.category === "raw_material"
                  ? "Ej: Leche Kream Entera"
                  : formData.category === "insumo"
                    ? "Ej: Botellas 1 Litro Kéfir"
                    : formData.productionRole === "finished_good"
                      ? "Ej: Kéfir Natural Vitalia 1L"
                      : "Ej: Magnesio Glicinato Neuro Relax"
              }
              value={formData.name}
              className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white mt-1"
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="code" className="text-sm font-semibold text-slate-700">SKU / Código (opcional: se genera automático)</Label>
              <Input
                id="code"
                placeholder="Ej: LECHE-01 (o dejar vacío)"
                value={formData.code}
                className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white"
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, code: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category" className="text-sm font-semibold text-slate-700">Categoría</Label>
              <Select
                value={formData.category}
                onValueChange={(value) =>
                  setFormData((prev) => ({ ...prev, category: value }))
                }
              >
                <SelectTrigger id="category" className="h-12 rounded-xl bg-slate-50/50 border-slate-200 focus:bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="finished_product">Producto Terminado / Reventa</SelectItem>
                  <SelectItem value="raw_material">Materia Prima</SelectItem>
                  <SelectItem value="insumo">Insumo / Empaque</SelectItem>
                  <SelectItem value="supplies">Suministro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price" className="text-sm font-semibold text-slate-700">
                Costo de Referencia / Compra (Bs.) <span className="text-xs text-slate-400 font-normal">(se actualiza automático al registrar una compra)</span>
              </Label>
              <Input
                id="price"
                type="number"
                step="any"
                inputMode="decimal"
                onFocus={(e) => e.target.select()}
                placeholder="0.00 (opcional)"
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
              <Label htmlFor="status">Estado del Producto</Label>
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
                <SelectTrigger id="status" className="h-12 rounded-xl bg-slate-50/50 border-slate-200">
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

          {/* Precios de venta: solo visibles y necesarios si está disponible para venta */}
          {formData.status === "active" && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="salePrice" className="text-sm font-semibold text-slate-700">Precio de Venta (Bs.)</Label>
                  <Input
                    id="salePrice"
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
                  <Label htmlFor="wholesalePrice" className="text-sm font-semibold text-slate-700">Precio Mayorista (Bs.)</Label>
                  <Input
                    id="wholesalePrice"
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
                  <Label htmlFor="discountPrice" className="text-sm font-semibold text-slate-700">Precio Descuento (Bs.)</Label>
                  <Input
                    id="discountPrice"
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
                  <Label htmlFor="unit">Unidad operativa</Label>
                  <Select value={formData.unit} onValueChange={(value) => setFormData((prev) => ({ ...prev, unit: value, presentationUnit: prev.presentationUnit || value }))}>
                    <SelectTrigger id="unit">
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
                  <Label htmlFor="presentationQuantity">Cantidad por presentacion</Label>
                  <Input
                    id="presentationQuantity"
                    type="number"
                    min="1"
                    value={formData.presentationQuantity}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationQuantity: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="presentationUnit">Unidad de compra</Label>
                  <Input
                    id="presentationUnit"
                    placeholder="Ej: bolsa, botella, paquete"
                    value={formData.presentationUnit}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationUnit: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="productionRole">Rol en produccion</Label>
                  <Select value={formData.productionRole} onValueChange={(value) => setFormData((prev) => ({ ...prev, productionRole: value }))}>
                    <SelectTrigger id="productionRole">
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
                  <Label htmlFor="presentationVolumeMl">Volumen por presentacion (ml)</Label>
                  <Input
                    id="presentationVolumeMl"
                    type="number"
                    placeholder="Ej: 800"
                    value={formData.presentationVolumeMl}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationVolumeMl: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="presentationWeightGr">Peso por presentacion (g)</Label>
                  <Input
                    id="presentationWeightGr"
                    type="number"
                    placeholder="Ej: 1000"
                    value={formData.presentationWeightGr}
                    onChange={(e) => setFormData((prev) => ({ ...prev, presentationWeightGr: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="storageLocation">Ubicacion / almacenamiento</Label>
                  <Input
                    id="storageLocation"
                    placeholder="Ej: Camara fria, estante A"
                    value={formData.storageLocation}
                    onChange={(e) => setFormData((prev) => ({ ...prev, storageLocation: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="supplierName">Proveedor habitual</Label>
                  <Input
                    id="supplierName"
                    placeholder="Ej: Proveedor leche"
                    value={formData.supplierName}
                    onChange={(e) => setFormData((prev) => ({ ...prev, supplierName: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="productionNotes">Notas de uso en produccion</Label>
                <Input
                  id="productionNotes"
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
                <Label htmlFor="storefrontCategory" className="text-xs font-bold text-slate-700">
                  Categoría en Tienda Online
                </Label>
                <Select
                  value={formData.storefrontCategory}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, storefrontCategory: value }))}
                >
                  <SelectTrigger id="storefrontCategory" className="h-11 rounded-xl bg-white border-[#004B24]/20">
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
                <Label htmlFor="storefrontSubcategory" className="text-xs font-bold text-slate-700">
                  Subcategoría / Presentación
                </Label>
                <Input
                  id="storefrontSubcategory"
                  placeholder="Ej: Polvo, Cápsulas, Aceite, Gomitas"
                  value={formData.storefrontSubcategory}
                  className="h-11 rounded-xl bg-white border-[#004B24]/20"
                  onChange={(e) => setFormData((prev) => ({ ...prev, storefrontSubcategory: e.target.value }))}
                />
              </div>
            </div>

            {/* Checkboxes de Destacado / Novedad */}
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
                <Label htmlFor="description" className="text-xs font-bold text-slate-700">
                  Descripción y Acción (Pestaña 1)
                </Label>
                <Textarea
                  id="description"
                  rows={2}
                  placeholder="Ej: Fórmula natural de grado clínico desarrollada para máxima absorción y biodisponibilidad..."
                  value={formData.description}
                  className="bg-white border-[#004B24]/20 rounded-xl text-xs"
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="benefits" className="text-xs font-bold text-slate-700">
                    Beneficios Clínicos (Pestaña 2)
                  </Label>
                  <Textarea
                    id="benefits"
                    rows={2}
                    placeholder="Ej: Refuerza el sistema inmunológico, salud ósea, reduce estrés..."
                    value={formData.benefits}
                    className="bg-white border-[#004B24]/20 rounded-xl text-xs"
                    onChange={(e) => setFormData((prev) => ({ ...prev, benefits: e.target.value }))}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="nutritionalInfo" className="text-xs font-bold text-slate-700">
                    Información Nutricional (Pestaña 3)
                  </Label>
                  <Textarea
                    id="nutritionalInfo"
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
                <Label htmlFor={`fileInput-${activeImageIndex}`} className="text-xs font-bold text-slate-700 block mb-1">
                  Subir desde archivo (JPG, PNG, WebP máx 5MB)
                </Label>
                <Input
                  id={`fileInput-${activeImageIndex}`}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileSelectForSlot(e, activeImageIndex)}
                  disabled={uploadingSlot !== null}
                  className="h-10 text-xs"
                />
              </div>

              <div>
                <Label htmlFor={`imageUrl-${activeImageIndex}`} className="text-xs font-bold text-slate-700 block mb-1">
                  O pegar enlace directo URL
                </Label>
                <Input
                  id={`imageUrl-${activeImageIndex}`}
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
              disabled={createProductMutation.isPending || isUploading}
              className="flex-1"
            >
              {isUploading
                ? "Subiendo imagen..."
                : createProductMutation.isPending
                  ? "Guardando..."
                  : "Guardar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

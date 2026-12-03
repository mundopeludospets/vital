import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useProductionControl } from "@/lib/productionControl";
import { trpc } from "@/lib/trpc";
import { Coins, Plus, Save, Trash2, TrendingUp, Wallet, FlaskConical } from "lucide-react";
import { toast } from "sonner";

type RecipeLineDraft = {
  ingredientProductId: number;
  quantityPerUnit: number;
  stage: "batch" | "packaging";
};

export default function ProductionCosts() {
  const utils = trpc.useUtils();
  const { data: rawProducts } = trpc.inventory.getProductsWithStock.useQuery();
  const { data: recipesData } = trpc.production.getRecipes.useQuery();
  const saveRecipeMutation = trpc.production.saveRecipe.useMutation();
  const deleteRecipeMutation = trpc.production.deleteRecipe.useMutation();
  const control = useProductionControl(rawProducts as any);

  const productsList = useMemo(() => (rawProducts as any[]) || [], [rawProducts]);

  const finishedProducts = useMemo(
    () =>
      productsList.filter(
        (p) =>
          p.status !== "inactive" &&
          (p.category === "finished_product" || p.productionRole === "finished_good")
      ),
    [productsList]
  );

  const ingredientCandidates = useMemo(
    () =>
      productsList.filter(
        (p) =>
          p.status !== "inactive" &&
          (p.category === "raw_material" || p.category === "insumo" || p.category === "supplies")
      ),
    [productsList]
  );

  const [selectedFinishedId, setSelectedFinishedId] = useState<number>(0);
  const [indirectCostBs, setIndirectCostBs] = useState<string>("0");
  const [recipeLines, setRecipeLines] = useState<RecipeLineDraft[]>([]);
  const [newIngredientId, setNewIngredientId] = useState<number>(0);
  const [newQuantity, setNewQuantity] = useState<string>("1");
  const [newStage, setNewStage] = useState<"batch" | "packaging">("packaging");

  const handleSelectProduct = (productId: number) => {
    setSelectedFinishedId(productId);
    const existing = ((recipesData as any[]) || []).find((r) => r.finishedProductId === productId);
    if (existing) {
      setIndirectCostBs(((existing.indirectCostCents || 0) / 100).toFixed(2));
      setRecipeLines(
        (existing.items || []).map((i: any) => ({
          ingredientProductId: i.ingredientProductId,
          quantityPerUnit: Number(i.quantityPerUnit || 1),
          stage: i.stage || "packaging",
        }))
      );
    } else {
      setIndirectCostBs("0");
      setRecipeLines([]);
    }
  };

  const handleAddLine = () => {
    if (!newIngredientId) {
      toast.error("Selecciona un ingrediente o insumo");
      return;
    }
    const qty = Number(newQuantity);
    if (!qty || qty <= 0) {
      toast.error("Ingresa una cantidad válida mayor a 0");
      return;
    }
    if (recipeLines.some((l) => l.ingredientProductId === newIngredientId)) {
      toast.error("Ese insumo ya está en la receta");
      return;
    }
    setRecipeLines([...recipeLines, { ingredientProductId: newIngredientId, quantityPerUnit: qty, stage: newStage }]);
    setNewIngredientId(0);
    setNewQuantity("1");
  };

  const handleRemoveLine = (ingredientProductId: number) => {
    setRecipeLines(recipeLines.filter((l) => l.ingredientProductId !== ingredientProductId));
  };

  const handleSaveRecipe = async () => {
    if (!selectedFinishedId) {
      toast.error("Selecciona un producto terminado primero");
      return;
    }
    if (recipeLines.length === 0) {
      toast.error("Agrega al menos un insumo o materia prima a la receta");
      return;
    }
    try {
      await saveRecipeMutation.mutateAsync({
        finishedProductId: selectedFinishedId,
        indirectCostCents: Math.max(0, Math.round((Number(indirectCostBs) || 0) * 100)),
        items: recipeLines,
      });
      await Promise.all([
        utils.production.getRecipes.invalidate(),
        utils.inventory.getProductsWithStock.invalidate(),
        utils.inventory.listProducts.invalidate(),
      ]);
      toast.success("Receta BOM guardada y costo unitario actualizado");
    } catch (err: any) {
      toast.error(err?.message || "No se pudo guardar la receta");
    }
  };

  const handleDeleteRecipe = async (productId: number) => {
    try {
      await deleteRecipeMutation.mutateAsync({ finishedProductId: productId });
      await utils.production.getRecipes.invalidate();
      if (selectedFinishedId === productId) {
        setRecipeLines([]);
        setIndirectCostBs("0");
      }
      toast.success("Receta eliminada");
    } catch (err: any) {
      toast.error(err?.message || "No se pudo eliminar la receta");
    }
  };

  // KPIs reales desde compras + stock central + recetas
  const rawMaterialInventoryValue = useMemo(() => {
    return ingredientCandidates.reduce(
      (sum, p) => sum + Number(p.availableStock ?? p.stock ?? 0) * (Number(p.price || 0) / 100),
      0
    );
  }, [ingredientCandidates]);

  const completedBatches = control.batches.filter((batch) => batch.status === "finalizado");

  const getBatchCostBs = (batch: any) => {
    if (batch.unitCostCents && batch.finalUnits > 0) {
      return (batch.unitCostCents / 100) * batch.finalUnits;
    }
    return (batch.inventoryDeductions || []).reduce((sum: number, ded: any) => {
      if (ded.quantity <= 0) return sum;
      const matched = productsList.find(
        (p) => String(p.name || "").trim().toLowerCase() === String(ded.name || "").trim().toLowerCase()
      );
      return sum + Number(ded.quantity || 0) * (Number(matched?.price || 0) / 100);
    }, 0);
  };

  const averageBatchCost =
    completedBatches.length > 0
      ? completedBatches.reduce((sum, b) => sum + getBatchCostBs(b), 0) / completedBatches.length
      : 0;

  const avgMarginPct = useMemo(() => {
    const recipes = (recipesData as any[]) || [];
    if (recipes.length === 0) return 0;
    return Math.round(recipes.reduce((s, r) => s + Number(r.marginPct || 0), 0) / recipes.length);
  }, [recipesData]);

  // Previsualización en vivo del escandallo actual
  const selectedFinishedProduct = finishedProducts.find((p) => p.id === selectedFinishedId);
  const draftIngredientsCostBs = recipeLines.reduce((sum, line) => {
    const ing = productsList.find((p) => p.id === line.ingredientProductId);
    return sum + (Number(ing?.price || 0) / 100) * line.quantityPerUnit;
  }, 0);
  const draftTotalCostBs = draftIngredientsCostBs + (Number(indirectCostBs) || 0);
  const draftSalePriceBs = Number(selectedFinishedProduct?.salePrice || 0) / 100;
  const draftMarginPct =
    draftSalePriceBs > 0 ? Math.round(((draftSalePriceBs - draftTotalCostBs) / draftSalePriceBs) * 100) : 0;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Costos y Recetas (Escandallo BOM)</h1>
        <p className="text-sm text-muted-foreground">
          Define cuánto insumo consume cada producto terminado usando el costo real de tus compras.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stock Materias e Insumos</CardTitle>
            <Wallet className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Bs. {rawMaterialInventoryValue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">Valorizado según última compra</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Costo Promedio / Lote</CardTitle>
            <Coins className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Bs. {averageBatchCost.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">{completedBatches.length} lote(s) finalizado(s)</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Margen Bruto Promedio</CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgMarginPct}%</div>
            <p className="text-xs text-muted-foreground">
              Basado en {((recipesData as any[]) || []).length} receta(s) configuradas
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Constructor de Recetas BOM */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-emerald-600" />
            Configurar Receta / Escandallo por 1 Unidad
          </CardTitle>
          <CardDescription>
            Vincula leche, envases, tapas, etiquetas y costos indirectos para calcular el costo real de fabricación.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Producto Terminado</Label>
              <select
                value={String(selectedFinishedId)}
                onChange={(e) => handleSelectProduct(Number(e.target.value) || 0)}
                className="w-full h-10 rounded-md border bg-background px-3 text-sm"
              >
                <option value="0">— Selecciona un producto terminado —</option>
                {finishedProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (Venta: Bs. {(Number(p.salePrice || 0) / 100).toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Costo Indirecto / Mano de Obra por unidad (Bs.)</Label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={indirectCostBs}
                onChange={(e) => setIndirectCostBs(e.target.value)}
                disabled={!selectedFinishedId}
              />
            </div>
          </div>

          {selectedFinishedId > 0 && (
            <>
              <div className="grid gap-3 md:grid-cols-12 items-end rounded-xl border bg-slate-50 p-3">
                <div className="md:col-span-5 space-y-1">
                  <Label className="text-xs">Materia Prima / Insumo</Label>
                  <select
                    value={String(newIngredientId)}
                    onChange={(e) => {
                      const id = Number(e.target.value) || 0;
                      setNewIngredientId(id);
                      const chosen = ingredientCandidates.find((c) => c.id === id);
                      if (chosen) {
                        const isPack = ["bottle", "cap", "label", "packaging"].includes(chosen.productionRole) || chosen.category === "insumo";
                        setNewStage(isPack ? "packaging" : "batch");
                      }
                    }}
                    className="w-full h-9 rounded-md border bg-white px-2.5 text-sm"
                  >
                    <option value="0">— Selecciona insumo —</option>
                    {ingredientCandidates.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} (Costo: Bs. {(Number(ing.price || 0) / 100).toFixed(2)} / {ing.purchaseUnit || ing.unit || "u"})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3 space-y-1">
                  <Label className="text-xs">Cantidad x 1 unidad</Label>
                  <Input
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={newQuantity}
                    onChange={(e) => setNewQuantity(e.target.value)}
                    className="h-9 bg-white"
                  />
                </div>
                <div className="md:col-span-2 space-y-1">
                  <Label className="text-xs">Etapa descuento</Label>
                  <select
                    value={newStage}
                    onChange={(e) => setNewStage(e.target.value as "batch" | "packaging")}
                    className="w-full h-9 rounded-md border bg-white px-2 text-xs"
                  >
                    <option value="batch">En lote (base)</option>
                    <option value="packaging">Envasado / Empaque</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <Button type="button" onClick={handleAddLine} className="w-full h-9 gap-1.5" variant="outline">
                    <Plus className="h-4 w-4" />
                    Agregar
                  </Button>
                </div>
              </div>

              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Insumo</TableHead>
                      <TableHead>Etapa</TableHead>
                      <TableHead className="text-right">Cant. / Unid.</TableHead>
                      <TableHead className="text-right">Costo Compra</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      <TableHead className="text-right"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recipeLines.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-6 text-muted-foreground text-sm">
                          Agrega los ingredientes y empaques arriba para calcular el costo real.
                        </TableCell>
                      </TableRow>
                    ) : (
                      recipeLines.map((line) => {
                        const ing = productsList.find((p) => p.id === line.ingredientProductId);
                        const unitBs = Number(ing?.price || 0) / 100;
                        const subBs = unitBs * line.quantityPerUnit;
                        return (
                          <TableRow key={line.ingredientProductId}>
                            <TableCell className="font-medium">{ing?.name || `#${line.ingredientProductId}`}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[11px]">
                                {line.stage === "packaging" ? "Empaque" : "Base lote"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">{line.quantityPerUnit}</TableCell>
                            <TableCell className="text-right">Bs. {unitBs.toFixed(2)}</TableCell>
                            <TableCell className="text-right font-bold">Bs. {subBs.toFixed(2)}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveLine(line.ingredientProductId)}
                                className="text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="flex flex-wrap gap-6 text-sm">
                  <div>
                    <span className="text-muted-foreground block text-xs">Costo Unitario Real</span>
                    <span className="text-lg font-black text-slate-900">Bs. {draftTotalCostBs.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-xs">Precio de Venta</span>
                    <span className="text-lg font-black text-emerald-700">Bs. {draftSalePriceBs.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-xs">Margen Bruto</span>
                    <span className={`text-lg font-black ${draftMarginPct >= 30 ? "text-emerald-700" : "text-amber-700"}`}>
                      {draftMarginPct}%
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={handleSaveRecipe}
                  disabled={saveRecipeMutation.isPending || recipeLines.length === 0}
                  className="gap-2 bg-emerald-600 hover:bg-emerald-700"
                >
                  <Save className="h-4 w-4" />
                  {saveRecipeMutation.isPending ? "Guardando..." : "Guardar Receta y Actualizar Costo"}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="h-5 w-5" />
              Recetas Configuradas y Márgenes
            </CardTitle>
            <CardDescription>Costo real vs precio de venta por producto terminado.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Producto</TableHead>
                    <TableHead className="text-right">Costo Real</TableHead>
                    <TableHead className="text-right">Venta</TableHead>
                    <TableHead className="text-right">Margen</TableHead>
                    <TableHead className="text-right"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {((recipesData as any[]) || []).length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-sm">
                        Aún no hay recetas BOM configuradas.
                      </TableCell>
                    </TableRow>
                  ) : (
                    ((recipesData as any[]) || []).map((rec) => (
                      <TableRow key={rec.finishedProductId}>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => handleSelectProduct(rec.finishedProductId)}
                            className="font-semibold text-left hover:text-emerald-700 hover:underline"
                          >
                            {rec.finishedProductName}
                          </button>
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          Bs. {(rec.totalUnitCostCents / 100).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          Bs. {(rec.salePriceCents / 100).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant="outline"
                            className={
                              rec.marginPct >= 30
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-700 border-amber-200"
                            }
                          >
                            {rec.marginPct}%
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteRecipe(rec.finishedProductId)}
                            className="text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Costeo de Lotes Finalizados</CardTitle>
            <CardDescription>Costo total y unitario calculado con los insumos reales consumidos.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {completedBatches.length > 0 ? (
              completedBatches.map((batch) => {
                const totalBs = getBatchCostBs(batch);
                const unitBs = batch.finalUnits > 0 ? totalBs / batch.finalUnits : 0;
                return (
                  <div key={batch.id} className="rounded-md border p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-bold">
                          {batch.batchNumber} {batch.targetProductName ? `· ${batch.targetProductName}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {batch.operator} · {batch.endDate || batch.startDate}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">
                          {batch.finalUnits} uds. · Bs. {totalBs.toFixed(2)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Costo/u: Bs. {unitBs.toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex h-48 items-center justify-center text-muted-foreground text-sm">
                No hay lotes cerrados para costear.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import { useState, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Database,
  Download,
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  RefreshCw,
  ShieldCheck,
  Layers,
  Package,
  Users,
  ShoppingCart,
  ShoppingBag,
  DollarSign,
  Store,
  Info,
  Check,
  FileJson,
  X,
  Trash2,
  Factory,
  Globe,
} from "lucide-react";

export default function BackupRestore() {
  // Estado para exportación
  const [exportMode, setExportMode] = useState<"full" | "date_range">("full");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Estado para importación / restauración
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState<string>("");
  const [restoreMode, setRestoreMode] = useState<"merge" | "clean">("merge");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Estado para reinicio / borrado de prueba
  const [resetConfirmText, setResetConfirmText] = useState("");
  const [keepProductsInReset, setKeepProductsInReset] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);

  // Queries y Mutaciones
  const exportMutation = trpc.backup.exportData.useMutation({
    onSuccess: (res) => {
      // Disparar la descarga automática del archivo JSON
      const jsonStr = JSON.stringify(res.payload, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      toast.success("¡Copia de seguridad descargada exitosamente!", {
        description: `Archivo: ${res.filename} (${res.payload.metadata.totalRecords} registros)`,
      });
    },
    onError: (err) => {
      toast.error(`Error al generar la copia: ${err.message}`);
    },
  });

  const validateMutation = trpc.backup.validateBackup.useMutation({
    onError: (err) => {
      toast.error(`Error al validar el archivo: ${err.message}`);
    },
  });

  const restoreMutation = trpc.backup.restoreData.useMutation({
    onSuccess: (res) => {
      setShowConfirmModal(false);
      setUploadedFile(null);
      setFileContent("");
      setConfirmText("");
      if (fileInputRef.current) fileInputRef.current.value = "";

      toast.success("¡Restauración completada con éxito!", {
        description: res.message,
      });
    },
    onError: (err) => {
      toast.error(`Error en la restauración: ${err.message}`);
    },
  });

  const clearDataMutation = trpc.backup.clearAllData.useMutation({
    onSuccess: (res) => {
      setShowResetModal(false);
      setResetConfirmText("");
      toast.success("¡Sistema reiniciado correctamente!", {
        description: res.message,
      });
    },
    onError: (err) => {
      toast.error(`Error al reiniciar: ${err.message}`);
    },
  });

  // Manejador de carga de archivo
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".json")) {
      toast.error("Por favor selecciona un archivo con formato .json");
      return;
    }

    setUploadedFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setFileContent(content);
      // Validar inmediatamente en el servidor
      validateMutation.mutate({ jsonContent: content });
    };
    reader.readAsText(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".json")) {
      toast.error("Por favor selecciona un archivo con formato .json");
      return;
    }

    setUploadedFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setFileContent(content);
      validateMutation.mutate({ jsonContent: content });
    };
    reader.readAsText(file);
  };

  const clearUploadedFile = () => {
    setUploadedFile(null);
    setFileContent("");
    validateMutation.reset();
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownload = () => {
    if (exportMode === "date_range" && !startDate && !endDate) {
      toast.error("Selecciona al menos una fecha de inicio o fin para el rango");
      return;
    }
    exportMutation.mutate({
      mode: exportMode,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
  };

  const handleConfirmRestore = () => {
    if (!fileContent) return;
    restoreMutation.mutate({
      jsonContent: fileContent,
      mode: restoreMode,
    });
  };

  const validationResult = validateMutation.data;

  return (
    <div className="min-h-screen bg-[#FAFAFC] text-slate-900 p-4 sm:p-6 lg:p-8 pb-28 lg:pb-16 font-sans">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Cabecera Principal */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200/80">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <Database className="h-5 w-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Copias de Seguridad y Restauración
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Descarga respaldos completos antes de actualizar el software y restaura tus datos de forma inteligente.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Modo Seguro Activo</span>
            </span>
          </div>
        </div>

        {/* Guía Rápida para Actualizaciones */}
        <Card className="rounded-2xl border border-blue-200/70 bg-gradient-to-r from-blue-50/60 to-indigo-50/40 p-4 shadow-2xs">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-blue-100 text-blue-700 flex-shrink-0">
              <Info className="h-4 w-4" />
            </div>
            <div className="space-y-1 text-xs">
              <p className="font-bold text-blue-900">
                ¿Vas a actualizar el sistema o desplegar una nueva versión?
              </p>
              <p className="text-blue-800 leading-relaxed">
                1. Selecciona <strong>"Copia Completa"</strong> y haz clic en <strong>Descargar Respaldo</strong> para guardar tu archivo <code className="bg-white/80 px-1 py-0.5 rounded text-[11px] font-mono">.json</code>.
                <br />
                2. Realiza la actualización del código o base de datos en tu servidor.
                <br />
                3. Vuelve a esta pestaña en la nueva versión y usa <strong>Restaurar Datos</strong> con <em>Fusión Inteligente</em> para recuperar todas tus operaciones sin duplicados.
              </p>
            </div>
          </div>
        </Card>

        {/* Pestañas: Descargar vs Restaurar */}
        <Tabs defaultValue="export" className="space-y-6">
          <TabsList className="bg-slate-200/70 p-0.5 rounded-xl h-10 w-full sm:w-auto grid grid-cols-2 sm:flex">
            <TabsTrigger
              value="export"
              className="rounded-lg h-9 px-5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-2xs gap-2"
            >
              <Download className="h-4 w-4 text-emerald-600" />
              <span>Descargar Copia (Backup)</span>
            </TabsTrigger>
            <TabsTrigger
              value="import"
              className="rounded-lg h-9 px-5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-2xs gap-2"
            >
              <Upload className="h-4 w-4 text-blue-600" />
              <span>Restaurar Datos (Restore)</span>
            </TabsTrigger>
            <TabsTrigger
              value="reset"
              className="rounded-lg h-9 px-5 text-xs font-semibold data-[state=active]:bg-white data-[state=active]:text-rose-700 data-[state=active]:shadow-2xs gap-2"
            >
              <Trash2 className="h-4 w-4 text-rose-600" />
              <span>Reiniciar Datos (Pruebas)</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: DESCARGAR COPIA DE SEGURIDAD */}
          <TabsContent value="export" className="space-y-4 focus-visible:outline-none">
            <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-slate-100">
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Download className="h-4 w-4 text-emerald-600" />
                  <span>Configurar y Descargar Respaldo</span>
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Elige el alcance de los datos a incluir en el archivo descargable.
                </CardDescription>
              </CardHeader>

              <CardContent className="p-5 space-y-5">
                {/* Opciones de Modalidad */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div
                    onClick={() => setExportMode("full")}
                    className={`cursor-pointer rounded-xl border p-4 transition-all space-y-1.5 ${
                      exportMode === "full"
                        ? "border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500 shadow-2xs"
                        : "border-slate-200/80 bg-[#FAFAFC] hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-emerald-600" />
                        Copia Completa del Sistema
                      </span>
                      {exportMode === "full" && (
                        <span className="h-4 w-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Respalda el 100% de la información: todos los clientes, productos, pedidos históricos, ventas, inventario, traspasos y finanzas.
                    </p>
                    <Badge variant="outline" className="text-[10px] bg-white border-emerald-200 text-emerald-700">
                      Recomendado para Actualizaciones
                    </Badge>
                  </div>

                  <div
                    onClick={() => setExportMode("date_range")}
                    className={`cursor-pointer rounded-xl border p-4 transition-all space-y-1.5 ${
                      exportMode === "date_range"
                        ? "border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500 shadow-2xs"
                        : "border-slate-200/80 bg-[#FAFAFC] hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-emerald-600" />
                        Por Rango de Fechas
                      </span>
                      {exportMode === "date_range" && (
                        <span className="h-4 w-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Filtra transacciones (pedidos, ventas, compras, finanzas) en un período específico. Incluye automáticamente clientes y catálogo para integridad.
                    </p>
                    <Badge variant="outline" className="text-[10px] bg-white border-slate-200 text-slate-600">
                      Para Auditorías o Respaldos Mensuales
                    </Badge>
                  </div>
                </div>

                {/* Selectores de Fecha si aplica */}
                {exportMode === "date_range" && (
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3 animate-in fade-in">
                    <p className="text-xs font-semibold text-slate-800">
                      Selecciona el período de transacciones:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Fecha Desde
                        </label>
                        <Input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="h-9 text-xs rounded-xl bg-white border-slate-200"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          Fecha Hasta
                        </label>
                        <Input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="h-9 text-xs rounded-xl bg-white border-slate-200"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Botón de Descarga */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
                  <div className="text-xs text-slate-400">
                    Formato: <strong className="text-slate-700">JSON estructurado universal (.json)</strong>
                  </div>

                  <Button
                    type="button"
                    onClick={handleDownload}
                    disabled={exportMutation.isPending}
                    className="w-full sm:w-auto h-10 px-5 rounded-xl font-semibold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs gap-2"
                  >
                    {exportMutation.isPending ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" />
                        <span>Generando Respaldo...</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" />
                        <span>Descargar Archivo de Respaldo (.json)</span>
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2: RESTAURAR / SUBIR COPIA DE SEGURIDAD */}
          <TabsContent value="import" className="space-y-4 focus-visible:outline-none">
            <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-slate-100">
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Upload className="h-4 w-4 text-blue-600" />
                  <span>Restaurar Base de Datos desde Respaldo</span>
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Sube el archivo de respaldo para recuperar tus datos de manera segura y controlada.
                </CardDescription>
              </CardHeader>

              <CardContent className="p-5 space-y-5">
                {/* Zona de Subida Drag & Drop */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept=".json"
                  className="hidden"
                />

                {!uploadedFile ? (
                  <div
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer border-2 border-dashed border-slate-200 hover:border-emerald-400 rounded-2xl p-8 text-center bg-slate-50/50 hover:bg-emerald-50/20 transition-all space-y-3"
                  >
                    <div className="w-12 h-12 bg-white rounded-2xl shadow-2xs border border-slate-200/80 flex items-center justify-center mx-auto text-slate-500">
                      <FileJson className="h-6 w-6 text-emerald-600" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Haz clic o arrastra tu archivo de respaldo aquí
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Formatos aceptados: <code className="font-mono">.json</code> generado por Vitalia
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 px-3 rounded-lg text-xs font-medium border-slate-200"
                    >
                      Seleccionar Archivo del Ordenador
                    </Button>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-[#FAFAFC] p-4 space-y-4">
                    {/* Archivo Seleccionado */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">{uploadedFile.name}</p>
                          <p className="text-[10px] text-slate-400">
                            {(uploadedFile.size / 1024).toFixed(1)} KB
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={clearUploadedFile}
                        className="h-8 w-8 text-slate-400 hover:text-slate-700"
                        title="Cambiar archivo"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Validación del Archivo */}
                    {validateMutation.isPending && (
                      <div className="p-3 rounded-lg bg-blue-50 text-blue-700 text-xs flex items-center gap-2 animate-pulse">
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        <span>Analizando y verificando la integridad del archivo...</span>
                      </div>
                    )}

                    {validationResult?.valid && (
                      <div className="space-y-4 pt-1">
                        {/* Metadatos */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                          <div className="p-2.5 rounded-lg bg-white border border-slate-200/80">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                              Sistema
                            </span>
                            <span className="font-semibold text-slate-800">
                              {validationResult.metadata.system || "Vitalia"}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-slate-200/80">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                              Versión
                            </span>
                            <span className="font-semibold text-slate-800 font-mono">
                              v{validationResult.metadata.schemaVersion || "1.5.0"}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-slate-200/80">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                              Fecha Creación
                            </span>
                            <span className="font-semibold text-slate-800">
                              {validationResult.metadata.exportedAt
                                ? new Date(validationResult.metadata.exportedAt).toLocaleDateString()
                                : "—"}
                            </span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-white border border-slate-200/80">
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                              Total Registros
                            </span>
                            <span className="font-bold text-emerald-700 font-mono text-sm">
                              {validationResult.totalRecords}
                            </span>
                          </div>
                        </div>

                        {/* Desglose de contenido */}
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                            Resumen de contenido a restaurar:
                          </p>
                          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <Users className="h-3.5 w-3.5 text-blue-500 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {validationResult.summary?.customers || 0}
                              </span>
                              <span className="text-[10px] text-slate-400">Clientes</span>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <Package className="h-3.5 w-3.5 text-emerald-500 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {validationResult.summary?.products || 0}
                              </span>
                              <span className="text-[10px] text-slate-400">Productos</span>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <ShoppingCart className="h-3.5 w-3.5 text-purple-500 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {validationResult.summary?.orders || 0}
                              </span>
                              <span className="text-[10px] text-slate-400">Pedidos</span>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <ShoppingBag className="h-3.5 w-3.5 text-indigo-500 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {validationResult.summary?.sales || 0}
                              </span>
                              <span className="text-[10px] text-slate-400">Ventas</span>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <Factory className="h-3.5 w-3.5 text-amber-600 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {validationResult.summary?.productionBatches || 0}
                              </span>
                              <span className="text-[10px] text-slate-400">Producción</span>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <Globe className="h-3.5 w-3.5 text-teal-600 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {validationResult.summary?.storeSettings ? "1" : "0"}
                              </span>
                              <span className="text-[10px] text-slate-400">Tienda Online</span>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <DollarSign className="h-3.5 w-3.5 text-amber-500 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {(validationResult.summary?.financialTransactions || 0) +
                                  (validationResult.summary?.cashClosures || 0)}
                              </span>
                              <span className="text-[10px] text-slate-400">Finanzas</span>
                            </div>
                            <div className="p-2 rounded-lg bg-white border border-slate-200/70 text-center">
                              <Store className="h-3.5 w-3.5 text-rose-500 mx-auto mb-1" />
                              <span className="text-xs font-bold text-slate-900 font-mono block">
                                {validationResult.summary?.branches || 0}
                              </span>
                              <span className="text-[10px] text-slate-400">Sucursales</span>
                            </div>
                          </div>
                        </div>

                        {/* Selección del Modo de Restauración */}
                        <div className="space-y-2 pt-2 border-t border-slate-200">
                          <p className="text-xs font-semibold text-slate-800">
                            Estrategia de Restauración:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div
                              onClick={() => setRestoreMode("merge")}
                              className={`cursor-pointer rounded-xl border p-3 space-y-1 transition-all ${
                                restoreMode === "merge"
                                  ? "border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500"
                                  : "border-slate-200 bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-900">
                                  Fusión Inteligente (Upsert / Merge)
                                </span>
                                {restoreMode === "merge" && (
                                  <span className="h-4 w-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                                    <Check className="h-2.5 w-2.5" />
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                Conserva los registros actuales. Inserta los datos nuevos y actualiza registros coincidentes. No borra nada.
                              </p>
                              <span className="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-100/60 px-1.5 py-0.2 rounded">
                                Más seguro y recomendado
                              </span>
                            </div>

                            <div
                              onClick={() => setRestoreMode("clean")}
                              className={`cursor-pointer rounded-xl border p-3 space-y-1 transition-all ${
                                restoreMode === "clean"
                                  ? "border-rose-500 bg-rose-50/30 ring-1 ring-rose-500"
                                  : "border-slate-200 bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-slate-900">
                                  Reemplazo Total (Clean Restore)
                                </span>
                                {restoreMode === "clean" && (
                                  <span className="h-4 w-4 rounded-full bg-rose-600 text-white flex items-center justify-center">
                                    <Check className="h-2.5 w-2.5" />
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                Reemplaza las tablas completas con los datos del respaldo. Ideal si acabas de instalar el software en un servidor en blanco.
                              </p>
                              <span className="inline-block text-[10px] font-semibold text-rose-700 bg-rose-100/60 px-1.5 py-0.2 rounded">
                                Sobrescribe datos existentes
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Botón Restaurar */}
                        <div className="pt-2 flex justify-end">
                          <Button
                            type="button"
                            onClick={() => setShowConfirmModal(true)}
                            className="h-9 px-4 rounded-xl font-semibold text-xs bg-slate-900 hover:bg-slate-800 text-white shadow-xs gap-1.5"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>Continuar con la Restauración</span>
                          </Button>
                        </div>
                      </div>
                    )}

                    {validationResult && !validationResult.valid && (
                      <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-rose-600 flex-shrink-0" />
                        <span>{validationResult.error || "Archivo no compatible."}</span>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 3: REINICIAR / LIMPIAR DATOS PARA PRUEBAS */}
          <TabsContent value="reset" className="space-y-4 focus-visible:outline-none">
            <Card className="rounded-2xl border border-rose-200/80 bg-white shadow-2xs overflow-hidden">
              <CardHeader className="p-5 pb-3 border-b border-rose-100 bg-rose-50/30">
                <CardTitle className="text-sm font-semibold text-rose-900 flex items-center gap-2">
                  <Trash2 className="h-4 w-4 text-rose-600" />
                  <span>Limpieza y Reinicio de Datos para Pruebas</span>
                </CardTitle>
                <CardDescription className="text-xs text-rose-700">
                  Esta herramienta te permite vaciar los registros transaccionales o limpiar el sistema para comenzar pruebas desde cero.
                </CardDescription>
              </CardHeader>

              <CardContent className="p-5 space-y-5">
                <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 space-y-2">
                  <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
                    <AlertTriangle className="h-4 w-4 text-rose-600 flex-shrink-0" />
                    <span>¡Atención: Acción Destructiva!</span>
                  </div>
                  <p className="text-xs text-rose-800 leading-relaxed">
                    Al ejecutar este reinicio se eliminarán todos los <strong>pedidos, ventas, compras, lotes de producción, mermas, finanzas y movimientos</strong>.
                    Los usuarios administradores, la sucursal matriz y la configuración de la tienda online se mantendrán protegidos para que puedas iniciar sesión y seguir usando el sistema.
                  </p>
                  <p className="text-[11px] text-rose-600 font-medium">
                    Tip: Ya existe una copia de seguridad automática guardada en el servidor. También puedes descargar una copia adicional desde la pestaña "Descargar Copia" antes de continuar.
                  </p>
                </div>

                {/* Opciones de Modalidad de Reinicio */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-slate-800">
                    Alcance del Borrado:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div
                      onClick={() => setKeepProductsInReset(false)}
                      className={`cursor-pointer rounded-xl border p-4 transition-all space-y-1.5 ${
                        !keepProductsInReset
                          ? "border-rose-500 bg-rose-50/30 ring-1 ring-rose-500 shadow-2xs"
                          : "border-slate-200/80 bg-[#FAFAFC] hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                          <Trash2 className="h-4 w-4 text-rose-600" />
                          Limpieza Total (Cero Registros)
                        </span>
                        {!keepProductsInReset && (
                          <span className="h-4 w-4 rounded-full bg-rose-600 text-white flex items-center justify-center">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Elimina absolutamente todo: productos, clientes, proveedores y todas las operaciones. El sistema queda 100% en blanco.
                      </p>
                    </div>

                    <div
                      onClick={() => setKeepProductsInReset(true)}
                      className={`cursor-pointer rounded-xl border p-4 transition-all space-y-1.5 ${
                        keepProductsInReset
                          ? "border-emerald-500 bg-emerald-50/30 ring-1 ring-emerald-500 shadow-2xs"
                          : "border-slate-200/80 bg-[#FAFAFC] hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                          <Package className="h-4 w-4 text-emerald-600" />
                          Conservar Catálogo (Stock en 0)
                        </span>
                        {keepProductsInReset && (
                          <span className="h-4 w-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Mantiene la lista de productos y recetas de producción, pero reinicia todos los stocks a 0 y borra todos los pedidos, ventas y lotes.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <Button
                    type="button"
                    onClick={() => setShowResetModal(true)}
                    className="h-9 px-4 rounded-xl font-semibold text-xs bg-rose-600 hover:bg-rose-700 text-white shadow-xs gap-1.5"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Iniciar Proceso de Borrado</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Modal de Confirmación de Seguridad */}
      <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <DialogContent className="max-w-md rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xl">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-2">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle className="text-base font-bold text-center text-slate-900">
              ¿Confirmar Restauración de Datos?
            </DialogTitle>
            <DialogDescription className="text-xs text-center text-slate-500">
              {restoreMode === "merge"
                ? "Se combinarán los registros del respaldo con la base de datos actual de forma inteligente."
                : "ATENCIÓN: Se sobrescribirá el estado actual con la información del archivo de respaldo."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Archivo:</span>
                <span className="font-medium text-slate-800 truncate max-w-[200px]">
                  {uploadedFile?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Modo:</span>
                <span className="font-bold text-slate-800">
                  {restoreMode === "merge" ? "Fusión Inteligente (Upsert)" : "Reemplazo Total"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Registros a procesar:</span>
                <span className="font-mono font-bold text-emerald-700">
                  {validationResult?.totalRecords || 0}
                </span>
              </div>
            </div>

            <p className="text-slate-600">
              Escribe <strong className="font-mono text-slate-900">RESTAURAR</strong> para confirmar:
            </p>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="RESTAURAR"
              className="h-9 text-xs rounded-xl font-mono text-center uppercase"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowConfirmModal(false)}
              className="h-8.5 rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={confirmText.trim() !== "RESTAURAR" || restoreMutation.isPending}
              onClick={handleConfirmRestore}
              className={`h-8.5 rounded-xl text-xs font-semibold gap-1.5 ${
                restoreMode === "clean"
                  ? "bg-rose-600 hover:bg-rose-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              {restoreMutation.isPending ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Restaurando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Ejecutar Restauración</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Confirmación de Borrado para Pruebas */}
      <Dialog open={showResetModal} onOpenChange={setShowResetModal}>
        <DialogContent className="max-w-md rounded-2xl bg-white border border-rose-200 p-5 shadow-xl">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-2">
              <Trash2 className="h-5 w-5" />
            </div>
            <DialogTitle className="text-base font-bold text-center text-slate-900">
              ¿Confirmar Borrado para Pruebas?
            </DialogTitle>
            <DialogDescription className="text-xs text-center text-slate-500">
              {keepProductsInReset
                ? "Se eliminarán todas las operaciones y se pondrá el stock en 0. Se conservarán los productos base."
                : "Se borrará toda la información del sistema (operaciones, productos, clientes, etc.)."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <p className="text-slate-600">
              Para confirmar que estás seguro, escribe exactamente <strong className="font-mono text-rose-600">BORRAR TODO</strong> en el recuadro:
            </p>
            <Input
              value={resetConfirmText}
              onChange={(e) => setResetConfirmText(e.target.value)}
              placeholder="BORRAR TODO"
              className="h-9 text-xs rounded-xl font-mono text-center uppercase"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setShowResetModal(false);
                setResetConfirmText("");
              }}
              className="h-8.5 rounded-xl text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={resetConfirmText.trim() !== "BORRAR TODO" || clearDataMutation.isPending}
              onClick={() =>
                clearDataMutation.mutate({
                  keepProducts: keepProductsInReset,
                  confirmText: resetConfirmText.trim(),
                })
              }
              className="h-8.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white gap-1.5"
            >
              {clearDataMutation.isPending ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  <span>Borrando datos...</span>
                </>
              ) : (
                <>
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Confirmar y Borrar</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

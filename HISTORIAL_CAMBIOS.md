# 🌿 VITALIA - BITÁCORA Y REGISTRO HISTÓRICO DE CAMBIOS (CHANGELOG)
> **Sistema**: Vitalia Pedidos, Producción e Inventario (Kéfir y Derivados)  
> **Versión Actual**: `v1.7.0`  
> **Última Actualización**: 21 de Noviembre de 2026  
> **Propósito**: Mantener el historial exhaustivo de cambios arquitectónicos, nuevos procedimientos tRPC, vistas de frontend y flujos de negocio para garantizar la continuidad y consistencia en futuros desarrollos.

---

## 📌 1. RESUMEN DE LA ARQUITECTURA ACTUAL

- **Frontend**: React 18, Vite, Wouter (Enrutador SPA), TailwindCSS v4, shadcn/ui (Radix UI), Lucide Icons, Sonner (Toasts).
- **Backend**: Node.js, Express, tRPC v11, Zod (Validación de esquemas).
- **Persistencia**: Drizzle ORM (MySQL) con soporte integrado para **Modo Demo en memoria y disco** (`server/demo_data.json`) cuando no se detecta `DATABASE_URL`.
- **Moneda y Formato**: Bolivianos (`Bs.`), importes monetarios almacenados en **centavos** en base de datos (`totalPrice = 5500` -> `Bs. 55.00`) para evitar pérdidas de precisión de punto flotante.

---

## 📅 2. HISTORIAL DETALLADO DE VERSIONES Y CAMBIOS

### 🛡️ [v1.7.0] - Control Operativo Avanzado: Stock Comprometido vs. Disponible y Registro Clasificado de Mermas (Fase 2)
*Fecha: Noviembre 2026*

#### 1. Lógica y Métricas de Stock Operativo
- **Trío de Métricas en Almacén**:
  - **Stock Disponible (`availableStock`)**: Existencias libres para nuevas ventas inmediatas.
  - **Stock Comprometido (`committedStock`)**: Unidades reservadas en pedidos activos que aún no han sido entregados (`pending`, `assigned`, `in_transit`).
  - **Stock Físico en Bodega (`physicalStock`)**: Existencia total real en bodega (`Disponible + Comprometido`), permitiendo que el personal de almacén audite estanterías sin falsas alertas de faltantes.
- **Integración Global**:
  - En backend: `getProductsWithStock`, `getCatalogProductsForSale` y `listInventory` enriquecidos con `availableStock`, `committedStock` y `physicalStock`.
  - En Catálogo (`/products`): Ficha interactiva de cada producto con pastilla de 3 columnas (Disponible, Comprometido, En Bodega).
  - En Toma de Pedidos (`/create-order`): El selector y la galería de tarjetas muestran `Disp: X uds (Y comp.)`, con alerta de stock agotado o comprometido.
  - En Almacén (`/inventory`): Tarjetas (`InventoryCard`) y tabla (`InventoryRow`) con desglose visual tripartito y semáforos de stock bajo.
- **Aclaración Operativa**:
  - El control de reparto **no utiliza botellas retornables**; todas las entregas operan con envases no retornables / descartables incluidos en el producto.

#### 2. Registro Clasificado de Mermas y Roturas
- **Causas Profesionales Tipificadas**:
  - `rotura_almacen`: Rotura en Almacén / Manipulación.
  - `rotura_transporte`: Rotura en Ruta / Reparto.
  - `vencimiento_fermentacion`: Vencimiento o Sobrefermentación.
  - `defecto_empaque`: Defecto de Empaque / Tapa / Sello.
  - `degustacion_muestras`: Degustación / Muestra Comercial.
  - `calidad_descarte`: Control de Calidad / Descarte.
  - `otro`: Otro motivo justificado.
- **Procedimientos Backend (`server/routers/inventory.ts` & `server/db.ts`)**:
  - `inventory.getWasteCategories`: Catálogo de causas de merma.
  - `inventory.registerWaste`: Mutación que descuenta stock en bodega, calcula la pérdida económica en centavos (`unidades * precio unitario`), registra el movimiento clasificado en `inventoryMovements` con metadata estructurada y persiste tanto en MySQL como en modo demo.
  - `inventory.getWasteSummary`: Procedimiento analítico que calcula pérdida económica total en Bs., total de unidades dadas de baja, causa principal, desglose por categoría y tabla cronológica de mermas con responsable e imágenes.
- **Componentes y Vistas Frontend**:
  - `RegisterWasteDialog` ([RegisterWasteDialog.tsx](file:///g:/KEFIR/KEFIR/software/vitaliapedidos2-main%20(1)/vitaliapedidos2-main/client/src/components/RegisterWasteDialog.tsx)): Modal interactivo con selector de causa, cálculo en tiempo real del impacto económico en Bs., selector de repartidor/personal y campo de justificación.
  - `WasteHistoryView` ([WasteHistoryView.tsx](file:///g:/KEFIR/KEFIR/software/vitaliapedidos2-main%20(1)/vitaliapedidos2-main/client/src/components/WasteHistoryView.tsx)): Dashboard completo de mermas con 4 tarjetas KPI, cuadrícula de causas, buscador predictivo y tabla de incidentes.
  - Conmutador en barra superior de `/inventory`: Alterna entre *Existencias de Almacén* y *Mermas y Bajas*.

---

### 📦 [v1.6.0] - Separación Arquitectónica: Inventario, Catálogo y Producción (Fase 1)
*Fecha: Noviembre 2026*

#### 1. Definición Conceptual y Operativa
- **Inventario (`/inventory`)**: Almacén central donde residen **todos** los artículos físicos: materias primas (leche, nódulos), insumos (frascos, tapas, etiquetas), suministros y productos terminados en bodega.
- **Catálogo (`/products`)**: Vitrina comercial que lista exclusivamente los productos **habilitados para la venta al cliente**. Permite que un producto exista en bodega/inventario sin estar aún abierto al público para ventas.
- **Producción (`/production`)**: Planta de elaboración donde los productos terminados generados en un lote se transfieren automáticamente al inventario general al completar el lote.

#### 2. Esquema de Base de Datos y Persistencia
- **Nuevas Columnas en `products`**:
  - `inCatalog`: Entero (`1` = A la venta en Catálogo y Pedidos, `0` = Solo en almacén / no vendible).
  - `isVisibleInInventory`: Entero (`1` = Visible en vistas operativas, `0` = Oculto / archivado).
- **Nueva Columna en `inventory`**:
  - `isVisible`: Entero (`1` = Visible en bodega, `0` = Oculto en vista estándar).
- **Saneamiento de Datos de Prueba (`demo_data.json`)**:
  - Eliminado registro huérfano (Inv ID: 26).
  - Deduplicados productos y registros de inventario redundantes en Sucursal 2.
  - Inicializados 32 productos terminados con `inCatalog = 1` y materias primas con `inCatalog = 0`.

#### 3. Nuevos Procedimientos Backend y tRPC
- `inventory.getCatalogProductsForSale`: Consulta optimizada para la toma de pedidos que filtra estrictamente productos vendibles (`inCatalog === 1 && status === 'active'`) cruzados con su stock disponible en almacén.
- `inventory.toggleCatalogStatus`: Mutación administrativa para activar o desactivar en un clic la presencia de un producto en catálogo.
- `inventory.toggleInventoryVisibility`: Mutación para ocultar o restaurar registros físicos en almacén.
- `inventory.toggleProductInventoryVisibility`: Mutación para conmutar visibilidad de producto máster.
- `inventory.deleteInventoryItem`: Eliminación de registros o lotes físicos en desuso.
- `inventory.deleteProductSafe`: Borrado protegido: si el producto tiene historial en `orderItems`, `saleItems` o `purchaseItems`, el sistema lo **archiva e inactiva de forma segura** (`status = 'inactive'`, `inCatalog = 0`) para preservar la integridad de reportes contables y facturación pasada. Si no tiene historial, se elimina definitivamente.
- `production.completeBatch`: Actualizado para que al completar un lote de elaboración, los productos terminados se depositen/incrementen directamente en el inventario general (`inventory`, sucursal principal) y se registre un movimiento de entrada (`inventoryMovements` tipo `entry`). Compatible tanto con MySQL como con modo demo (`demo_data.json`).

#### 4. Experiencia de Usuario y Frontend
- **Crear Pedido (`/create-order`)**:
  - Migrado para consultar `getCatalogProductsForSale`.
  - El selector de productos y la galería modal muestran exclusivamente productos comerciales para venta. Se bloquea la selección errónea de materias primas o insumos (leche, frascos, tapas).
- **Catálogo de Productos (`/products`)**:
  - Switch interactivo directo en cada tarjeta: *"Venta en Catálogo"*.
  - Badges visuales inmediatos: `🟢 A la Venta` vs `📦 Solo Almacén` vs `⚪ Inactivo`.
  - Botones de filtro superior por estado: *Todos*, *A la Venta (Catálogo)*, *Solo en Almacén* e *Inactivos / Archivados*.
  - Botón de eliminación con diálogo de confirmación que informa si se archivará o eliminará permanentemente.
- **Inventario General (`/inventory`)**:
  - Botón de control *"Ver Ocultos / Mostrando Ocultos (X)"* en la barra de herramientas, con conteo en vivo de ítems archivados.
  - Botón de visibilidad (ojo) en cada tarjeta y fila para ocultar/mostrar ítems del almacén.
  - Botón de eliminación física (papelera) con diálogo de confirmación `AlertDialog`.
  - Badge de estado *"Oculto en Almacén"* para ítems archivados en vista expandida.

---

### 🚀 [v1.5.0] - Centro Logístico de Despacho & Arqueo de Cajas por Administrador
*Fecha: Noviembre 2026*

#### 1. Módulo de Despacho y Reparto (`/delivery-persons`)
- **KPIs Logísticos en Tiempo Real**:
  - *Pedidos del Día*: Total de entregas programadas, con contador de pedidos asignados vs. sin asignar.
  - *Total Sabores / Botellas*: Conteo global de unidades demandadas en la jornada y cantidad de variedades activas.
  - *Efectivo en Calle a Rendir*: Suma de pedidos pagados en efectivo que los choferes deben liquidar físicamente en caja.
  - *Total a Recaudar*: Facturación total prevista (desglosando cobros electrónicos QR / transferencias).
- **Consolidado General de Sabores (Packing List para Bodega)**:
  - Tabla consolidada con código, nombre, categoría, demanda del día y stock físico en almacén.
  - Semáforo de disponibilidad automática: `Stock OK` o alerta de déficit `Déficit: -X uds` si la demanda de reparto supera las existencias físicas en bodega.
  - Desglose por chofer: Muestra qué chofer lleva qué cantidad de cada sabor (ej. *Cristian: 2 | Carla: 6*).
  - Buscador predictivo en tiempo real por sabor o código de producto.
- **Rutas y Carga por Repartidor**:
  - Tarjetas individuales por chofer con total de botellas a cargar, zonas asignadas, dinero esperado y sabores a cargar.
  - Lista expandible de pedidos con cliente, dirección, hora acordada, método de pago y reasignación rápida de chofer en un clic.
  - Modal de *Hoja de Carga* individual con vista limpia para impresión.
- **Alertas Logísticas Predictivas**:
  - Banner de advertencia si existen pedidos programados para la fecha sin chofer asignado.
  - Banner de advertencia de producción si algún sabor tiene déficit de stock en almacén.

#### 2. Cierre y Arqueo de Cajas por el Administrador
- **Cierre Individual con Arqueo**:
  - Botón `"Cerrar Caja"` en cada tarjeta de repartidor con caja abierta.
  - Modal `"Cierre y Rendición de Caja"` con importes calculados automáticamente:
    - Efectivo esperado por entregas.
    - Cobros por QR / Transferencia (informativo, no se exige en físico).
    - Campo editable de *Efectivo Físico Recibido* con botón *"Usar esperado"*.
    - Campo de *Gastos en Ruta / Combustible* (se suma al arqueo para justificar salidas operativas).
    - Campo de *Observaciones / Notas*.
    - Semáforo dinámico de arqueo: *Cuadre Perfecto (Bs. 0.00)*, *Faltante en Caja* o *Sobrante en Caja*.
  - Procedimiento tRPC: `finance.adminCloseUserCash`.
- **Cierre Masivo de Fin de Jornada**:
  - Botón dinámico en la barra superior `"Cerrar Cajas (X)"` cuando hay 1 o más choferes con caja abierta.
  - Diálogo de confirmación con listado de choferes y monto total de efectivo a liquidar.
  - Procedimiento tRPC: `finance.adminCloseAllOpenCashes`.
- **Trazabilidad Contable**:
  - El cierre se registra con estado `approved` y notas de auditoría administrativa.
  - Cierra automáticamente todas las aperturas activas del repartidor (`status = 'closed'`) para bloquear operaciones no auditadas post-cierre.
  - Ejecuta `processFinancialLiquidation` para registrar las transacciones en Finanzas.

#### 3. Herramientas de Exportación e Impresión
- **Imprimir Despacho**: Genera hoja apaisada (*landscape*) estructurada en 3 secciones listas para almacén:
  1. Packing List general con casillas `[ ]` de verificación física.
  2. Asignación por repartidor con casillas de firma de salida.
  3. Manifiesto completo de pedidos con casillas de firma de recepción de cliente.
- **Exportar Excel**: Genera archivo `.csv` con codificación UTF-8 con BOM y delimitador `;` para apertura nativa e inmediata en Microsoft Excel en español sin problemas de tildes ni caracteres especiales.
- **Selector de Fechas**: Botones rápidos *"Hoy"*, *"Mañana"* y selector nativo de calendario para revisar cualquier jornada sin recargar la página.

---

### 💾 [v1.4.0] - Copia de Seguridad y Restauración Inteligente (`/admin/backup`)
*Fecha: Noviembre 2026*

- **Respaldo Completo (Full Snapshot)**:
  - Genera archivo comprimido `.json` con todas las tablas del sistema (clientes, pedidos, inventario, productos, usuarios, finanzas, sucursales, gastos, proveedores).
  - Incluye metadatos con fecha, versión y hash de integridad.
- **Respaldo por Rango de Fechas**:
  - Permite filtrar pedidos, movimientos y transacciones financieras dentro de un período específico.
- **Restauración con Fusión Inteligente (Upsert)**:
  - Cruza registros por identificadores o claves únicas, actualizando los existentes y agregando los nuevos sin borrar datos ajenos al archivo.
- **Restauración por Reemplazo Total**:
  - Opción administrativa protegida para restablecer el sistema a un punto anterior.

---

### 🎨 [v1.3.0] - Rediseño UX/UI Móvil y Corrección de Formularios
*Fecha: Noviembre 2026*

- **Corrección de Inputs de Precios**:
  - Se solucionó el problema donde al ingresar `30` en el precio del producto se interpretaba como `3.0` debido a formateos indebidos de centavos.
- **Optimización de Crear Pedido (`/create-order`)**:
  - Reducción del tamaño vertical de los campos.
  - Diseño minimalista, inputs compactos y alineación responsive para pantallas móviles y escritorio.
- **Optimización de Gestión de Pedidos (`/orders`)**:
  - Rediseño de tarjetas de pedidos para dispositivos móviles evitando scroll excesivo.
  - Indicadores visuales claros de estado (Pendiente, En Ruta, Entregado).

---

## 🗂️ 3. REGISTRO DE ARCHIVOS MODIFICADOS Y SU ROL

| Archivo | Rol en el Sistema |
|---|---|
| `server/routers/orders.ts` | Endpoint `getDailyLogisticsSummary`: cálculo de KPIs, consolidado de sabores (packing list) con estado de stock vs demanda, y desglose de pedidos por repartidor. Normalización de fechas ISO (`cleanDateKey`). |
| `server/routers/finance.ts` | Endpoints `adminCloseUserCash` y `adminCloseAllOpenCashes`: Cierre administrativo individual y masivo con liquidación financiera y bloqueo de aperturas. |
| `server/routers/backup.ts` | Endpoints `createBackup`, `restoreBackup`, `getBackupHistory`: Respaldo completo/incremental y restauración inteligente con validación Zod. |
| `server/db.ts` | Lógica de base de datos MySQL y almacenamiento mock (`syncMocksToDisk`, `demo_data.json`), funciones `closeAllActiveOpeningsForUser`, `createCashClosure`, `processFinancialLiquidation`. |
| `client/src/pages/DeliveryPersons.tsx` | Vista completa del Centro de Despacho Logístico, tarjetas de repartidores, modales de arqueo y cierre, packing list de bodega, exportación a Excel e impresión. |
| `client/src/pages/Orders.tsx` | Vista responsive de pedidos con tarjetas compactas para móviles. |
| `client/src/pages/CreateOrder.tsx` | Formulario simplificado y minimalista para creación rápida de entregas. |
| `client/src/pages/BackupRestore.tsx` | Panel de control de copias de seguridad y restauración con drag-and-drop. |

---

## ⚙️ 4. GUÍA DE CONTINUIDAD PARA FUTURAS MODIFICACIONES

1. **Manejo de Monedas**:
   - Siempre recordar que en backend/DB los montos de pedidos y cierres están en **centavos** (enteros). Para mostrar en UI dividir entre 100 (`val / 100`), y para guardar multiplicar por 100 (`Math.round(val * 100)`).
2. **Formato de Fechas**:
   - Para agrupar o consultar por fecha de entrega, usar `cleanDateKey` o extraer `YYYY-MM-DD`, ya que algunos registros pueden venir como ISO timestamps (`2026-05-05T06:13:29.397Z`).
3. **Persistencia Dual (Producción vs Demo)**:
   - Todo nuevo procedimiento que modifique o consulte datos debe respetar tanto el acceso con `getDb()` (MySQL / Drizzle) como el fallback `MOCK_*` con `syncMocksToDisk()` para garantizar que la aplicación funcione en servidores locales sin base de datos externa configurada.
4. **Estado de Cajas**:
   - Una caja se considera abierta si existe al menos un registro en `cashOpenings` con `responsibleUserId = id` y `status = 'open'`. Al cerrar caja, debe llamarse a `closeAllActiveOpeningsForUser` para que la UI y las validaciones de ventas se sincronicen inmediatamente.

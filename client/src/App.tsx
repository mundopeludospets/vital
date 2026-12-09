import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useAuth } from "@/_core/hooks/useAuth";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import { lazy, Suspense } from "react";
import { BranchProvider } from "./contexts/BranchContext";
import { CartProvider } from "./contexts/CartContext";
import { FavoritesProvider } from "./contexts/FavoritesContext";
import { StoreHome } from "./pages/store/StoreHome";
import { StoreCatalog } from "./pages/store/StoreCatalog";
import { StoreProductDetail } from "./pages/store/StoreProductDetail";

const AppHeader = lazy(() => import("./components/AppHeader"));
const GlobalCommandMenu = lazy(() => import("@/components/GlobalCommandMenu"));
const Home = lazy(() => import("@/pages/Home"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Branches = lazy(() => import("@/pages/Branches"));
const Orders = lazy(() => import("@/pages/Orders"));
const Inventory = lazy(() => import("@/pages/Inventory"));
const Tracking = lazy(() => import("@/pages/Tracking"));
const OrderDetail = lazy(() => import("@/pages/OrderDetail"));
const CreateOrder = lazy(() => import("@/pages/CreateOrder"));
const EditOrder = lazy(() => import("@/pages/EditOrder"));
const DeliveryPersons = lazy(() => import("@/pages/DeliveryPersons"));
const Suppliers = lazy(() => import("@/pages/Suppliers"));
const Purchases = lazy(() => import("@/pages/Purchases"));
const Finance = lazy(() => import("@/pages/Finance"));
const Products = lazy(() => import("@/pages/Products"));
const Catalog = lazy(() => import("@/pages/Catalog"));
const RepartidorFinance = lazy(() => import("@/pages/RepartidorFinance"));
const DeliveryLoad = lazy(() => import("@/pages/DeliveryLoad"));
const Sales = lazy(() => import("@/pages/Sales"));
const Customers = lazy(() => import("@/pages/Customers"));
const Reports = lazy(() => import("@/pages/Reports"));
const Expenses = lazy(() => import("@/pages/Expenses"));
const BusinessAnalysis = lazy(() => import("@/pages/BusinessAnalysis"));
const ProductionModule = lazy(() => import("@/pages/production/ProductionModule"));
const AccountsReceivable = lazy(() => import("@/pages/AccountsReceivable"));
const AccountsPayable = lazy(() => import("@/pages/AccountsPayable"));
const BackupRestore = lazy(() => import("@/pages/BackupRestore"));
const StoreSettings = lazy(() =>
  import("./pages/store/StoreSettings").then((m) => ({ default: m.StoreSettings }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-8 h-8 border-4 border-[#004B24]/20 border-t-[#004B24] rounded-full animate-spin" />
    </div>
  );
}

function ProtectedRoute({
  component: Component,
  adminOnly = false,
  children,
  ...rest
}: any) {
  const { user } = useAuth();

  if (!user) return <Login />;

  if (adminOnly && user.role !== "admin") {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-4 text-center">
        <h2 className="text-2xl font-bold text-red-600 mb-2">
          Acceso Denegado
        </h2>
        <p className="text-muted-foreground mb-4">
          No tienes permisos para acceder a este módulo administrativo.
        </p>
        <Link href="/">
          <Button variant="outline">Volver al Inicio</Button>
        </Link>
      </div>
    );
  }

  if (children) {
    return <>{children}</>;
  }

  return <Component {...rest} />;
}

function Router() {
  const [location] = useLocation();
  const { user, loading } = useAuth();

  const isStoreRoute =
    location === "/" ||
    location === "/tienda" ||
    location === "/catalogo" ||
    location === "/ofertas" ||
    location === "/lo-mas-nuevo" ||
    location === "/favoritos" ||
    location.startsWith("/categoria/") ||
    location.startsWith("/producto/");

  const showTopHeader =
    !isStoreRoute &&
    !location.startsWith("/kefir-control") &&
    !location.startsWith("/production");

  // 1. Rutas públicas del Storefront de Vitalia (inmediatas, sin requerir auth)
  if (location === "/") {
    return <StoreHome />;
  }

  if (
    location === "/tienda" ||
    location === "/catalogo" ||
    location === "/ofertas" ||
    location === "/lo-mas-nuevo" ||
    location === "/favoritos" ||
    location.startsWith("/categoria/")
  ) {
    return <StoreCatalog />;
  }

  if (location.startsWith("/producto/")) {
    return <StoreProductDetail />;
  }

  // 2. Rutas de autenticación
  if (location === "/login") return <Login />;
  if (location === "/register") return <Register />;

  // 3. Rutas administrativas protegidas (requieren verificación de sesión)
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Cargando...</p>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <>
      <Suspense fallback={null}>
        <GlobalCommandMenu />
        {showTopHeader ? <AppHeader /> : null}
      </Suspense>
      <div className={showTopHeader ? "pb-20 md:pb-0" : ""}>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Switch>
          <Route path="/admin">
            <ProtectedRoute component={Dashboard} adminOnly={true} />
          </Route>
          <Route path="/dashboard">
            <ProtectedRoute component={Dashboard} adminOnly={true} />
          </Route>
          <Route path="/admin/tienda-config">
            <ProtectedRoute component={StoreSettings} adminOnly={true} />
          </Route>
          <Route path="/inventory">
            <ProtectedRoute component={Inventory} adminOnly={true} />
          </Route>
          <Route path="/branches">
            <ProtectedRoute component={Branches} adminOnly={true} />
          </Route>
          <Route path="/delivery-persons">
            <ProtectedRoute component={DeliveryPersons} adminOnly={true} />
          </Route>
          <Route path="/suppliers">
            <ProtectedRoute component={Suppliers} adminOnly={true} />
          </Route>
          <Route path="/purchases">
            <ProtectedRoute component={Purchases} adminOnly={true} />
          </Route>
          <Route path="/products">
            <ProtectedRoute component={Products} adminOnly={true} />
          </Route>
          <Route path="/catalog">
            <ProtectedRoute component={Catalog} adminOnly={true} />
          </Route>
          <Route path="/finance">
            <ProtectedRoute component={Finance} adminOnly={true} />
          </Route>
          <Route path="/sales">
            <ProtectedRoute component={Sales} />
          </Route>
          <Route path="/customers">
            <ProtectedRoute component={Customers} adminOnly={true} />
          </Route>
          <Route path="/reports">
            <ProtectedRoute component={Reports} adminOnly={true} />
          </Route>
          <Route path="/expenses">
            <ProtectedRoute component={Expenses} adminOnly={true} />
          </Route>
          <Route path="/analysis">
            <ProtectedRoute component={BusinessAnalysis} adminOnly={true} />
          </Route>
          <Route path="/accounts-receivable">
            <ProtectedRoute component={AccountsReceivable} adminOnly={true} />
          </Route>
          <Route path="/admin/backup">
            <ProtectedRoute component={BackupRestore} adminOnly={true} />
          </Route>
          <Route path="/backup">
            <ProtectedRoute component={BackupRestore} adminOnly={true} />
          </Route>
          <Route path="/accounts-payable">
            <ProtectedRoute component={AccountsPayable} adminOnly={true} />
          </Route>
          <Route path={"/orders"} component={Orders} />
          <Route path={"/track/:orderId"} component={Tracking} />
          <Route path={"/order/:orderId"} component={OrderDetail} />
          <Route path={"/create-order"} component={CreateOrder} />
          <Route path={"/edit-order/:id"} component={EditOrder} />
          <Route path="/repartidor/finance" component={RepartidorFinance} />
          <Route path="/delivery-load" component={DeliveryLoad} />

          {/* Módulo de Producción Modernizado */}
          <Route path="/production">
            <ProtectedRoute adminOnly={true}>
              <ProductionModule />
            </ProtectedRoute>
          </Route>
          <Route path="/production/:path*">
            <ProtectedRoute adminOnly={true}>
              <ProductionModule />
            </ProtectedRoute>
          </Route>

            <Route path={"/404"} component={NotFound} />
            <Route component={NotFound} />
          </Switch>
        </Suspense>
      </div>
    </>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <BranchProvider>
          <FavoritesProvider>
            <CartProvider>
              <TooltipProvider>
                <Toaster />
                <Router />
              </TooltipProvider>
            </CartProvider>
          </FavoritesProvider>
        </BranchProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

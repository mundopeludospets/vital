import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch, Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import AppHeader from "./components/AppHeader";
import { useAuth } from "@/_core/hooks/useAuth";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Home from "@/pages/Home";
import Dashboard from "@/pages/Dashboard";
import Branches from "@/pages/Branches";
import Orders from "@/pages/Orders";
import Inventory from "@/pages/Inventory";
import Tracking from "@/pages/Tracking";
import OrderDetail from "@/pages/OrderDetail";
import CreateOrder from "@/pages/CreateOrder";
import EditOrder from "@/pages/EditOrder";
import DeliveryPersons from "@/pages/DeliveryPersons";
import Suppliers from "@/pages/Suppliers";
import Purchases from "@/pages/Purchases";
import Finance from "@/pages/Finance";
import Products from "@/pages/Products";
import Catalog from "@/pages/Catalog";
import RepartidorFinance from "@/pages/RepartidorFinance";
import DeliveryLoad from "@/pages/DeliveryLoad";
import Sales from "@/pages/Sales";
import Customers from "@/pages/Customers";
import Reports from "@/pages/Reports";
import Expenses from "@/pages/Expenses";
import BusinessAnalysis from "@/pages/BusinessAnalysis";
import ProductionModule from "@/pages/production/ProductionModule";
import AccountsReceivable from "@/pages/AccountsReceivable";
import AccountsPayable from "@/pages/AccountsPayable";
import GlobalCommandMenu from "@/components/GlobalCommandMenu";
import { useEffect } from "react";
import { BranchProvider } from "./contexts/BranchContext";
import { CartProvider } from "./contexts/CartContext";
import { FavoritesProvider } from "./contexts/FavoritesContext";
import { StoreHome } from "./pages/store/StoreHome";
import { StoreCatalog } from "./pages/store/StoreCatalog";
import { StoreProductDetail } from "./pages/store/StoreProductDetail";
import { StoreSettings } from "./pages/store/StoreSettings";
import BackupRestore from "@/pages/BackupRestore";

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
      {showTopHeader ? <AppHeader /> : null}
      <div className={showTopHeader ? "pb-20 md:pb-0" : ""}>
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
                <GlobalCommandMenu />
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

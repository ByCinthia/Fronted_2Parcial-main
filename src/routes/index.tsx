import type { RouteObject } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";
import Login from "../pages/auth/login";
import RegistroCliente from "../pages/auth/register";
import Home from "../pages/Landing/home";
import { adminRoutes } from "./adminRoutes";
import { clientRoutes } from "./clientRoutes";
import { Navigate } from "react-router-dom";
import Shop from "../pages/shop/Shop";

/**
 * Helper: envolver rutas con ProtectedRoute (normaliza roles al compararlas)
 */
function protectRoutes(routes: RouteObject[], allowedRoles: string[]): RouteObject[] {
  return routes.map((route) => ({
    ...route,
    element: route.element ? (
      <ProtectedRoute allowedRoles={allowedRoles}>{route.element}</ProtectedRoute>
    ) : undefined,
    children: route.children,
  })) as RouteObject[];
}

export const getRoutes = (): RouteObject[] => {
  const adminProtected = protectRoutes(adminRoutes, ["admin", "Admin", "ADMIN"]);
  const clientProtected = protectRoutes(clientRoutes, ["cliente", "Cliente", "CLIENTE"]);

  console.log("Admin Routes:", adminProtected);
  console.log("Client Routes:", clientProtected);

  return [
    // LANDING público
    { path: "/", element: <Home /> },

    // SHOP público visible para todos (clientes y admins)
    { path: "/shop", element: <Shop /> },
    { path: "/catalogo", element: <Shop /> }, // alias público si lo quieres

    // Auth
    {
      path: "/login",
      element: (
        <PublicRoute>
          <Login />
        </PublicRoute>
      ),
    },
    { path: "/register", element: <RegistroCliente /> },

    // Rutas protegidas
    ...adminProtected,
    ...clientProtected,

    // Fallback
    { path: "*", element: <Navigate to="/" replace /> },
  ];
};

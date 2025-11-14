import type { RouteObject } from "react-router-dom";
import CarritoPage from "../pages/cliente/Carrito/CarritoPage";
import VentasPage from "../pages/cliente/ventas/VentasPage";
import PagoExitosoPage from "../pages/cliente/ventas/PagoExitosoPage";

/**
 * Rutas exclusivas para usuarios con rol "Cliente"
 * NOTA: rutas públicas como "/" o "/shop" se definen en routes/index.tsx
 */
export const clientRoutes: RouteObject[] = [
  {
    path: "/carrito",
    element: <CarritoPage />,
  },
  {
    path: "/ventas",
    element: <VentasPage />,
  },
  {
    path: "/compras",
    element: <VentasPage />,
  },
  {
    path: "/cuotas",
    element: <VentasPage />,
  },
  {
    path: "/ventas/exito",
    element: <PagoExitosoPage />,
  },
];

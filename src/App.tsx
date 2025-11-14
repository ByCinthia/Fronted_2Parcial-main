import React from "react";
import { BrowserRouter, useRoutes } from "react-router-dom";
import { CartProvider } from "./context/CartContext";
import Header from "./components/Header";
import { getRoutes } from "./routes";
import DebugInfo from "./components/DebugInfo";

/* Estilos globales */
import "./Styles/layout_base.css";
import "./Styles/modulos.css";

function AppRoutes() {
  const routes = getRoutes();
  return useRoutes(routes);
}

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter>
        <Header />
        <AppRoutes />
        <DebugInfo /> {/* ← Descomenta esta línea */}
      </BrowserRouter>
    </CartProvider>
  );
}

import React from "react";
import { useNavigate } from "react-router-dom";
import { isClient, signOut } from "../services/auth";

type Props = {
  redirectTo?: string;
  className?: string;
};

export default function ClientLogoutButton({ redirectTo = "/login", className }: Props) {
  const navigate = useNavigate();

  // No renderizar si no es cliente
  if (!isClient()) return null;

  const handleLogout = () => {
    signOut();
    // navegar al login y recargar para limpiar estados globales
    navigate(redirectTo, { replace: true });
    window.location.reload();
  };

  return (
    <button type="button" className={className ?? "btn btn-ghost"} onClick={handleLogout}>
      Cerrar sesión
    </button>
  );
}
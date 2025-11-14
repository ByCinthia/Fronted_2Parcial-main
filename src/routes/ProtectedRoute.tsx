import { Navigate } from "react-router-dom";
import { isAuthenticated } from "../services/auth";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: string[];
}

function normalize(v?: string | null): string | null {
  if (!v) return null;
  return v.toString().trim().toLowerCase();
}

export default function ProtectedRoute({
  children,
  allowedRoles,
}: ProtectedRouteProps) {
  if (!isAuthenticated()) return <Navigate to="/login" replace />;

  const userRoleRaw = localStorage.getItem("user_role") ?? (() => {
    const u = localStorage.getItem("current_user") || localStorage.getItem("user");
    if (!u) return null;
    try { return JSON.parse(u).rol?.nombre ?? JSON.parse(u).role?.name ?? null; } catch { return null; }
  })();

  if (allowedRoles && allowedRoles.length > 0) {
    const nr = normalize(userRoleRaw);
    const allowed = allowedRoles.map(normalize);
    if (!nr || !allowed.includes(nr)) return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

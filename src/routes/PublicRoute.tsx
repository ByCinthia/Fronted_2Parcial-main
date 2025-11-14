import { Navigate } from "react-router-dom";
import { isAuthenticated } from "../services/auth";

interface PublicRouteProps { children: React.ReactNode; }

function normalize(v?: string | null) { if (!v) return null; return v.toString().trim().toLowerCase(); }

export default function PublicRoute({ children }: PublicRouteProps) {
  const isAuth = isAuthenticated();
  const userRole = localStorage.getItem("user_role");
  
  if (isAuth) {
    const nr = normalize(userRole);
    const redirectPath = nr === "admin" ? "/dashboard" : "/shop";
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
}

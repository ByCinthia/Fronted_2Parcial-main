// auth.ts

import { apiPost } from "./api";

export interface User {
  idUsuario: number;
  username: string;
  email: string;
  rol: { idRol: number; nombre: string; descripcion: string };
}

// ====================
// Manejo de Tokens
// ====================
export function setToken(t: string) {
  localStorage.setItem("auth_token", t);
}

export function getToken(): string | null {
  return localStorage.getItem("auth_token");
}

export function setRefresh(t: string) {
  localStorage.setItem("refresh_token", t);
}

export function getRefresh(): string | null {
  return localStorage.getItem("refresh_token");
}

// ====================
// Manejo de Usuario
// ====================
export function setUser(u: User) {
  localStorage.setItem("current_user", JSON.stringify(u));
  localStorage.setItem("user_role", u.rol.nombre);
}

export function getUser(): User | null {
  const s = localStorage.getItem("current_user");
  return s ? (JSON.parse(s) as User) : null;
}

export function getUserRole(): string | null {
  return localStorage.getItem("user_role");
}

// Nuevo helper solicitado por DebugInfo.tsx
export function getUserRoleName(): string | null {
  const u = getUser();
  if (u && u.rol && u.rol.nombre) return u.rol.nombre;
  return getUserRole();
}

// ====================
// Autenticación
// ====================

export type LoginResponse = {
  refresh: string;
  access: string;
  usuario: {
    idUsuario: number;
    username: string;
    email: string;
    fcmToken: string | null;
    rol: { idRol: number; nombre: string; descripcion: string };
  };
};

export async function signIn(email: string, password: string): Promise<LoginResponse> {
  const res = await apiPost<LoginResponse>("/api/usuarios/login/", { email, password });

  // guardar tokens y usuario
  setToken(res.access);
  setRefresh(res.refresh);

  setUser({
    idUsuario: res.usuario.idUsuario,
    username: res.usuario.username,
    email: res.usuario.email,
    rol: res.usuario.rol,
  });

  // notificar a la app
  try {
    window.dispatchEvent(new CustomEvent("app:login", { detail: res }));
  } catch {
    // noop
  }

  return res;
}

export async function refreshToken(): Promise<string | null> {
  const refresh = getRefresh();
  if (!refresh) return null;
  try {
    const data = await apiPost<{ access: string }>("/api/token/refresh/", { refresh });
    setToken(data.access);
    try { window.dispatchEvent(new Event("app:token_refreshed")); } catch {
      // noop
    }
    return data.access;
  } catch {
    // refresh falló: limpiar sesión
    signOut();
    return null;
  }
}

export function signOut() {
  localStorage.removeItem("auth_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("current_user");
  localStorage.removeItem("user_role");
  try {
    window.dispatchEvent(new Event("app:logout"));
  } catch {
    // noop
  }
}

export function isAuthenticated(): boolean {
  return Boolean(getToken());
}

// ====================
// Roles
// ====================
function normalize(r: string | null) {
  return r ? r.trim().toLowerCase() : null;
}

export function isAdmin(): boolean {
  return normalize(getUserRole()) === "admin";
}

export function isClient(): boolean {
  const r = normalize(getUserRole());
  return r === "cliente" || r === "client" || r === "customer";
}

export function hasRole(r: string): boolean {
  return normalize(getUserRole()) === normalize(r);
}

export function hasAnyRole(list: string[]): boolean {
  const nr = normalize(getUserRole());
  return nr !== null && list.map(normalize).includes(nr);
}

// helper para suscribirse a cambios de auth
export function onAuthChange(callback: (ev: Event) => void): () => void {
  const handler = (e: Event) => callback(e);
  window.addEventListener("app:login", handler);
  window.addEventListener("app:logout", handler);
  window.addEventListener("app:token_refreshed", handler);
  return () => {
    window.removeEventListener("app:login", handler);
    window.removeEventListener("app:logout", handler);
    window.removeEventListener("app:token_refreshed", handler);
  };
}

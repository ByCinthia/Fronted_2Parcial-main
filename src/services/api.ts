// api.ts

import { getToken } from "./auth";

const BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";

function normalizeAuthHeader(token?: string | null): string | null {
  if (!token) return null;
  // Si ya viene con prefijo, devolver tal cual
  if (/^(Bearer|Token)\s+/i.test(token)) return token;
  // Si parece un JWT (tiene dos puntos), usar Bearer
  if (token.split(".").length === 3) return `Bearer ${token}`;
  // Fallback: usar Bearer por defecto
  return `Bearer ${token}`;
}

async function defaultHeaders(isJson = true): Promise<HeadersInit> {
  const headers: HeadersInit = isJson
    ? { "Content-Type": "application/json", Accept: "application/json" }
    : { Accept: "application/json" };

  // obtener token centralizado desde auth.ts (fallback a claves antiguas)
  const raw =
    getToken() ??
    localStorage.getItem("auth_token") ??
    localStorage.getItem("access") ??
    localStorage.getItem("access_token") ??
    localStorage.getItem("accessToken") ??
    null;

  const auth = normalizeAuthHeader(raw);
  if (auth) headers["Authorization"] = auth;
  return headers;
}

function resolve(path: string) {
  return path.startsWith("http") ? path : `${BASE_URL}${path}`;
}

// Manejo de respuesta seguro (evita parse errors si el body no es JSON)
async function handleResponse(res: Response) {
  if (res.status === 204) return null;
  const ct = res.headers.get("content-type") || "";
  const text = await res.text();
  if (!ct.includes("application/json")) {
    if (!text) return null;
    try { return JSON.parse(text); } catch { return text; }
  }
  return JSON.parse(text || "null");
}

export async function apiGet<T>(path: string): Promise<T> {
  const headers = await defaultHeaders(true);
  console.debug("API GET", resolve(path), headers); // temporal para debugging
  const res = await fetch(resolve(path), { method: "GET", headers });
  const data = await handleResponse(res);
  if (!res.ok) throw { response: { status: res.status, data } };
  return data as T;
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const headers = await defaultHeaders(true);
  const url = resolve(path);

  // log de debug (retirar en producción)
  console.debug("apiPost ->", { url, headersPreview: { Authorization: (headers as Record<string,string>)["Authorization"] ?? null } });

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });

  const data = await handleResponse(res);

  if (!res.ok) {
    const err = Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, data }) as Error & { status: number; data?: unknown };
    console.error("apiPost ERROR", { url, status: res.status, data });
    throw err;
  }

  return data as T;
}

export async function apiPut<T>(path: string, body?: unknown): Promise<T> {
  const headers = await defaultHeaders(true);
  const res = await fetch(resolve(path), {
    method: "PUT",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await handleResponse(res);
  if (!res.ok) throw { response: { status: res.status, data } };
  return data as T;
}

export async function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  const headers = await defaultHeaders(true);
  const res = await fetch(resolve(path), {
    method: "PATCH",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await handleResponse(res);
  if (!res.ok) throw { response: { status: res.status, data } };
  return data as T;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const headers = await defaultHeaders(true);
  const res = await fetch(resolve(path), {
    method: "DELETE",
    headers,
  });
  const data = await handleResponse(res);
  if (!res.ok) throw { response: { status: res.status, data } };
  return data as T;
}

// ============================================================
// LOGIN + REFRESH TOKEN + LLAMADAS API ESPECÍFICAS A BACKEND
// ============================================================

export interface LoginResponse {
  refresh: string;
  access: string;
  usuario: {
    idUsuario: number;
    username: string;
    email: string;
    fcmToken: string | null;
    rol: {
      idRol: number;
      nombre: string;
      descripcion: string;
    };
  };
}

export async function loginUser(email: string, password: string): Promise<LoginResponse> {
  return apiPost<LoginResponse>("/api/usuarios/login/", { email, password });
}

export async function refreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return null;

  try {
    const data = await apiPost<{ access: string }>("/api/token/refresh/", { refresh });
    return data.access;
  } catch {
    return null;
  }
}


// ------------------------------------------------------------
// CRUD Usuarios - TIPOS EN LUGAR DE any
// ------------------------------------------------------------
export interface RolAPI {
  idRol: number;
  nombre: string;
  descripcion?: string;
  fecha_creacion?: string;
  fecha_modificacion?: string;
}

export interface UsuarioAPI {
  idUsuario: number;
  username: string;
  email: string;
  fcmToken?: string | null;
  rol: RolAPI;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
  activo?: boolean;
}

/* DTOs */
export interface CrearUsuarioDTO {
  username: string;
  email: string;
  password: string;
  rol: number;
  fcmToken?: string | null;
}

export interface ActualizarUsuarioDTO {
  username?: string;
  email?: string;
  rol?: number;
  activo?: boolean;
  fcmToken?: string | null;
}

/* Funciones */
export const listarUsuarios = (): Promise<UsuarioAPI[]> =>
  apiGet<UsuarioAPI[]>("/api/usuarios/");

export const obtenerUsuario = (id: number): Promise<UsuarioAPI> =>
  apiGet<UsuarioAPI>(`/api/usuarios/${id}/`);

// Alias para compatibilidad con imports antiguos que usan `getUser`
export const getUser = obtenerUsuario;

export const crearUsuario = (payload: CrearUsuarioDTO): Promise<UsuarioAPI> =>
  apiPost<UsuarioAPI>("/api/usuarios/", payload);

export const actualizarUsuario = (id: number, payload: ActualizarUsuarioDTO): Promise<UsuarioAPI> =>
  apiPut<UsuarioAPI>(`/api/usuarios/${id}/`, payload);

export const borrarUsuario = (id: number): Promise<void> =>
  apiDelete<void>(`/api/usuarios/${id}/`);

// Roles - TIPOS en lugar de any
export interface CrearRolDTO {
  nombre: string;
  descripcion?: string;
}

export const listarRoles = (): Promise<RolAPI[]> =>
  apiGet<RolAPI[]>("/api/usuarios/roles/");

export const crearRol = (payload: CrearRolDTO): Promise<RolAPI> =>
  apiPost<RolAPI>("/api/usuarios/roles/", payload);

export const obtenerRol = (id: number): Promise<RolAPI> =>
  apiGet<RolAPI>(`/api/usuarios/roles/${id}/`);

export const actualizarRol = (id: number, payload: Partial<CrearRolDTO>): Promise<RolAPI> =>
  apiPut<RolAPI>(`/api/usuarios/roles/${id}/`, payload);

export const eliminarRol = (id: number): Promise<void> =>
  apiDelete<void>(`/api/usuarios/roles/${id}/`);

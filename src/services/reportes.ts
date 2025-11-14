import { apiPost, apiGet } from "./api";
import { ProductoService } from "./producto";

// Para obtener productos para reportes (fallback local)
export async function fetchProductsForReport() {
  return ProductoService.listar();
}

type ApiErrorShape = {
  response?: {
    status?: number;
    data?: unknown;
  };
  message?: string;
};

function isApiError(e: unknown): e is ApiErrorShape {
  if (typeof e !== "object" || e === null) return false;
  // 'in' es seguro porque ya hemos comprobado que e es object
  return "response" in e;
}

// Primero intentamos obtener datos JSON para mostrar en tabla
export async function generateReport(prompt: string, options?: { format?: string }) {
  try {
    const payload = { prompt, format: options?.format || "json" };
    const data = await apiPost("/api/reportes/dynamic_report/", payload);
    return data;
  } catch (err: unknown) {
    // si error 403/401 => propagar para que UI lo maneje
    if (isApiError(err)) {
      const status = err.response?.status;
      const data = err.response?.data;
      if (status === 403) {
        const e = Object.assign(new Error("No autorizado para generar reportes"), { status: 403, details: data }) as Error & { status: number; details?: unknown };
        throw e;
      }
    }
    // NO intentar voice_report aquí con JSON. Propagar el error para fallback en la UI.
    const primary = err instanceof Error ? err : new Error(String(err));
    console.error("Error generateReport:", primary);
    throw primary;
  }
}

// Para exportar archivo cuando el usuario presiona exportar
export async function downloadReport(prompt: string, format: 'excel' | 'pdf' | 'csv') {
  const BASE = (import.meta.env.VITE_API_URL as string) || "";
  const token = localStorage.getItem("auth_token");
  
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;
  
  try {
    const res = await fetch(`${BASE}/api/reportes/dynamic_report/`, {
      method: "POST",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt, format }),
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Error ${res.status}: ${res.statusText}`);
    }

    const blob = await res.blob();
    const disposition = res.headers.get("content-disposition") || "";
    let filename = `reporte_${Date.now()}.${format}`;
    
    const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
    if (match) {
      filename = decodeURIComponent(match[1] || match[2]);
    }
    
    return { file: blob, filename };
  } catch (err: unknown) {
    const error = err instanceof Error ? err : new Error(String(err));
    console.error("❌ Error al descargar reporte:", error);
    throw error;
  }
}

export async function getReportStatus() {
  // GET /api/reportes/status/ (requiere Authorization)
  return apiGet<{ system_status: string; capabilities: Record<string, boolean>; user_permissions?: Record<string, boolean> }>("/api/reportes/status/");
}

/**
 * Sube un archivo de audio (FormData) a /api/reportes/voice_report/
 * audio: File | Blob (WAV/MP3/OGG/FLAC)
 * format: 'json'|'excel'|'pdf'|'csv'
 */
export async function uploadVoiceReport(audio: File | Blob, format: 'json' | 'excel' | 'pdf' | 'csv' = 'json') {
  const BASE = (import.meta.env.VITE_API_URL as string) || "";
  const token = localStorage.getItem("auth_token") ?? null;
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const fd = new FormData();
  fd.append("audio_file", audio, (audio as File).name ?? "audio.wav");
  fd.append("format", format);

  const res = await fetch(`${BASE}/api/reportes/voice_report/`, {
    method: "POST",
    headers: {
      // IMPORTANT: no set Content-Type here; browser sets boundary
      ...headers,
    },
    body: fd,
  });

  if (!res.ok) {
    const ct = res.headers.get("content-type") || "";
    const text = await res.text();
    let data: unknown = null;
    try { data = ct.includes("application/json") ? JSON.parse(text || "null") : text; } catch { data = text; }
    const err = Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, data }) as Error & { status: number; data?: unknown };
    throw err;
  }

  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return res.json();
  }
  // si devuelve archivo -> blob
  const blob = await res.blob();
  return { file: blob };
}
 
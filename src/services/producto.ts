// ============================================================
// 📦 SERVICIO DE PRODUCTOS (actualizado con variantes)
// ============================================================

import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "./api";

// ============================================================
// Tipos e interfaces
// ============================================================

export interface CategoriaRef {
  idCategoria: number;
  nombre?: string;
  descripcion?: string;
  fecha_creacion?: string;
  fecha_modificacion?: string;
}

export interface VarianteProducto {
  idVariante?: number;
  talla: string;
  color: string;
  stock: number;
  idProducto?: number;
  fecha_creacion?: string;
  fecha_modificacion?: string;
}

export interface Producto {
  idProducto: number;
  nombre: string;
  precio: number;
  stock: number;
  imagen?: string | null;
  imagen_url?: string | null;
  // El frontend asume objeto categoria con propiedades; usar CategoriaRef para evitar errores TS
  categoria: CategoriaRef;
  fecha_creacion?: string;
  fecha_modificacion?: string;
  variantes?: VarianteProducto[];
}

export interface CrearProductoDTO {
  nombre: string;
  precio: number;
  stock: number;
  idCategoria: number;
  imagen?: File | null;
  variantes?: { talla: string; color: string; stock: number }[];
}

export interface ActualizarProductoDTO {
  nombre: string;
  precio: number;
  stock: number;
  idCategoria: number;
  imagen?: File | null;
  variantes?: { idVariante?: number; talla: string; color: string; stock: number }[];
}

export interface ActualizarProductoParcialDTO {
  nombre?: string;
  precio?: number;
  stock?: number;
  idCategoria?: number;
  imagen?: File | null;
  variantes?: { idVarante?: number; talla: string; color: string; stock: number }[];
}

export interface ActualizarStockDTO {
  cantidad: number;
}

export interface EliminarProductoResponse {
  mensaje: string;
}

// ============================================================
// Servicio
// ============================================================

const BASE_URL = (import.meta.env.VITE_API_URL as string) || "http://localhost:8000";

export const ProductoService = {
  listar: async (): Promise<Producto[]> => {
    try {
      return await apiGet<Producto[]>("/api/productos/");
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  crear: async (data: CrearProductoDTO): Promise<Producto> => {
    try {
      // usar multipart/form-data para imagenes
      const form = new FormData();
      form.append("nombre", data.nombre);
      form.append("precio", String(data.precio));
      form.append("stock", String(data.stock));
      form.append("idCategoria", String(data.idCategoria));
      if (data.imagen) form.append("imagen", data.imagen);
      if (data.variantes && data.variantes.length > 0) form.append("variantes", JSON.stringify(data.variantes));

      // Usar apiPost para reaprovechar defaultHeaders (incluye Authorization)
      return await apiPost<Producto>("/api/productos/", form);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },
  
  actualizar: async (id: number, data: ActualizarProductoDTO): Promise<Producto> => {
    try {
      if (!id) throw new Error("ID inválido");

      // si hay imagen, enviar multipart + PUT (usar apiPut con FormData)
      if (data.imagen) {
        const form = new FormData();
        form.append("nombre", data.nombre);
        form.append("precio", String(data.precio));
        form.append("stock", String(data.stock));
        form.append("idCategoria", String(data.idCategoria));
        form.append("imagen", data.imagen);
        if (data.variantes) form.append("variantes", JSON.stringify(data.variantes));

        return await apiPut<Producto>(`/api/productos/${id}/`, form as unknown as Record<string, unknown>);
        // Nota: apiPut acepta body: unknown; al recibir FormData el defaultHeaders manejará correctamente.
      }

      // sin imagen: enviar JSON con apiPut
      const payload = {
        nombre: data.nombre,
        precio: data.precio,
        stock: data.stock,
        idCategoria: data.idCategoria,
        variantes: data.variantes,
      };
      return await apiPut<Producto>(`/api/productos/${id}/`, payload);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  actualizarParcial: async (id: number, data: ActualizarProductoParcialDTO): Promise<Producto> => {
    try {
      if (!id) throw new Error("ID inválido");

      // si se incluye imagen, usar multipart PATCH
      if (data.imagen) {
        const form = new FormData();
        if (data.nombre !== undefined) form.append("nombre", data.nombre);
        if (data.precio !== undefined) form.append("precio", String(data.precio));
        if (data.stock !== undefined) form.append("stock", String(data.stock));
        if (data.idCategoria !== undefined) form.append("idCategoria", String(data.idCategoria));
        form.append("imagen", data.imagen);
        if (data.variantes) form.append("variantes", JSON.stringify(data.variantes));

        return await apiPatch<Producto>(`/api/productos/${id}/`, form as unknown as Record<string, unknown>);
      }

      // enviar JSON con apiPatch cuando no hay imagen
      const payload: Record<string, unknown> = {};
      if (data.nombre !== undefined) payload.nombre = data.nombre;
      if (data.precio !== undefined) payload.precio = data.precio;
      if (data.stock !== undefined) payload.stock = data.stock;
      if (data.idCategoria !== undefined) payload.idCategoria = data.idCategoria;
      if (data.variantes !== undefined) payload.variantes = data.variantes;

      if (Object.keys(payload).length === 0) throw new Error("No hay campos a actualizar");
      return await apiPatch<Producto>(`/api/productos/${id}/`, payload);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  eliminar: async (id: number): Promise<EliminarProductoResponse> => {
    try {
      if (!id) throw new Error("ID inválido");
      return await apiDelete<EliminarProductoResponse>(`/api/productos/${id}/`);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  buscarPorNombre: async (q: string): Promise<Producto[]> => {
    try {
      if (!q || q.trim() === "") return [];
      return await apiGet<Producto[]>(`/api/productos/buscar/?q=${encodeURIComponent(q)}`);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  listarPorCategoria: async (idCategoria: number): Promise<Producto[]> => {
    try {
      if (!idCategoria) throw new Error("ID categoría inválido");
      return await apiGet<Producto[]>(`/api/productos/categoria/${idCategoria}/`);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  actualizarStock: async (id: number, cantidad: number): Promise<Producto> => {
    try {
      if (!id) throw new Error("ID inválido");
      if (!Number.isInteger(cantidad)) throw new Error("Cantidad inválida");
      return await apiPatch<Producto>(`/api/productos/${id}/stock/`, { cantidad });
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  // Variantes
  listarVariantes: async (idProducto: number): Promise<VarianteProducto[]> => {
    try {
      if (!idProducto) throw new Error("ID inválido");
      return await apiGet<VarianteProducto[]>(`/api/productos/${idProducto}/variantes/`);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  crearVariante: async (idProducto: number, variante: { talla: string; color: string; stock: number }): Promise<VarianteProducto> => {
    try {
      if (!idProducto) throw new Error("ID inválido");

      // Intentar la ruta con product id en la URL (compat con muchos backends)
      try {
        return await apiPost<VarianteProducto>(`/api/productos/${idProducto}/variantes/`, variante);
      } catch (innerErr: unknown) {
        const ie = innerErr as { response?: { status?: number; data?: unknown } };
        const status = ie?.response?.status;

        // Si el servidor responde 405, intentar ruta alternativa que reciba producto en el cuerpo
        if (status === 405) {
          const body = { producto: idProducto, ...variante };
          return await apiPost<VarianteProducto>(`/api/productos/variantes/`, body);
        }

        // Re-lanzar para que el manejo de errores principal lo normalice
        throw innerErr;
      }
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  actualizarVariante: async (idVariante: number, data: Partial<{ talla: string; color: string; stock: number }>): Promise<VarianteProducto> => {
    try {
      if (!idVariante) throw new Error("ID inválido");
      return await apiPatch<VarianteProducto>(`/api/productos/variantes/${idVariante}/`, data);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  eliminarVariante: async (idVariante: number): Promise<{ mensaje: string }> => {
    try {
      if (!idVariante) throw new Error("ID inválido");
      return await apiDelete<{ mensaje: string }>(`/api/productos/variantes/${idVariante}/`);
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },

  actualizarStockVariante: async (idVariante: number, cantidad: number): Promise<VarianteProducto> => {
    try {
      if (!idVariante) throw new Error("ID inválido");
      if (!Number.isInteger(cantidad)) throw new Error("Cantidad inválida");
      return await apiPatch<VarianteProducto>(`/api/productos/variantes/${idVariante}/stock/`, { cantidad });
    } catch (err) {
      throw new Error(manejarErrorProducto(err));
    }
  },
};

// ============================================================
// Helpers y validaciones
// ============================================================

const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string) || "";
const PLACEHOLDER = "https://via.placeholder.com/300x300?text=Sin+Imagen";

function buildImageUrl(raw?: string | null): string {
  if (!raw) return PLACEHOLDER;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (CLOUD_NAME && /^[\w\-.]+$/.test(raw)) {
    const transform = "w_800,h_600,c_fill,q_auto,f_auto";
    return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${transform}/${raw}`;
  }
  const base = BASE_URL.replace(/\/+$/, "");
  const path = (raw || "").replace(/^\/+/, "");
  return `${base}/${path}`;
}

export const ProductoHelpers = {
  obtenerNombre: (p?: Producto | null) => (p?.nombre ?? "Sin nombre"),
  formatearPrecio: (precio?: number | null, simbolo = "$") =>
    precio == null ? `${simbolo}0.00` : `${simbolo}${precio.toLocaleString("en-US", { minimumFractionDigits: 2 })}`,
  obtenerImagenUrl: (p?: Producto | null) => {
    if (!p) return PLACEHOLDER;
    return buildImageUrl(p.imagen_url ?? p.imagen ?? null);
  },
  obtenerNombreCategoria: (p?: Producto | null) => {
    if (!p) return "Sin categoría";
    const c = p.categoria as unknown;
    if (typeof c === "number") return `#${c}`;
    return (c as CategoriaRef).nombre ?? `#${(c as CategoriaRef).idCategoria ?? "?"}`;
  },
  obtenerEstadoStock: (stock?: number | null | undefined): { estado: string; color: string; texto: string } => {
    if (stock === null || stock === undefined || stock <= 0) {
      return { estado: "agotado", color: "#dc3545", texto: "Agotado" };
    }
    if (stock <= 10) return { estado: "bajo", color: "#ffc107", texto: "Stock Bajo" };
    return { estado: "disponible", color: "#28a745", texto: "Disponible" };
  },
  formatearFecha: (fecha?: string | null | undefined): string => {
    if (!fecha) return "Fecha no disponible";
    try {
      const d = new Date(fecha);
      const dia = d.getDate().toString().padStart(2, "0");
      const mes = (d.getMonth() + 1).toString().padStart(2, "0");
      const año = d.getFullYear();
      const hora = d.getHours().toString().padStart(2, "0");
      const minutos = d.getMinutes().toString().padStart(2, "0");
      return `${dia}/${mes}/${año} ${hora}:${minutos}`;
    } catch {
      return "Fecha inválida";
    }
  },

  // Filtra una lista de productos por término de búsqueda (nombre, id, categoría, variantes, precio)
  filtrarProductos: (items: Producto[], q: string): Producto[] => {
    if (!q || q.trim() === "") return items;
    const term = q.toLowerCase().trim();
    return items.filter((p) => {
      // nombre
      if (p.nombre && p.nombre.toLowerCase().includes(term)) return true;
      // idProducto
      if (String(p.idProducto).includes(term)) return true;
      // categoría (nombre o id)
      const cat = p.categoria as unknown;
      if (typeof cat === "string" && cat.toLowerCase().includes(term)) return true;
      if (typeof cat === "number" && String(cat).includes(term)) return true;
      if (typeof cat === "object" && (cat as CategoriaRef).nombre && (cat as CategoriaRef).nombre!.toLowerCase().includes(term)) return true;
      if (typeof cat === "object" && (cat as CategoriaRef).idCategoria && String((cat as CategoriaRef).idCategoria).includes(term)) return true;
      // variantes: talla / color
      if (Array.isArray(p.variantes) && p.variantes.some(v => (v.talla && v.talla.toLowerCase().includes(term)) || (v.color && v.color.toLowerCase().includes(term)))) return true;
      // precio
      if (p.precio !== undefined && p.precio !== null && String(p.precio).includes(term)) return true;
      return false;
    });
  },

   // Agregado: validadores individuales usados por los formularios/componentes
   validarNombre: (nombre: string | null | undefined): boolean => {
     if (!nombre || nombre.trim() === "") return false;
     if (nombre.trim().length > 200) return false;
     return true;
   },

   validarPrecio: (precio?: number | null | undefined): boolean => {
     if (precio === null || precio === undefined) return false;
     if (Number.isNaN(precio)) return false;
     if (precio <= 0) return false;
     return true;
   },

   validarStock: (stock?: number | null | undefined): boolean => {
     if (stock === null || stock === undefined) return false;
     if (!Number.isInteger(stock)) return false;
     if (stock < 0) return false;
     return true;
   },

   validarImagen: (imagen: File | null | undefined): boolean => {
     if (!imagen) return true;
     const tiposPermitidos = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
     if (!tiposPermitidos.includes(imagen.type)) return false;
     const maxSize = 5 * 1024 * 1024; // 5MB
     if (imagen.size > maxSize) return false;
     return true;
   },

   validarDatosProducto: (data: CrearProductoDTO | ActualizarProductoDTO) => {
     const errores: string[] = [];
     if (!data.nombre || data.nombre.trim() === "") errores.push("El nombre es requerido");
     if (data.precio == null || data.precio <= 0) errores.push("El precio debe ser mayor a 0");
     if (data.stock == null || !Number.isInteger(data.stock) || data.stock < 0) errores.push("Stock inválido");
     if (!data.idCategoria || data.idCategoria <= 0) errores.push("Selecciona una categoría");
     return { valido: errores.length === 0, errores };
   },
   normalizarProducto: (p: Producto) => ({ ...p, variantes: p.variantes ?? [] }),
};

export const manejarErrorProducto = (error: unknown): string => {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;

  // Tipado seguro para evitar `any`
  const err = error as {
    response?: { data?: unknown; status?: number };
    message?: string;
    error?: string;
  };

  const data = err.response?.data;
  if (data) {
    if (typeof data === "string") return data;
    if (typeof data === "object" && data !== null) {
      const obj = data as Record<string, unknown>;

      // Priorizar campo 'detail'
      if ("detail" in obj && typeof obj.detail === "string") return obj.detail;

      // Buscar primer valor significativo en arrays / strings
      for (const v of Object.values(obj)) {
        if (Array.isArray(v) && v.length > 0) {
          const first = v[0];
          if (typeof first === "string") return first;
          return String(first);
        }
        if (typeof v === "string" && v.trim() !== "") return v;
      }

      // Fallback: stringify
      try {
        return JSON.stringify(obj);
      } catch {
        return "Error desconocido del servidor";
      }
    }
  }

  if (typeof err.message === "string" && err.message) return err.message;

  const status = err.response?.status;
  if (typeof status === "number") {
    switch (status) {
      case 401:
        return "No autorizado";
      case 403:
        return "Prohibido";
      case 404:
        return "No encontrado";
      default:
        return `Error ${status}. Intenta nuevamente.`;
    }
  }

  // último recurso
  return err.error ?? "Ocurrió un error. Intenta nuevamente.";
};

export default ProductoService;

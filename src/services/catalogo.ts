/**
 * Servicio público de catálogo — limpio y sin duplicados
 */

import { apiGet, apiPost } from "./api";

/* Configuración de imágenes */
const CLOUD_NAME = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string) || "";
const BASE_API = (import.meta.env.VITE_API_URL as string) || "";
const PLACEHOLDER_400 =
  (import.meta.env.VITE_PLACEHOLDER_IMAGE as string) ||
  "https://via.placeholder.com/400x400?text=Sin+Imagen";

/* Regex para validar public_id de Cloudinary (evita escapes innecesarios) */
const cloudIdRegex = new RegExp('^[\\w/.-]+$');

type RawImage = string | RawImageObject | null | undefined;
interface RawImageObject {
  url?: string;
  secure_url?: string;
  public_id?: string;
}

/* Construye URL válida desde varios formatos (url absoluta, public_id, ruta relativa) */
function buildImageUrl(raw?: RawImage): string {
  if (!raw) return PLACEHOLDER_400;

  if (typeof raw === "string") {
    if (/^https?:\/\//i.test(raw)) return raw;
    if (CLOUD_NAME && cloudIdRegex.test(raw)) {
      const transform = "f_auto,q_auto,w_800,h_600,c_fill";
      return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${transform}/${raw}`;
    }
    if (BASE_API) {
      const base = BASE_API.replace(/\/+$/, "");
      const path = raw.replace(/^\/+/, "");
      return `${base}/${path}`;
    }
    return PLACEHOLDER_400;
  }

  if (typeof raw === "object" && raw !== null) {
    const obj = raw as RawImageObject;
    if (obj.secure_url && typeof obj.secure_url === "string") return obj.secure_url;
    if (obj.url && typeof obj.url === "string") {
      const url = obj.url;
      if (/^https?:\/\//i.test(url)) return url;
      if (BASE_API) return `${BASE_API.replace(/\/+$/, "")}/${url.replace(/^\/+/, "")}`;
      return url;
    }
    if (obj.public_id && CLOUD_NAME) {
      const pid = obj.public_id;
      const transform = "f_auto,q_auto,w_800,h_600,c_fill";
      return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${transform}/${pid}`;
    }
  }

  return PLACEHOLDER_400;
}

/* Helper seguro para usar en imagenes de producto */
function productImageSafe(url?: string | null): string {
  if (!url) return PLACEHOLDER_400;
  if (/^https?:\/\//i.test(url)) return url;
  return buildImageUrl(url);
}

/* ==========================
   Tipos públicos del catálogo
   ========================== */
export interface CategoriaPublica {
  idCategoria: number;
  nombre: string;
  descripcion?: string;
  fecha_creacion?: string;
  fecha_modificacion?: string;
}

export interface ProductoCatalogo {
  idProducto: number;
  nombre: string;
  descripcion?: string;
  precio: number;
  stock: number;
  imagen?: string | null; // public_id o ruta relativa
  imagen_url?: string | null; // url absoluta si el backend la devuelve
  fecha_creacion?: string;
  categoria: CategoriaPublica;
}

export interface ErrorCatalogo {
  error: string;
}

/* ==========================
   Servicio Catalogo (único, sin duplicados)
   ========================== */
export const CatalogoService = {
  listarProductos: async (): Promise<ProductoCatalogo[]> => {
    try {
      const data = await apiGet<ProductoCatalogo[]>("/api/catalogo/productos/");
      return data;
    } catch (error) {
      console.error("Error listarProductos:", error);
      throw error;
    }
  },

  listarPorCategoria: async (idCategoria: number): Promise<ProductoCatalogo[]> => {
    try {
      if (!idCategoria || idCategoria <= 0) throw new Error("ID de categoría inválido");
      const data = await apiGet<ProductoCatalogo[]>(
        `/api/catalogo/productos/?categoria=${idCategoria}`
      );
      return data;
    } catch (error) {
      console.error("Error listarPorCategoria:", error);
      throw error;
    }
  },

  obtenerProducto: async (idProducto: number): Promise<ProductoCatalogo> => {
    try {
      if (!idProducto || idProducto <= 0) throw new Error("ID de producto inválido");
      const data = await apiGet<ProductoCatalogo>(`/api/catalogo/productos/${idProducto}/`);
      return data;
    } catch (error) {
      console.error("Error obtenerProducto:", error);
      throw error;
    }
  },

  listarCategorias: async (): Promise<CategoriaPublica[]> => {
    try {
      const data = await apiGet<CategoriaPublica[]>("/api/catalogo/categorias/");
      return data;
    } catch (error) {
      console.error("Error listarCategorias:", error);
      throw error;
    }
  },

  obtenerDestacados: async (): Promise<ProductoCatalogo[]> => {
    try {
      const data = await apiGet<ProductoCatalogo[]>("/api/catalogo/productos/destacados/");
      return data;
    } catch (error) {
      console.error("Error obtenerDestacados:", error);
      throw error;
    }
  },

  obtenerNuevos: async (): Promise<ProductoCatalogo[]> => {
    try {
      const data = await apiGet<ProductoCatalogo[]>("/api/catalogo/productos/nuevos/");
      return data;
    } catch (error) {
      console.error("Error obtenerNuevos:", error);
      throw error;
    }
  },

  obtenerMasVendidos: async (): Promise<ProductoCatalogo[]> => {
    try {
      const data = await apiGet<ProductoCatalogo[]>("/api/catalogo/productos/mas-vendidos/");
      return data;
    } catch (error) {
      console.error("Error obtenerMasVendidos:", error);
      throw error;
    }
  },

  reservarProducto: async (
    idProducto: number,
    cantidad: number,
    idVariante?: number
  ): Promise<{ stock_restante: number; idProducto: number; idVariante?: number }> => {
    try {
      if (!idProducto || idProducto <= 0) throw new Error("ID de producto inválido");
      if (!cantidad || cantidad <= 0) throw new Error("Cantidad inválida");

      const payload: Record<string, unknown> = { cantidad };
      if (typeof idVariante === "number") payload.idVariante = idVariante;

      const data = await apiPost<{ stock_restante: number; idProducto: number; idVariante?: number }>(
        `/api/catalogo/productos/${idProducto}/reservar/`,
        payload
      );
      return data;
    } catch (error) {
      console.error("Error reservarProducto:", error);
      throw error;
    }
  },
};

/* ==========================
   Helpers de UI/Frontend
   ========================== */
export const CatalogoHelpers = {
  parsearPrecio: (precio: number | string | null | undefined): number => {
    if (precio === null || precio === undefined || precio === "") return 0;
    const precioNum = typeof precio === "string" ? parseFloat(precio) : precio;
    return isNaN(precioNum) ? 0 : precioNum;
  },

  formatearPrecio: (precio: string | number | null | undefined): string => {
    if (!precio && precio !== 0) return "$0.00";
    const precioNum = typeof precio === "string" ? parseFloat(precio) : (precio as number);
    if (isNaN(precioNum)) return "$0.00";
    return `$${precioNum.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  },

  tieneStock: (producto: ProductoCatalogo | null | undefined): boolean => {
    if (!producto) return false;
    return (producto.stock ?? 0) > 0;
  },

  obtenerBadgeStock: (stock: number | null | undefined): { texto: string; color: string; disponible: boolean } => {
    if (!stock || stock <= 0) return { texto: "Agotado", color: "#dc3545", disponible: false };
    if (stock <= 5) return { texto: "¡Últimas unidades!", color: "#dc3545", disponible: true };
    if (stock <= 10) return { texto: "¡Pocas unidades!", color: "#ffc107", disponible: true };
    if (stock <= 20) return { texto: "Stock limitado", color: "#fd7e14", disponible: true };
    return { texto: "Disponible", color: "#28a745", disponible: true };
  },

  obtenerImagenUrl: (producto: ProductoCatalogo | null | undefined): string => {
    if (!producto) return PLACEHOLDER_400;
    if (producto.imagen_url && typeof producto.imagen_url === "string" && producto.imagen_url.trim() !== "") {
      return productImageSafe(producto.imagen_url);
    }
    if (producto.imagen && typeof producto.imagen === "string" && producto.imagen.trim() !== "") {
      return buildImageUrl(producto.imagen);
    }
    return PLACEHOLDER_400;
  },

  obtenerDescripcion: (producto: ProductoCatalogo | null | undefined): string => {
    if (!producto) return "Sin descripción disponible";
    return producto.descripcion || producto.nombre || "Sin descripción disponible";
  },

  obtenerNombreCategoria: (producto: ProductoCatalogo | null | undefined): string => {
    if (!producto || !producto.categoria) return "Sin categoría";
    return producto.categoria.nombre || "Sin categoría";
  },

  esNuevo: (producto: ProductoCatalogo | null | undefined): boolean => {
    if (!producto || !producto.fecha_creacion) return false;
    const fechaCreacion = new Date(producto.fecha_creacion);
    const hoy = new Date();
    const diasTranscurridos = Math.floor((hoy.getTime() - fechaCreacion.getTime()) / (1000 * 60 * 60 * 24));
    return diasTranscurridos <= 30;
  },

  esPopular: (producto: ProductoCatalogo | null | undefined): boolean => {
    if (!producto) return false;
    return producto.stock > 50;
  },

  esMasVendido: (producto: ProductoCatalogo | null | undefined): boolean => {
    if (!producto) return false;
    return producto.stock > 0 && producto.stock <= 20;
  },

  filtrarPorBusqueda: (productos: ProductoCatalogo[], busqueda: string): ProductoCatalogo[] => {
    if (!busqueda || busqueda.trim() === "") return productos;
    const q = busqueda.toLowerCase().trim();
    return productos.filter((p) =>
      (p.nombre || "").toLowerCase().includes(q) ||
      (p.descripcion || "").toLowerCase().includes(q) ||
      (p.categoria?.nombre || "").toLowerCase().includes(q)
    );
  },

  filtrarPorPrecio: (productos: ProductoCatalogo[], precioMin?: number, precioMax?: number): ProductoCatalogo[] => {
    return productos.filter((p) => {
      const precio = CatalogoHelpers.parsearPrecio(p.precio);
      if (precioMin !== undefined && precio < precioMin) return false;
      if (precioMax !== undefined && precio > precioMax) return false;
      return true;
    });
  },

  ordenarPorPrecio: (productos: ProductoCatalogo[], ascendente: boolean = true): ProductoCatalogo[] => {
    return [...productos].sort((a, b) => {
      const aP = CatalogoHelpers.parsearPrecio(a.precio);
      const bP = CatalogoHelpers.parsearPrecio(b.precio);
      return ascendente ? aP - bP : bP - aP;
    });
  },

  ordenarPorFecha: (productos: ProductoCatalogo[], ascendente: boolean = false): ProductoCatalogo[] => {
    return [...productos].sort((a, b) => {
      const aT = new Date(a.fecha_creacion || 0).getTime();
      const bT = new Date(b.fecha_creacion || 0).getTime();
      return ascendente ? aT - bT : bT - aT;
    });
  },

  obtenerEstadisticas: (productos: ProductoCatalogo[]) => {
    const disponibles = productos.filter((p) => CatalogoHelpers.tieneStock(p)).length;
    const nuevos = productos.filter((p) => CatalogoHelpers.esNuevo(p)).length;
    const populares = productos.filter((p) => CatalogoHelpers.esPopular(p)).length;
    const masVendidos = productos.filter((p) => CatalogoHelpers.esMasVendido(p)).length;
    const precios = productos.map((p) => CatalogoHelpers.parsearPrecio(p.precio));
    const precioPromedio = precios.length > 0 ? precios.reduce((s, v) => s + v, 0) / precios.length : 0;
    const precioMinimo = precios.length > 0 ? Math.min(...precios) : 0;
    const precioMaximo = precios.length > 0 ? Math.max(...precios) : 0;
    return {
      total: productos.length,
      disponibles,
      nuevos,
      populares,
      masVendidos,
      precioPromedio,
      precioMinimo,
      precioMaximo,
    };
  },
};

/* Manejo de errores */
export const manejarErrorCatalogo = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  if (typeof error === "object" && error !== null) {
    const e = error as { error?: string; message?: string };
    return e.error ?? e.message ?? "Error al cargar el catálogo. Por favor, intenta nuevamente.";
  }
  return "Error al cargar el catálogo. Por favor, intenta nuevamente.";
};

export default CatalogoService;

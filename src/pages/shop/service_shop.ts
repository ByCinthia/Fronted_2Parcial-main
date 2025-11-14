/**
 * Servicios específicos para la tienda pública (shop)
 * - Funciones para listar productos públicos
 * - Búsqueda y filtrado por categoría
 * - No requiere autenticación (productos públicos)
 */

// Base URL para la API
const BASE = import.meta.env.VITE_API_URL ?? "";

// Tipos para la tienda
export type Category = {
  id: number;
  nombre: string;
  descripcion?: string;
  activo?: boolean;
};

export type ProductImage = {
  id: number;
  image_url: string;
  alt_text?: string;
  is_main?: boolean;
};

export type ProductVariant = {
  id: number;
  sku?: string;
  size?: string;
  color?: string;
  price?: string;
  sale_price: string;
  stock: number;
  is_available: boolean;
  is_low_stock: boolean;
};

export type Product = {
  id: number;
  name: string;
  description?: string;
  price: string;
  categoria: {
    id: number;
    nombre: string;
  };
  images: ProductImage[];
  variants: ProductVariant[];
  available_variants?: ProductVariant[];
  is_available: boolean;
};

// Tipo para productos crudos del backend
type RawProduct = {
  idProducto: number;
  nombre: string;
  descripcion?: string;
  precio: number;
  stock: number;
  imagen?: string;
  imagen_url?: string;
  categoria?: {
    idCategoria: number;
    nombre: string;
  };
  categoria_id?: number;
};

// Tipo para categorías crudas del backend
type RawCategory = {
  idCategoria: number;
  nombre: string;
  descripcion?: string;
  activo?: boolean;
};

// Funciones de utilidad
function handleResponse(response: Response) {
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }
  return response.json();
}

/**
 * Lista categorías públicas (solo activas)
 */
export async function listCategories(): Promise<Category[]> {
  try {
    console.log("🔍 Cargando categorías...");
    const path = `${BASE}/api/productos/categorias/`;

    const response = await fetch(path, {
      method: "GET",
      headers: {
        "Accept": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data: RawCategory[] = await response.json();

    // Normalizar categorías
    return data.map((c: RawCategory): Category => ({
      id: c.idCategoria,
      nombre: c.nombre,
      descripcion: c.descripcion,
      activo: c.activo !== false, // Si el backend lo envía, úsalo; si no, asume true
    }));
  } catch (error) {
    console.error("❌ Error al cargar categorías:", error);
    throw error;
  }
}

/**
 * Lista productos públicos con filtros opcionales
 */
export async function listProducts(params?: {
  search?: string;
  categoria?: string | number;
  active?: boolean;
}): Promise<Product[]> {
  try {
    console.log("🔍 Cargando productos...", params);
    let path = `${BASE}/api/productos/`;

    if (params) {
      const searchParams = new URLSearchParams();
      if (params.search) searchParams.append("q", params.search);
      if (params.categoria) searchParams.append("categoria", String(params.categoria));
      if (params.active !== undefined) searchParams.append("active", String(params.active));
      const query = searchParams.toString();
      if (query) path += `?${query}`;
    }

    const response = await fetch(path, {
      method: "GET",
      headers: {
        "Accept": "application/json"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const data: RawProduct[] = await response.json();

    const buildImageUrl = (raw?: string) => {
      const PLACEHOLDER = "";
      if (!raw) return PLACEHOLDER;
      if (/^https?:\/\//i.test(raw)) return raw;
      // si es ruta relativa o id, prefija BASE
      const base = BASE.replace(/\/+$/, "");
      const pathPart = raw.replace(/^\/+/, "");
      return `${base}/${pathPart}`;
    };

    // Normalizar productos
    return data.map((p: RawProduct): Product => {
      const resolvedImage = p.imagen_url ? buildImageUrl(p.imagen_url) : p.imagen ? buildImageUrl(p.imagen) : "";
      return {
        id: p.idProducto,
        name: p.nombre,
        description: p.descripcion || "",
        price: String(p.precio),
        categoria: {
          id: p.categoria?.idCategoria || (p.categoria_id ?? 0),
          nombre: p.categoria?.nombre || "",
        },
        images: [{
          id: 1,
          image_url: resolvedImage || "https://via.placeholder.com/600x400?text=Sin+Imagen",
          alt_text: p.nombre,
          is_main: true,
        }],
        variants: [{
          id: 1,
          size: "Única",
          color: "Único",
          sale_price: String(p.precio),
          stock: p.stock,
          is_available: p.stock > 0,
          is_low_stock: p.stock > 0 && p.stock <= 3,
        }],
        available_variants: [{
          id: 1,
          size: "Única",
          color: "Único",
          sale_price: String(p.precio),
          stock: p.stock,
          is_available: p.stock > 0,
          is_low_stock: p.stock > 0 && p.stock <= 3,
        }],
        is_available: p.stock > 0,
      };
    });
  } catch (error) {
    console.error("❌ Error al cargar productos:", error);
    throw error;
  }
}

/**
 * Obtiene un producto específico por ID (público)
 */
export async function getProduct(id: number | string): Promise<Product> {
  const path = `${BASE}/api/productos/${id}/`;
  
  try {
    const response = await fetch(path, {
      method: "GET",
      headers: {
        "Accept": "application/json",
      }
    });
    
    return handleResponse(response);
  } catch (error) {
    console.error(`Error loading product ${id}:`, error);
    throw error;
  }
}

/**
 * Obtiene productos por categoría específica
 */
export async function getProductsByCategory(categoryId: number | string): Promise<Product[]> {
  return listProducts({ categoria: categoryId, active: true });
}

/**
 * Obtiene productos destacados o más vendidos (simulado - ajustar según backend)
 */
export async function getFeaturedProducts(): Promise<Product[]> {
  // Por ahora devuelve productos activos limitados
  // Ajustar cuando el backend tenga endpoint específico para destacados
  try {
    const products = await listProducts({ active: true });
    return products.slice(0, 8); // Limitar a 8 productos destacados
  } catch (error) {
    console.error("Error loading featured products:", error);
    return [];
  }
}
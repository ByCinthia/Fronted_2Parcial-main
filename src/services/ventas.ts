export type MetodoPago = {
  id: number;
  nombre: string;
  descripcion?: string;
};

export type VentaDetallePayload = {
  producto: number; // idProducto o idVariante según tu API (ajusta si usas idVariante)
  cantidad: number;
};

export type CrearVentaPayload = {
  metodoPago: number;
  nrocuotas?: number;
  detalles: VentaDetallePayload[];
};

export type VentaResumen = {
  id: number;
  total?: number;
  estado?: string;
  fecha_creacion?: string;
};

const BASE_URL = (import.meta.env.VITE_API_URL as string) || "http://localhost:8000";

export const VentasService = {
  listarMetodosPago: async (): Promise<MetodoPago[]> => {
    const res = await fetch(`${BASE_URL}/api/ventas/metodos-pago/`);
    if (!res.ok) throw new Error(`Error ${res.status}`);
    return (await res.json()) as MetodoPago[];
  },

  // ahora devuelve 'unknown' (evita any). Interpreta el resultado según tu backend.
  crearVenta: async (payload: CrearVentaPayload): Promise<unknown> => {
    const token = localStorage.getItem("auth_token");
    const res = await fetch(`${BASE_URL}/api/ventas/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      },
      body: JSON.stringify(payload),
    });
    const txt = await res.text();
    const data: unknown = txt ? JSON.parse(txt) : null;
    if (!res.ok) throw data || new Error(`Error ${res.status}`);
    return data;
  },

  listarMisVentas: async (): Promise<VentaResumen[]> => {
    const token = localStorage.getItem("auth_token");
    const res = await fetch(`${BASE_URL}/api/ventas/mis-ventas/`, {
      headers: { Authorization: token ? `Bearer ${token}` : "" },
    });
    if (!res.ok) throw new Error(`Error ${res.status}`);
    return (await res.json()) as VentaResumen[];
  },

  // devuelve 'unknown' para que el caller decida el shape (detalle de venta puede variar)
  obtenerVenta: async (id: number): Promise<unknown> => {
    const token = localStorage.getItem("auth_token");
    const res = await fetch(`${BASE_URL}/api/ventas/${id}/`, {
      headers: { Authorization: token ? `Bearer ${token}` : "" },
    });
    if (!res.ok) throw new Error(`Error ${res.status}`);
    return await res.json();
  },
};

export default VentasService;
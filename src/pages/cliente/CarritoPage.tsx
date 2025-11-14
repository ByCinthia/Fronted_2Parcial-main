import { useEffect, useState } from "react";
import VentasService from "../../services/ventas";
import ProductoService, { ProductoHelpers } from "../../services/producto";
import type { Producto } from "../../services/producto";
import type { MetodoPago, CrearVentaPayload } from "../../services/ventas";

export default function CarritoPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [metodoSeleccionado, setMetodoSeleccionado] = useState<number | "">("");
  const [nroCuotas, setNroCuotas] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [prodResp, metResp] = await Promise.all([ProductoService.listar(), VentasService.listarMetodosPago()]);
        setProductos(prodResp);
        setMetodos(metResp);
        // cargar carrito del localStorage (si existe)
        const stored = localStorage.getItem("cart");
        if (stored) setCart(JSON.parse(stored));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    localStorage.setItem("cart", JSON.stringify(cart));
  }, [cart]);

  const updateQty = (id: number, qty: number) => {
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
  };

  const calcularTotal = () =>
    Object.entries(cart).reduce((sum, [id, cantidad]) => {
      const p = productos.find(x => x.idProducto === Number(id));
      return sum + (p ? p.precio * cantidad : 0);
    }, 0);

  const handleCheckout = async () => {
    const detalles = Object.entries(cart)
      .map(([k, v]) => ({ producto: Number(k), cantidad: Number(v) }))
      .filter(d => d.cantidad > 0);
    if (detalles.length === 0) {
      setMensaje("Carrito vacío");
      return;
    }
    if (!metodoSeleccionado) {
      setMensaje("Selecciona método de pago");
      return;
    }
    const payload: CrearVentaPayload = { metodoPago: Number(metodoSeleccionado), nrocuotas: nroCuotas, detalles };
    try {
      setMensaje(null);
      const resp = await VentasService.crearVenta(payload);

      // --- comprobación segura de checkout_url sin usar `any` ---
      if (resp && typeof resp === "object" && "checkout_url" in resp) {
        const r = resp as Record<string, unknown>;
        const maybeUrl = r["checkout_url"];
        if (typeof maybeUrl === "string" && maybeUrl.trim() !== "") {
          window.location.href = maybeUrl;
          return;
        }
      }

      // caso general si no hay checkout_url
      setMensaje("Compra creada correctamente");
      localStorage.removeItem("cart");
      setCart({});
    } catch (err: unknown) {
      console.error(err);
      setMensaje(err instanceof Error ? err.message : String(err));
    }
  };

  if (loading) return <div style={{ padding: 24 }}>Cargando carrito...</div>;

  return (
    <main style={{ padding: 24 }}>
      <h2>Carrito</h2>
      {mensaje && <div style={{ color: mensaje.startsWith("Error") ? "crimson" : "green", marginBottom: 12 }}>{mensaje}</div>}

      <div style={{ display: "grid", gap: 12 }}>
        {Object.entries(cart).length === 0 && <div style={{ color: "var(--muted)" }}>Tu carrito está vacío</div>}

        {Object.entries(cart).map(([id, cantidad]) => {
          const prod = productos.find(p => p.idProducto === Number(id));
          if (!prod) return null;
          return (
            <div key={id} style={{ display: "flex", gap: 12, alignItems: "center", padding: 8, border: "1px solid #eee", borderRadius: 8 }}>
              <img src={ProductoHelpers.obtenerImagenUrl(prod)} alt={prod.nombre} style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 6 }} onError={e => (e.currentTarget.src = ProductoHelpers.obtenerImagenUrl(null))} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{prod.nombre}</div>
                <div style={{ color: "var(--muted)" }}>{ProductoHelpers.formatearPrecio(prod.precio)}</div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="number" value={cantidad} min={1} onChange={e => updateQty(Number(id), Math.max(1, Number(e.target.value)))} style={{ width: 80 }} />
                <div style={{ fontWeight: 700 }}>{ProductoHelpers.formatearPrecio(prod.precio * cantidad)}</div>
              </div>
            </div>
          );
        })}

        <div style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 700, marginBottom: 8 }}>Total: {ProductoHelpers.formatearPrecio(calcularTotal())}</div>

          <label style={{ display: "block", marginBottom: 6 }}>Método de pago</label>
          <select value={metodoSeleccionado} onChange={e => setMetodoSeleccionado(Number(e.target.value))} style={{ width: 240, padding: 8 }}>
            <option value="">Seleccione</option>
            {metodos.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>

          <div style={{ marginTop: 8 }}>
            <label>Nro cuotas</label>
            <input type="number" min={1} value={nroCuotas} onChange={e => setNroCuotas(Math.max(1, Number(e.target.value)))} style={{ width: 120, marginLeft: 8 }} />
          </div>

          <div style={{ marginTop: 12 }}>
            <button className="btn" onClick={handleCheckout} style={{ backgroundColor: "#28a745", color: "#fff" }}>Pagar / Crear pedido</button>
          </div>
        </div>
      </div>
    </main>
  );
}
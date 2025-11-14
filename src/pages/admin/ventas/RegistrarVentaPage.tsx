import { useEffect, useState } from "react";
import ProductoService, { ProductoHelpers } from "../../../services/producto";
import VentasService from "../../../services/ventas";
import type { Producto } from "../../../services/producto";
import type { MetodoPago, CrearVentaPayload } from "../../../services/ventas";

export default function RegistrarVentaPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [metodoSeleccionado, setMetodoSeleccionado] = useState<number | "">("");
  const [nroCuotas, setNroCuotas] = useState<number>(1);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [prods, m] = await Promise.all([ProductoService.listar(), VentasService.listarMetodosPago()]);
        setProductos(prods);
        setMetodos(m);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const addLine = (id: number) => setCart(prev => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  const setQty = (id: number, qty: number) => {
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
  };
  const removeLine = (id: number) => setCart(prev => {
    const next = { ...prev };
    delete next[id];
    return next;
  });

  const calcularTotal = () =>
    Object.entries(cart).reduce((sum, [id, cantidad]) => {
      const p = productos.find(x => x.idProducto === Number(id));
      return sum + (p ? p.precio * cantidad : 0);
    }, 0);

  const handleRegistrar = async () => {
    const detalles = Object.entries(cart).map(([k, v]) => ({ producto: Number(k), cantidad: Number(v) })).filter(d => d.cantidad > 0);
    if (detalles.length === 0) { setMensaje("Agrega productos al pedido"); return; }
    if (!metodoSeleccionado) { setMensaje("Selecciona método de pago"); return; }

    const payload: CrearVentaPayload = { metodoPago: Number(metodoSeleccionado), nrocuotas: nroCuotas, detalles };
    try {
      setMensaje(null);
      const resp = await VentasService.crearVenta(payload);
      setMensaje("Venta registrada correctamente");
      setCart({});
      console.log("Venta registrada:", resp);
    } catch (err: unknown) {
      console.error(err);
      setMensaje(err instanceof Error ? err.message : String(err));
    }
  };

  if (loading) return <div style={{ padding: 24 }}>Cargando...</div>;

  return (
    <main style={{ padding: 24 }}>
      <h2>Registrar venta (Admin)</h2>
      {mensaje && <div style={{ color: mensaje.startsWith("Error") ? "crimson" : "green", marginBottom: 12 }}>{mensaje}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 420px", gap: 16 }}>
        <div>
          <h4>Catálogo</h4>
          <div style={{ display: "grid", gap: 8 }}>
            {productos.map(p => (
              <div key={p.idProducto} style={{ display: "flex", gap: 12, alignItems: "center", padding: 8, border: "1px solid #eee", borderRadius: 8 }}>
                <img src={ProductoHelpers.obtenerImagenUrl(p)} alt={p.nombre} style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 6 }} onError={e => (e.currentTarget.src = ProductoHelpers.obtenerImagenUrl(null))} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{p.nombre}</div>
                  <div style={{ color: "var(--muted)" }}>{ProductoHelpers.formatearPrecio(p.precio)}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <button className="btn" onClick={() => addLine(p.idProducto)}>Agregar</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <aside style={{ border: "1px solid #eee", padding: 12, borderRadius: 8 }}>
          <h4>Detalles de la venta</h4>

          {Object.entries(cart).length === 0 && <div style={{ color: "var(--muted)" }}>No hay productos agregados</div>}

          {Object.entries(cart).map(([id, qty]) => {
            const p = productos.find(x => x.idProducto === Number(id));
            if (!p) return null;
            return (
              <div key={id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{p.nombre}</div>
                  <div style={{ color: "var(--muted)" }}>{ProductoHelpers.formatearPrecio(p.precio)} • {qty}u</div>
                </div>
                <input type="number" value={qty} min={1} onChange={e => setQty(p.idProducto, Math.max(1, Number(e.target.value)))} style={{ width: 72 }} />
                <button className="btn-ghost" onClick={() => removeLine(p.idProducto)}>Quitar</button>
              </div>
            );
          })}

          <div style={{ marginTop: 12, fontWeight: 700 }}>Total: {ProductoHelpers.formatearPrecio(calcularTotal())}</div>

          <div style={{ marginTop: 12 }}>
            <label>Método de pago</label>
            <select value={metodoSeleccionado} onChange={e => setMetodoSeleccionado(Number(e.target.value))} style={{ width: "100%", padding: 8, marginTop: 6 }}>
              <option value="">Seleccione</option>
              {metodos.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}
            </select>
          </div>

          <div style={{ marginTop: 8 }}>
            <label>Nro cuotas</label>
            <input type="number" min={1} value={nroCuotas} onChange={e => setNroCuotas(Math.max(1, Number(e.target.value)))} style={{ width: 120, marginLeft: 8 }} />
          </div>

          <div style={{ marginTop: 12 }}>
            <button className="btn" onClick={handleRegistrar} style={{ backgroundColor: "#0b5cff", color: "#fff" }}>Registrar venta</button>
          </div>
        </aside>
      </div>
    </main>
  );
}
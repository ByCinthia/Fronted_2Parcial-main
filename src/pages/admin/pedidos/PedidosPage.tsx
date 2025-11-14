import { useEffect, useState } from "react";
import { FaClipboardList } from "react-icons/fa";
import ProductoService, { ProductoHelpers } from "../../../services/producto";
import type { Producto } from "../../../services/producto";
import VentasService from "../../../services/ventas";
import type { MetodoPago, CrearVentaPayload } from "../../../services/ventas";

export default function PedidosPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [metodos, setMetodos] = useState<MetodoPago[]>([]);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<Record<number, number>>({}); // productoId -> cantidad
  const [metodoSeleccionado, setMetodoSeleccionado] = useState<number | "">("");
  const [nroCuotas, setNroCuotas] = useState<number>(1);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const [prodResp, metResp] = await Promise.all([ProductoService.listar(), VentasService.listarMetodosPago()]);
        setProductos(prodResp);
        setMetodos(metResp);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const addToCart = (id: number) => {
    setCart(prev => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  const removeFromCart = (id: number) => {
    setCart(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleCrearPedido = async () => {
    const detalles = Object.entries(cart)
      .map(([k, v]) => ({ producto: Number(k), cantidad: Number(v) }))
      .filter(d => d.cantidad > 0);

    if (detalles.length === 0) {
      alert("El carrito está vacío.");
      return;
    }
    if (!metodoSeleccionado) {
      alert("Selecciona un método de pago.");
      return;
    }

    const payload: CrearVentaPayload = {
      metodoPago: Number(metodoSeleccionado),
      nrocuotas: nroCuotas,
      detalles,
    };

    try {
      setMensaje(null);
      const resp = await VentasService.crearVenta(payload);
      setMensaje("Pedido creado correctamente.");
      setCart({});
      // si el backend devuelve redirección / checkout, maneja aquí
      console.log("Respuesta creación venta:", resp);
    } catch (err: unknown) {
      console.error(err);
      setMensaje(err instanceof Error ? err.message : String(err));
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <div className="page-header">
          <h1><FaClipboardList style={{ marginRight: 12 }} /> Pedidos</h1>
        </div>
        <p>Cargando productos y métodos de pago...</p>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>
          <FaClipboardList style={{ marginRight: 12, verticalAlign: "middle" }} />
          Pedidos
        </h1>
        <p>Crear venta / pedido</p>
      </div>

      {mensaje && <div style={{ marginBottom: 12, color: mensaje.startsWith("Error") ? "crimson" : "green" }}>{mensaje}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 360px", gap: 16 }}>
        <div>
          <h3>Productos</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {productos.map(p => (
              <div key={p.idProducto} style={{ display: "flex", gap: 12, alignItems: "center", padding: 8, border: "1px solid #eee", borderRadius: 8 }}>
                <img
                  src={ProductoHelpers.obtenerImagenUrl(p)}
                  alt={p.nombre}
                  style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 6 }}
                  onError={e => (e.currentTarget.src = ProductoHelpers.obtenerImagenUrl(null))}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600 }}>{p.nombre}</div>
                  <div style={{ color: "var(--muted)" }}>{ProductoHelpers.formatearPrecio(p.precio)}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <button className="btn" onClick={() => addToCart(p.idProducto)}>Agregar al carrito</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3>Resumen del pedido</h3>
          <div style={{ display: "grid", gap: 12 }}>
            {Object.entries(cart).length === 0 && <div style={{ color: "var(--muted)" }}>El carrito está vacío</div>}
            {Object.entries(cart).map(([id, cantidad]) => {
              const producto = productos.find(p => p.idProducto === Number(id));
              if (!producto) return null;

              return (
                <div key={id} style={{ display: "flex", gap: 12, alignItems: "center", padding: 8, border: "1px solid #eee", borderRadius: 8 }}>
                  <img
                    src={ProductoHelpers.obtenerImagenUrl(producto)}
                    alt={producto.nombre}
                    style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 6 }}
                    onError={e => (e.currentTarget.src = ProductoHelpers.obtenerImagenUrl(null))}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600 }}>{producto.nombre}</div>
                    <div style={{ color: "var(--muted)" }}>{ProductoHelpers.formatearPrecio(producto.precio)}</div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
                    <div style={{ fontWeight: 600 }}>{cantidad}x</div>
                    <button className="btn" onClick={() => removeFromCart(Number(id))} style={{ backgroundColor: "crimson", color: "white" }}>Eliminar</button>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
              <div>Total</div>
              <div>{ProductoHelpers.formatearPrecio(Object.entries(cart).reduce((sum, [id, cantidad]) => {
                const producto = productos.find(p => p.idProducto === Number(id));
                return sum + (producto ? producto.precio * cantidad : 0);
              }, 0))}</div>
            </div>

            <div>
              <label htmlFor="metodoPago" style={{ display: "block", fontWeight: 600, marginBottom: 8 }}>Método de pago</label>
              <select
                id="metodoPago"
                value={metodoSeleccionado}
                onChange={e => setMetodoSeleccionado(Number(e.target.value))}
                style={{ padding: 8, borderRadius: 4, border: "1px solid #ddd", width: "100%" }}
              >
                <option value="">Seleccione un método</option>
                {metodos.map(m => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="nroCuotas" style={{ display: "block", fontWeight: 600, marginBottom: 8 }}>Número de cuotas</label>
              <input
                id="nroCuotas"
                type="number"
                min={1}
                value={nroCuotas}
                onChange={e => setNroCuotas(Math.max(1, Number(e.target.value)))}
                style={{ padding: 8, borderRadius: 4, border: "1px solid #ddd", width: "100%" }}
              />
            </div>

            <button className="btn" onClick={handleCrearPedido} style={{ backgroundColor: "#28a745", color: "white" }}>Crear pedido</button>
          </div>
        </div>
      </div>
    </div>
  );
}

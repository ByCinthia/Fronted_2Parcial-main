import { useEffect, useState } from "react";
import { MdInventory } from "react-icons/md";
import ProductoService, { ProductoHelpers } from "../../../services/producto";
import type { Producto } from "../../../services/producto";

export default function InventarioPage() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [editVariantStock, setEditVariantStock] = useState<Record<number, number>>({});
  const [editProductStock, setEditProductStock] = useState<Record<number, number>>({});
  const [newVariantInputs, setNewVariantInputs] = useState<Record<number, { talla: string; color: string; stock: number }>>({});

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await ProductoService.listar();
      setProductos(data);
    } catch (err: unknown) {
      console.error(err);
      setError((err instanceof Error) ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = async (idProducto: number) => {
    const isOpen = !!expanded[idProducto];
    if (!isOpen) {
      try {
        const variantes = await ProductoService.listarVariantes(idProducto);
        console.debug("variantes cargadas", idProducto, variantes);
        setProductos(prev => prev.map(p => p.idProducto === idProducto ? { ...p, variantes } : p));
      } catch (err) {
        console.warn("No se pudieron cargar variantes:", err);
      }
    }
    setExpanded(prev => ({ ...prev, [idProducto]: !isOpen }));
  };

  const handleUpdateProductStock = async (productoId: number) => {
    const nuevo = editProductStock[productoId];
    if (nuevo === undefined || !Number.isInteger(nuevo)) {
      alert("Ingrese una cantidad válida (entero).");
      return;
    }
    try {
      await ProductoService.actualizarStock(productoId, nuevo);
      await load();
      alert("Stock de producto actualizado.");
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleUpdateVariantStock = async (idVariante: number, productoId: number) => {
    const nuevo = editVariantStock[idVariante];
    if (nuevo === undefined || !Number.isInteger(nuevo)) {
      alert("Ingrese una cantidad válida (entero).");
      return;
    }
    try {
      const varianteActualizada = await ProductoService.actualizarStockVariante(idVariante, nuevo);
      // actualizar estado local sin refetch completo
      setProductos(prev =>
        prev.map(p =>
          p.idProducto === productoId
            ? { ...p, variantes: (p.variantes || []).map(v => (v.idVariante === varianteActualizada.idVariante ? varianteActualizada : v)) }
            : p
        )
      );
      // recalcular stock total desde variantes y sincronizar producto
      const producto = productos.find(p => p.idProducto === productoId);
      const variantes = producto ? (producto.variantes || []).map(v => v.idVariante === varianteActualizada.idVariante ? varianteActualizada : v) : [varianteActualizada];
      const totalDesdeVariantes = variantes.reduce((s, v) => s + (v.stock ?? 0), 0);
      try {
        await ProductoService.actualizarStock(productoId, totalDesdeVariantes);
        setProductos(prev => prev.map(p => p.idProducto === productoId ? { ...p, stock: totalDesdeVariantes } : p));
      } catch (syncErr) {
        console.warn("No se pudo sincronizar stock total del producto:", syncErr);
      }
      alert("Stock de variante actualizado.");
    } catch (err) {
      alert("Error: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleDeleteVariant = async (idVariante: number, productoId: number) => {
    if (!confirm("¿Eliminar variante? Esta acción no se puede deshacer.")) return;
    try {
      await ProductoService.eliminarVariante(idVariante);
      // actualizar estado local: remover variante
      setProductos(prev =>
        prev.map(p =>
          p.idProducto === productoId
            ? { ...p, variantes: (p.variantes ?? []).filter(v => v.idVariante !== idVariante) }
            : p
        )
      );
      // recalcular stock total y sincronizar producto
      const producto = productos.find(p => p.idProducto === productoId);
      const variantes = (producto?.variantes ?? []).filter(v => v.idVariante !== idVariante);
      const total = variantes.reduce((s, v) => s + (v.stock ?? 0), 0);
      try {
        await ProductoService.actualizarStock(productoId, total);
        setProductos(prev => prev.map(p => p.idProducto === productoId ? { ...p, stock: total } : p));
      } catch {
        /* opcional: backend puede recalcular stock automáticamente */
      }
      alert("Variante eliminada.");
    } catch (err) {
      alert("Error al eliminar variante: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const handleAddVariant = async (productoId: number) => {
    const input = newVariantInputs[productoId];
    if (!input || !input.talla || !input.color || !Number.isInteger(input.stock)) {
      alert("Completa talla, color y stock (entero).");
      return;
    }
    try {
      const creada = await ProductoService.crearVariante(productoId, { talla: input.talla, color: input.color, stock: input.stock });
      // actualizar estado local
      setProductos(prev => prev.map(p => p.idProducto === productoId ? { ...p, variantes: [...(p.variantes ?? []), creada] } : p));
      // recalcular stock total desde variantes y actualizar producto si tu backend no lo hace automáticamente
      const producto = productos.find(p => p.idProducto === productoId);
      const variantes = (producto?.variantes ?? []).concat(creada);
      const total = variantes.reduce((s, v) => s + (v.stock ?? 0), 0);
      try { await ProductoService.actualizarStock(productoId, total); setProductos(prev => prev.map(p => p.idProducto === productoId ? { ...p, stock: total } : p)); } catch { /* opcional */ }
      // limpiar inputs y expandir
      setNewVariantInputs(prev => ({ ...prev, [productoId]: { talla: "", color: "", stock: 0 } }));
      setExpanded(prev => ({ ...prev, [productoId]: true }));
      alert("Variante creada.");
    } catch (err) {
      alert("Error al crear variante: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  if (loading) {
    return (
      <main style={{ padding: 24 }}>
        <h2><MdInventory style={{ verticalAlign: "middle", marginRight: 8 }} />Inventario</h2>
        <p>Cargando productos...</p>
      </main>
    );
  }

  return (
    <main style={{ padding: 24 }}>
      <h2><MdInventory style={{ verticalAlign: "middle", marginRight: 8 }} />Inventario</h2>
      {error && <div style={{ color: "crimson", marginBottom: 12 }}>{error}</div>}
      <div style={{ display: "grid", gap: 12 }}>
        {productos.map(prod => (
          <div key={prod.idProducto} className="module-card" style={{ padding: 12 }}>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700 }}>{prod.nombre}</div>
                <div style={{ color: "var(--muted)" }}>{ProductoHelpers.obtenerNombreCategoria(prod)}</div>
                <div style={{ marginTop: 8 }}>
                  {/* Mostrar stock total calculado desde variantes si existen */}
                  <strong>Stock total:</strong>{" "}
                  { (prod.variantes && prod.variantes.length > 0)
                      ? prod.variantes.reduce((s, v) => s + (v.stock ?? 0), 0)
                      : prod.stock
                  }
                </div>
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <img src={ProductoHelpers.obtenerImagenUrl(prod)} alt={prod.nombre} style={{ width: 84, height: 84, objectFit: "cover", borderRadius: 8 }} />
              </div>
            </div>

            {/* Controles: mostrar variantes y editar stock del producto */}
            <div style={{ display: "flex", gap: 8, marginTop: 8, alignItems: "center" }}>
              <button className="btn-secondary" onClick={() => toggleExpand(prod.idProducto)}>
                {expanded[prod.idProducto] ? "Ocultar variantes" : "Mostrar variantes"}
              </button>

              <div style={{ display: "flex", gap: 8, alignItems: "center", marginLeft: "auto" }}>
                <input
                  type="number"
                  value={editProductStock[prod.idProducto] ?? prod.stock ?? 0}
                  onChange={e => setEditProductStock(prev => ({ ...prev, [prod.idProducto]: Number(e.target.value) }))}
                  style={{ width: 90 }}
                />
                <button className="btn-primary" onClick={() => handleUpdateProductStock(prod.idProducto)}>Actualizar stock</button>
              </div>
            </div>

            {expanded[prod.idProducto] && (
               <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px dashed rgba(0,0,0,0.06)" }}>
                 <h4 style={{ margin: "6px 0" }}>Variantes</h4>
                 {(prod.variantes && prod.variantes.length > 0) ? (
                   <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                     {prod.variantes!.map(v => (
                       <li key={v.idVariante ?? `${v.talla}-${v.color}`} style={{ display: "flex", gap: 12, alignItems: "center", padding: "8px 0" }}>
                         <div style={{ minWidth: 160 }}>{v.talla} / {v.color}</div>
                         <div style={{ width: 120 }}>Stock: {v.stock}</div>
                         <input
                           type="number"
                           value={editVariantStock[v.idVariante ?? -1] ?? v.stock}
                           onChange={e => setEditVariantStock(prev => ({ ...prev, [v.idVariante ?? -1]: Number(e.target.value) }))}
                           style={{ width: 90 }}
                         />
                         <button className="btn-primary" onClick={() => handleUpdateVariantStock(v.idVariante ?? 0, prod.idProducto)}>Actualizar variante</button>
+                       <button className="btn-danger" style={{ marginLeft: 8 }} onClick={() => handleDeleteVariant(v.idVariante ?? 0, prod.idProducto)}>Eliminar</button>
                       </li>
                     ))}
                   </ul>
                 ) : (
                   <p className="text-muted">Este producto no tiene variantes.</p>
                 )}

                 <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
                   <input
                     placeholder="Talla"
                     value={newVariantInputs[prod.idProducto]?.talla ?? ""}
                     onChange={e => setNewVariantInputs(prev => ({ ...prev, [prod.idProducto]: { ...(prev[prod.idProducto] ?? { talla: "", color: "", stock: 0 }), talla: e.target.value } }))}
                   />
                   <input
                     placeholder="Color"
                     value={newVariantInputs[prod.idProducto]?.color ?? ""}
                     onChange={e => setNewVariantInputs(prev => ({ ...prev, [prod.idProducto]: { ...(prev[prod.idProducto] ?? { talla: "", color: "", stock: 0 }), color: e.target.value } }))}
                   />
                   <input
                     type="number"
                     placeholder="Stock"
                     value={newVariantInputs[prod.idProducto]?.stock ?? 0}
                     onChange={e => setNewVariantInputs(prev => ({ ...prev, [prod.idProducto]: { ...(prev[prod.idProducto] ?? { talla: "", color: "", stock: 0 }), stock: Number(e.target.value) } }))}
                     style={{ width: 90 }}
                   />
                   <button className="btn-primary" onClick={() => handleAddVariant(prod.idProducto)}>Agregar variante</button>
                 </div>
               </div>
             )}
          </div>
        ))}
      </div>
    </main>
  );
}
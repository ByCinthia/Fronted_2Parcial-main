import { useEffect, useState, useCallback } from "react";
import { UsuarioService, UsuarioHelpers } from "../../../services/usuarios";
import type { Usuario } from "../../../services/usuarios";
import ClienteModal from "./cliente_modal";
import "../../../Styles/modulos.css";
import "../../../Styles/usuarios.css";
import "../../../Styles/clientes.css";

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [showModal, setShowModal] = useState(false);

  // tipos auxiliares seguros (evitan `any`)
  type RoleLike = { nombre?: string };
  type WithRoles = { roles?: Array<RoleLike> };

  // helper: detectar si un usuario tiene rol "cliente" en varias estructuras posibles
  const isClienteUser = useCallback((u: Partial<Usuario>) => {
    const parts: string[] = [];
    if (typeof u.nombre_rol === "string" && u.nombre_rol) parts.push(u.nombre_rol);
    if (u.rol_detalle && typeof (u.rol_detalle as RoleLike).nombre === "string") parts.push((u.rol_detalle as RoleLike).nombre!);
    if (u.rol && typeof (u.rol as RoleLike).nombre === "string") parts.push((u.rol as RoleLike).nombre!);
    // acceso seguro a posibles campos dinámicos sin usar `any`
    const dyn = u as unknown as Record<string, unknown>;
    if (typeof dyn["rolNombre"] === "string") parts.push(String(dyn["rolNombre"]));
    const maybeRoles = (u as unknown as WithRoles).roles;
    if (Array.isArray(maybeRoles)) {
      parts.push(maybeRoles.map(r => String(r.nombre ?? "")).join(" "));
    }
    const cand = parts.filter(Boolean).join(" ").toLowerCase();
    return cand.includes("cliente");
  }, []);

  const cargarClientes = useCallback(async () => {
    try {
      setLoading(true);
      const all = await UsuarioService.listar();
      // normalizar estructura similar a UsuariosPage
      const normalizados = Array.isArray(all)
        ? (all as Usuario[]).map((u) => {
            const nombreRol =
               u.nombre_rol ??
              (u.rol_detalle && typeof (u.rol_detalle as RoleLike).nombre === "string" ? (u.rol_detalle as RoleLike).nombre : undefined) ??
              (u.rol && typeof (u.rol as RoleLike).nombre === "string" ? (u.rol as RoleLike).nombre : undefined) ??
               "Usuario";
             return {
               ...u,
               activo: u.activo !== undefined ? u.activo : true,
               nombre_rol: nombreRol,
             };
           })
         : [];
      const clientesFiltrados = normalizados.filter(u => isClienteUser(u));
      setClientes(clientesFiltrados);
      setError(null);
    } catch (err) {
      console.error(err);
      setError("No se pudo cargar la lista de clientes");
    } finally {
      setLoading(false);
    }
  }, [isClienteUser]);

  useEffect(() => {
    cargarClientes();
  }, [cargarClientes]);

  const handleBuscar = (term: string) => {
    setQ(term);
  };

  const clientesVisibles = clientes.filter((c) => {
    if (!q) return true;
    const t = q.toLowerCase();
    return (
      (c.username || "").toLowerCase().includes(t) ||
      (c.email || "").toLowerCase().includes(t) ||
      (c.nombre || "").toLowerCase().includes(t) ||
      (c.ci || "").toLowerCase().includes(t)
    );
  });

  const handleCrearClick = () => setShowModal(true);

  const onClienteCreado = (u: Usuario) => {
    setShowModal(false);
    setClientes((prev) => [u, ...prev]);
  };

  // acepta Usuario, number o string por compatibilidad con diferentes llamadas
  const handleSeleccionar = (u: Usuario | number | string) => {
    let usuario: Usuario | undefined;
    if (typeof u === "object") {
      usuario = u as Usuario;
    } else {
      const idStr = String(u);
      usuario = clientes.find(c => String(c.idUsuario) === idStr);
    }
    if (!usuario) return;
    window.dispatchEvent(new CustomEvent("admin:clienteSeleccionado", { detail: usuario as unknown }));
    console.log("Cliente seleccionado (admin):", usuario);
  };

  return (
    <div className="usuarios-container">
      <div className="usuarios-header-wrapper">
        <div className="usuarios-header-content">
          <div className="usuarios-header-top">
            <div className="usuarios-title-section">
              <div className="usuarios-title-icon">👥</div>
              <div>
                <h1>Clientes</h1>
                <p className="usuario-id" style={{ marginTop: 6 }}>Gestión y creación de clientes</p>
              </div>
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <button className="btn btn-primary" onClick={handleCrearClick}>Crear cliente</button>
            </div>
          </div>

          <div className="usuarios-stats" style={{ marginTop: 12 }}>
            <div className="usuarios-stat-item">
              <div className="usuarios-stat-value">{clientes.length}</div>
              <div className="usuarios-stat-label">Clientes totales</div>
            </div>
            <div className="usuarios-stat-item">
              <div className="usuarios-stat-value">{clientes.filter(c => c.activo).length}</div>
              <div className="usuarios-stat-label">Activos</div>
            </div>
          </div>

          <div className="usuarios-search-section" style={{ marginTop: 12 }}>
            <div className="usuarios-search-box" style={{ maxWidth: 720 }}>
              <input
                className="usuarios-search-input"
                type="search"
                placeholder="Buscar por nombre, email o CI..."
                value={q}
                onChange={(e) => handleBuscar(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="usuarios-content">
        {loading && <p>Cargando clientes...</p>}
        {error && <p className="form-error">{error}</p>}
        {!loading && !error && clientesVisibles.length === 0 && <div className="empty-state"><div className="empty-state-icon">🧾</div><div className="empty-state-title">No hay clientes</div></div>}

        <div className="usuarios-grid" style={{ marginTop: 20 }}>
          {clientesVisibles.map((c) => (
            <div key={c.idUsuario} className="usuario-card" onDoubleClick={() => handleSeleccionar(c.idUsuario)}>
              <div className="usuario-card-header">
                <div className="usuario-avatar">
                  {UsuarioHelpers.obtenerInicialesUsuario(c)}
                </div>
                <div className="usuario-main-info">
                  <div className="usuario-name">{UsuarioHelpers.obtenerNombre(c)}</div>
                  <div className="usuario-badges">
                    <div className="usuario-badge badge-rol">{c.nombre_rol || c.rol_detalle?.nombre || "Cliente"}</div>
                    <div className={`usuario-badge badge-status ${c.activo ? "" : "inactivo"}`}>{c.activo ? "Activo" : "Inactivo"}</div>
                  </div>
                  <div className="usuario-id">ID: {c.idUsuario}</div>
                </div>
              </div>
              <div className="usuario-card-body">
                <div className="usuario-info-item">
                  <div className="usuario-info-icon">✉️</div>
                  <div className="usuario-info-text">{c.email}</div>
                </div>
                <div className="usuario-info-item">
                  <div className="usuario-info-icon">📞</div>
                  <div className="usuario-info-text">{c.ci ?? "—"}</div>
                </div>
              </div>
              <div className="usuario-card-footer">
                <div className="usuario-date">Creado: {UsuarioHelpers.formatearFecha(c.fecha_creacion)}</div>
                <div className="usuario-actions">
                  <button className="usuario-action-btn" title="Seleccionar" onClick={() => handleSeleccionar(c.idUsuario)}>✓</button>
                  <button className="usuario-action-btn" title="Copiar email" onClick={() => navigator.clipboard?.writeText(String(c.email))}>📋</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showModal && <ClienteModal onClose={() => setShowModal(false)} onCreated={onClienteCreado} />}
    </div>
  );
}

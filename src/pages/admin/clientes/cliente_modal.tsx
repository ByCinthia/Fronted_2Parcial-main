import { useEffect, useState } from "react";
import { apiGet } from "../../../services/api";
import { UsuarioService, UsuarioHelpers } from "../../../services/usuarios";
import type { CrearUsuarioDTO, Usuario } from "../../../services/usuarios";
import { useNavigate, useParams } from "react-router-dom";
import "../../../Styles/modulos.css";
import "../../../Styles/clientes.css";

type FormState = {
  username: string;
  email: string;
  telefono: string;
  idRol?: number | null;
  password: string;
};

type BackendUser = {
  idUsuario?: number;
  username?: string;
  email?: string;
  telefono?: string | null;
  rol?: { idRol?: number; nombre?: string } | null;
};

interface Props {
  onClose: () => void;
  onCreated: (usuario: Usuario) => void;
  defaultRoleId?: number;
}

export default function ClientForm({ onClose, onCreated, defaultRoleId }: Props) {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>({
    username: "",
    email: "",
    telefono: "",
    idRol: null,
    password: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const DEFAULT_ROLE = defaultRoleId ?? (Number(import.meta.env.VITE_CLIENT_ROLE_ID) || 3);

  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoading(true);
      try {
        const data = await apiGet<BackendUser>(`/api/usuarios/${id}/`);
        setForm({
          username: String(data.username ?? ""),
          email: String(data.email ?? ""),
          telefono: data.telefono ?? "",
          idRol: data.rol?.idRol ?? null,
          password: "",
        });
      } catch (err) {
        console.error("Error cargando cliente:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const validar = (): string | null => {
    if (!form.username) return "El username es obligatorio";
    if (!form.email || !UsuarioHelpers.validarEmail(form.email)) return "Email inválido";
    const pw = UsuarioHelpers.validarPassword(form.password ?? "");
    if (!pw.valido) return pw.errores.join(", ");
    return null;
  };

  const handle = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validar();
    if (v) {
      setError(v);
      return;
    }
    setLoading(true);
    try {
      if (id) {
        const payload = {
          username: form.username,
          email: form.email,
          telefono: form.telefono,
          idRol: form.idRol ?? undefined,
          ...(form.password ? { password: form.password } : {}),
        };
        const updated = await UsuarioService.actualizar(Number(id), payload as unknown as CrearUsuarioDTO);
        onCreated(updated);
      } else {
        const payload: CrearUsuarioDTO = {
          username: form.username,
          email: form.email,
          password: form.password || "123456",
          telefono: form.telefono || undefined,
          idRol: DEFAULT_ROLE,
        };
        const created = await UsuarioService.crear(payload);
        onCreated(created);
      }
      navigate(-1);
    } catch (err) {
      console.error(err);
      setError("Error al guardar el cliente");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <h3>{id ? "Editar cliente" : "Nuevo cliente"}</h3>
          <button onClick={onClose} className="btn-close">X</button>
        </header>

        <form className="modal-body" onSubmit={submit}>
          <label>
            Usuario
            <input name="username" value={form.username} onChange={handle} required />
          </label>
          <label>
            Email
            <input name="email" value={form.email} type="email" onChange={handle} />
          </label>
          <label>
            Teléfono
            <input name="telefono" value={form.telefono} onChange={handle} />
          </label>
          <label>
            Contraseña {id ? "(dejar vacío para no cambiar)" : ""}
            <input name="password" value={form.password} type="password" onChange={handle} />
          </label>

          {error && <div className="form-error">{error}</div>}

          <footer className="modal-footer">
            <button type="button" onClick={onClose} className="btn">Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Guardando…" : "Guardar"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
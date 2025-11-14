import { useEffect, useState, useRef } from "react";
import { fetchProductsForReport, generateReport, downloadReport } from "../../../services/reportes";
import { CategoriaService } from "../../../services/categoria";
import { UsuarioService } from "../../../services/usuarios";
import "../../../Styles/modulos.css";
import "../../../Styles/inventory.css";
import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";

type Column = { key: string; label: string; align?: "left" | "right" };

type Product = {
  id?: number | string;
  name?: string;
  nombre?: string;
  description?: string;
  descripcion?: string;
  base_price?: number | string;
  precio?: number | string;
  variants?: unknown[];
  stock?: number | string;
  categoria__nombre?: string;
  categoria?: Record<string, unknown> | string;
  active?: boolean | number | string;
  [k: string]: unknown;
};

type SimpleSpeechRecognition = {
  lang?: string;
  interimResults?: boolean;
  maxAlternatives?: number;
  onresult?: (ev: unknown) => void;
  onend?: () => void;
  onerror?: (e: unknown) => void;
  start: () => void;
  stop: () => void;
};

function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function getNumber(v: unknown): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string") {
    const cleaned = v.replace(/[^\d.-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function computeStock(p: Product): number {
  if (Array.isArray(p.variants) && p.variants.length > 0) {
    return p.variants.reduce((s: number, v) => {
      if (isObject(v)) {
        return s + getNumber(v["stock"] ?? v["cantidad"] ?? 0);
      }
      return s + getNumber((v as unknown));
    }, 0);
  }
  return getNumber(p.stock ?? (p as Record<string, unknown>)["stock"]);
}

function getMinStock(p: Product): number | null {
  const keys = ["min_stock", "minStock", "minimo_stock", "min"];
  for (const k of keys) {
    if (k in p) {
      const val = (p as Record<string, unknown>)[k];
      const n = getNumber(val);
      if (!Number.isNaN(n) && n !== 0) return n;
    }
  }
  return null;
}

export default function ReportesPage() {
  const [loading, setLoading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [columns, setColumns] = useState<Column[]>([]);
  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState<string>("");
  const recognitionRef = useRef<SimpleSpeechRecognition | null>(null);

  // Speech recognition setup (Web Speech API) - access via claves dinámicas sin usar `any`
  useEffect(() => {
    const win = window as unknown as Record<string, unknown>;
    const SpeechRecognitionCtor = (win["SpeechRecognition"] ?? win["webkitSpeechRecognition"]) as
      | { new (): SimpleSpeechRecognition }
      | undefined;
    if (!SpeechRecognitionCtor) return undefined;

    const rec = new SpeechRecognitionCtor();
    rec.lang = "es-ES";
    rec.interimResults = true; // mostrar transcripción parcial
    rec.maxAlternatives = 1;

    rec.onresult = (ev: unknown) => {
      try {
        // event.results es array-like: construir transcript concatenado sin usar any
        const evt = ev as { results?: unknown };
        const resultsVal = evt.results;
        let finalTranscript = "";
        if (resultsVal && typeof (resultsVal as { length?: number }).length === "number") {
          for (let i = 0; i < (resultsVal as { length: number }).length; i += 1) {
            const res = (resultsVal as { [index: number]: unknown })[i] as unknown;
            if (res && typeof (res as { length?: number }).length === "number") {
              const alt = (res as { [index: number]: unknown })[0];
              if (isObject(alt) && typeof (alt as Record<string, unknown>)["transcript"] === "string") {
                finalTranscript += String((alt as Record<string, unknown>)["transcript"]) + " ";
              } else {
                finalTranscript += String(alt ?? "") + " ";
              }
            }
          }
        }
        finalTranscript = finalTranscript.trim();
        if (finalTranscript) {
          setLiveTranscript(finalTranscript);
          setPrompt((p) => (p ? p + " " + finalTranscript : finalTranscript));
        }
      } catch (e) {
        console.error("Speech onresult parse error:", e);
      }
    };

    rec.onend = () => setListening(false);
    rec.onerror = (e: unknown) => { console.error("Speech error:", e); setListening(false); };

    recognitionRef.current = rec;
    return () => {
      try { recognitionRef.current?.stop(); } catch (e) { void e; }
    };
  }, []);

  // al iniciar escucha: solicitar permiso explícito antes de start()
  const startStopListening = async () => {
    const rec = recognitionRef.current;
    if (!rec) return alert("Navegador no soporta reconocimiento de voz.");
    if (listening) { 
      try { rec.stop(); } catch (e) { void e; } 
      setListening(false); 
      return; 
    }

    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (permErr) {
      alert("No se pudo acceder al micrófono. Revisa permisos del navegador.");
      console.error("Mic permission error:", permErr);
      return;
    }

    try { rec.start(); setListening(true); setLiveTranscript(""); } catch (err) { console.error("No se pudo iniciar reconocimiento:", err); setListening(false); }
  };

  async function generateResultsFromPrompt(text: string) {
    const term = text.trim().toLowerCase();
    if (!term) {
      const data = await fetchProductsForReport();
      const itemsData = Array.isArray(data) ? data.map((i) => (isObject(i) ? (i as unknown as Product) : ({} as Product))) : [];
      setResults(itemsData);
      setColumns(inferColumnsFromItems(itemsData, ["id", "name", "description", "base_price", "categoria__nombre", "active"]));
      return;
    }

    console.log("🔍 Procesando consulta:", term);

    if (term.includes("categoria") || term.includes("categoría")) {
      try {
        const cats = await CategoriaService.listar();
        const arr = Array.isArray(cats) ? cats.map((c) => (isObject(c) ? (c as Product) : ({} as Product))) : [];
        setResults(arr);
        setColumns(inferColumnsFromItems(arr, ["id", "name", "description"]));
        return;
      } catch (err) {
        console.warn("No se pudieron cargar categorías, fallback a productos", err);
      }
    }

    // Nueva rama para clientes
    if (term.includes("cliente") || term.includes("clientes") || term.includes("usuario") || term.includes("usuarios")) {
      try {
        const clients = await UsuarioService.listar();
        const arr = Array.isArray(clients) ? clients.map((c) => (isObject(c) ? (c as Product) : ({} as Product))) : [];
        setResults(arr);
        setColumns(inferColumnsFromItems(arr, ["id", "name", "email"]));
        return;
      } catch (err) {
        console.warn("No se pudieron cargar clientes, fallback a productos", err);
      }
    }

    const data = await fetchProductsForReport();
    const itemsData = Array.isArray(data) ? data.map((i) => (isObject(i) ? (i as unknown as Product) : ({} as Product))) : [];

    const filtered = itemsData.filter((p) => {
      const name = String(p.name ?? p.nombre ?? "");
      const cat = String((p.categoria__nombre ?? (isObject(p.categoria) ? (p.categoria as Record<string, unknown>)["nombre"] : p.categoria) ?? ""));
      const desc = String(p.description ?? p.descripcion ?? "");
      const price = getNumber(p.base_price ?? p.precio ?? 0);
      const stock = computeStock(p);
      const min = getMinStock(p) ?? 5;

      if (term.match(/precio\s+(igual\s+(a|=)|es|=)\s*(\d+)/)) {
        const matches = term.match(/precio\s+(igual\s+(a|=)|es|=)\s*(\d+)/);
        const targetPrice = Number(matches?.[3]);
        return price === targetPrice;
      }

      if (term.match(/precio\s+(mayor|>)\s*(que\s*|a\s*)?(\d+)/)) {
        const matches = term.match(/precio\s+(mayor|>)\s*(que\s*|a\s*)?(\d+)/);
        const targetPrice = Number(matches?.[3]);
        return price > targetPrice;
      }

      if (term.match(/precio\s+(menor|<)\s*(que\s*|a\s*)?(\d+)/)) {
        const matches = term.match(/precio\s+(menor|<)\s*(que\s*|a\s*)?(\d+)/);
        const targetPrice = Number(matches?.[3]);
        return price < targetPrice;
      }

      if (term.match(/precio\s+(entre|from)\s*(\d+)\s*(y|to|-|and)\s*(\d+)/)) {
        const matches = term.match(/precio\s+(entre|from)\s*(\d+)\s*(y|to|-|and)\s*(\d+)/);
        const minPrice = Number(matches?.[2]);
        const maxPrice = Number(matches?.[4]);
        return price >= minPrice && price <= maxPrice;
      }

      if (term.includes("agotado") && stock === 0) {
        return true;
      }

      if (term.includes("bajo") && term.includes("stock") && stock > 0 && stock <= min) {
        return true;
      }

      if (name.toLowerCase().includes(term) || cat.toLowerCase().includes(term) || desc.toLowerCase().includes(term)) {
        return true;
      }

      return false;
    });

    console.log(`🔍 Resultados filtrados: ${filtered.length} de ${itemsData.length}`);

    setResults(filtered);
    setColumns(inferColumnsFromItems(filtered.length ? filtered : itemsData, ["id", "name", "description", "base_price", "categoria__nombre", "active"]));
  }

  function inferColumnsFromItems(itemsArr: Product[], preferred: string[]) {
    const keys = new Set<string>();
    for (const it of itemsArr) {
      if (it && isObject(it)) {
        Object.keys(it).forEach((k) => keys.add(k));
      }
    }
    const cols: Column[] = [];
    for (const p of preferred) {
      if (keys.has(p)) {
        cols.push({ key: p, label: humanize(p), align: typeof (itemsArr[0]?.[p]) === "number" ? "right" : "left" });
        keys.delete(p);
      }
    }
    for (const k of Array.from(keys)) {
      cols.push({ key: k, label: humanize(k), align: "left" });
    }
    return cols;
  }

  function humanize(key: string) {
    const fieldMap: Record<string, string> = {
      "id": "ID",
      "name": "Nombre",
      "description": "Descripción",
      "base_price": "Precio Base",
      "categoria__nombre": "Categoría",
      "active": "Activo",
      "created_at": "Fecha Creación",
      "updated_at": "Fecha Actualización",
      "nombre": "Nombre",
      "descripcion": "Descripción",
      "precio": "Precio",
      "categoria": "Categoría",
      "stock": "Stock",
      "min_stock": "Stock Mínimo"
    };

    if (fieldMap[key]) return fieldMap[key];

    return key
      .replace(/_/g, " ")
      .replace(/([A-Z])/g, " $1")
      .replace(/^./, (s) => s.toUpperCase())
      .trim();
  }

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const resp = await generateReport(prompt, { format: "json" });

      let items: Product[] | null = null;

      if (Array.isArray(resp)) {
        items = resp.map((i) => (isObject(i) ? (i as Product) : {} as Product));
      } else if (isObject(resp)) {
        const r = resp as Record<string, unknown>;
        if (Array.isArray(r["items"])) items = (r["items"] as unknown[]).map((i) => (isObject(i) ? (i as Product) : {} as Product));
        else if (Array.isArray(r["data"])) items = (r["data"] as unknown[]).map((i) => (isObject(i) ? (i as Product) : {} as Product));
        else if (Array.isArray(r["rows"])) items = (r["rows"] as unknown[]).map((i) => (isObject(i) ? (i as Product) : {} as Product));
        else if (isObject(r["data"])) {
          const d = r["data"] as Record<string, unknown>;
          if (Array.isArray(d["items"])) items = (d["items"] as unknown[]).map((i) => (isObject(i) ? (i as Product) : {} as Product));
          else if (Array.isArray(d["rows"])) items = (d["rows"] as unknown[]).map((i) => (isObject(i) ? (i as Product) : {} as Product));
          else if (Array.isArray(d["results"])) items = (d["results"] as unknown[]).map((i) => (isObject(i) ? (i as Product) : {} as Product));
          else {
            const keys = Object.keys(d);
            const arrKeys = keys.filter((k) => Array.isArray(d[k]));
            if (arrKeys.length > 0) {
              const len = (d[arrKeys[0]] as unknown[]).length;
              const rows: Product[] = [];
              for (let i = 0; i < len; i++) {
                const rrow: Record<string, unknown> = {};
                for (const k of keys) {
                  const val = d[k];
                  rrow[k] = Array.isArray(val) ? (val as unknown[])[i] : val;
                }
                rows.push(rrow as Product);
              }
              items = rows;
            } else {
              items = [d as Product];
            }
          }
        }
      }

      if (!items) {
        const headersCandidate = isObject(resp) ? (resp as Record<string, unknown>)["headers"] : undefined;
        if (Array.isArray(headersCandidate) && headersCandidate.length > 0) {
          const cols = (headersCandidate as unknown[]).map((h) => {
            if (typeof h === "string") return { key: h, label: humanize(h) };
            if (isObject(h)) {
              const key = String(h["key"] ?? h["field"] ?? h["name"] ?? "");
              const label = String(h["label"] ?? h["title"] ?? humanize(key));
              return { key, label };
            }
            return { key: String(h), label: humanize(String(h)) };
          });
          setColumns(cols as Column[]);
          setResults([]);
          setLoading(false);
          return;
        }
        await generateResultsFromPrompt(prompt);
        setLoading(false);
        return;
      }

      // DEBUG: inspeccionar items parseados (ayuda a ver por qué no aparecen filas)
      console.debug("Reportes: respuesta raw del servidor:", resp);
      console.debug("Reportes: items parseados (count):", Array.isArray(items) ? items.length : 0, items);

      setResults(items);
      const headersCandidate = isObject(resp) ? (resp as Record<string, unknown>)["headers"] : undefined;
      if (Array.isArray(headersCandidate) && headersCandidate.length > 0) {
        const cols = (headersCandidate as unknown[]).map((h) => {
          if (typeof h === "string") return { key: h, label: humanize(h), align: typeof items[0]?.[h] === "number" ? "right" : "left" };
          if (isObject(h)) {
            const key = String(h["key"] ?? h["field"] ?? h["name"] ?? "");
            const label = String(h["label"] ?? h["title"] ?? humanize(key));
            const align = (h["align"] as "left" | "right" | undefined) ?? ((h["type"] === "number") ? "right" : (typeof items[0]?.[key] === "number" ? "right" : "left"));
            return { key, label, align };
          }
          const key = String(h);
          return { key, label: humanize(key) };
        });
        setColumns(cols as Column[]);
      } else {
        setColumns(inferColumnsFromItems(items, ["id", "name", "description", "base_price", "categoria__nombre", "active"]));
      }
    } catch (err: unknown) {
      // err puede ser Error o un objeto con campos adicionales (status, details).
      // Narrow desde unknown sin castear Error a Record<string, unknown>
      let status: number | undefined = undefined;
      let details: unknown = undefined;
      if (typeof err === "object" && err !== null) {
        const rec = err as Record<string, unknown>;
        if ("status" in rec) {
          const s = rec["status"];
          if (typeof s === "number") status = s;
          else if (typeof s === "string" && s.trim() !== "") {
            const n = Number(s);
            if (!Number.isNaN(n)) status = n;
          }
        }
        if ("details" in rec) details = rec["details"];
      }
      const e = err instanceof Error ? err : new Error(String(err));

      if (status === 403) {
        // Mensaje claro para usuario y log de detalles
        alert("No tiene permisos para generar reportes. Inicie sesión con un usuario con permisos.");
        console.warn("Detalles 403 reportes:", details);
        // fallback cliente
        await generateResultsFromPrompt(prompt);
      } else {
        console.warn("Server report generation failed, falling back to client-side", e);
        await generateResultsFromPrompt(prompt);
      }
    } finally {
      setLoading(false);
    }
  };

  const exportPDF = async () => {
    try {
      const { file, filename } = await downloadReport(prompt, "pdf");
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error exporting PDF:", err);
      const doc = new jsPDF({ orientation: "landscape" });
      doc.setFontSize(14);
      doc.text("Reporte - " + (prompt || "Reporte"), 14, 16);
      doc.setFontSize(11);
      let y = 24;
      const pageWidth = 280;
      const colCount = Math.max(columns.length, 1);
      const colWidth = Math.floor(pageWidth / colCount) - 6;
      columns.forEach((c, i) => {
        doc.text(String(c.label), 14 + i * (colWidth + 6), y);
      });
      y += 8;
      for (const row of results) {
        if (y > 180) {
          doc.addPage();
          y = 16;
        }
        columns.forEach((c, i) => {
          const val = formatCell((row as Record<string, unknown>)[c.key]);
          doc.text(String(val ?? ""), 14 + i * (colWidth + 6), y);
        });
        y += 6;
      }
      doc.save(`reporte_${Date.now()}.pdf`);
    }
  };

  function formatCell(value: unknown): string {
    // Normalizar valores nulos/indefinidos a cadena vacía (fácil de comprobar desde el render)
    if (value === null || value === undefined) return "";

    // booleanos
    if (typeof value === "boolean") {
      return value ? "Sí" : "No";
    }
    if (typeof value === "number") {
      return Number.isFinite(value) ? value.toLocaleString() : String(value);
    }
    if (typeof value === "string") {
      if (value.includes("T") && value.includes("Z")) {
        try {
          return new Date(value).toLocaleDateString();
        } catch {
          return value;
        }
      }
      return value;
    }
    if (Array.isArray(value)) {
      return value.map((v) => formatCell(v)).join(", ");
    }
    if (isObject(value)) {
      const v = value as Record<string, unknown>;
      if (v["nombre"]) return String(v["nombre"]);
      if (v["name"]) return String(v["name"]);
      if (v["id"]) return String(v["id"]);
      try {
        return JSON.stringify(v);
      } catch {
        return String(v);
      }
    }
    return String(value);
  }

  const exportExcel = async () => {
    try {
      const { file, filename } = await downloadReport(prompt, "excel");
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Error exporting Excel:", err);
      const wsData = results.map((r) => {
        const obj: Record<string, unknown> = {};
        for (const c of columns) {
          obj[c.label] = formatCell((r as Record<string, unknown>)[c.key]);
        }
        return obj;
      });
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(wsData);
      XLSX.utils.book_append_sheet(wb, ws, "Reporte");
      const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      const blob = new Blob([wbout], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `reporte_${Date.now()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <section className="module-root">
      <header className="module-header">
        <h2>Reportes</h2>
        <div className="module-actions">
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button className="btn-primary" onClick={handleGenerate}>Generar</button>
            <button className="btn-ghost" onClick={exportPDF}>Exportar PDF</button>
            <button className="btn-ghost" onClick={exportExcel}>Exportar Excel</button>
          </div>
        </div>
      </header>

      <div className="module-list compact">
        {/* Card de dictado: ocupa toda la fila y aparece encima del card de resultados */}
        <div className="module-card module-card-voice" style={{ gridColumn: "1 / -1" }}>
          <header style={{ marginBottom: 10 }}>
            <h3>Dictado por voz</h3>
          </header>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button
              className="btn-action"
              onClick={startStopListening}
              aria-pressed={listening}
              aria-label="Iniciar o detener dictado por voz"
            >
              {listening ? "Detener dictado" : "Iniciar dictado"}
            </button>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe el reporte que quieres (ej: 'mostrar productos bajo stock' o 'categoria vestidos')"
              style={{ width: "100%", height: 80 }}
              aria-label="Prompt de reporte"
            />
          </div>
        </div>

        <div className="module-card" style={{ gridColumn: "1 / -1" }}>
           {/* Transcripción en vivo */}
           {listening && (
             <div style={{ padding: 8, marginBottom: 10, background: "#fff3cd", border: "1px solid #ffeeba" }}>
               <strong>Escuchando:</strong> {liveTranscript || "..." }
             </div>
           )}
          <h3>Resultados ({results.length})</h3>

          {loading ? (
            <p>Cargando…</p>
          ) : (
            <table className="inventory-table">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th
                      key={c.key}
                      style={{ textAlign: c.align === "right" ? "right" : "left" }}
                    >
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {results.length === 0 ? (
                  <tr>
                    <td colSpan={Math.max(columns.length, 1)} style={{ padding: 16, textAlign: "center", color: "#666" }}>
                      No se encontraron filas para mostrar
                    </td>
                  </tr>
                ) : (
                  results.map((row, i) => (
                    <tr key={i}>
                      {columns.map((c) => (
                        <td
                          key={c.key}
                          style={{
                            textAlign: c.align === "right" ? "right" : "left",
                            color: "#000",
                            backgroundColor: i % 2 === 0 ? "#fff" : "#f8f9fa",
                            padding: "8px",
                            border: "1px solid #ddd",
                          }}
                        >
                          {(() => {
                            const raw = (row as Record<string, unknown>)[c.key];
                            const text = formatCell(raw);
                            return text !== "" ? text : `[${c.key}: ${JSON.stringify(raw)}]`;
                          })()}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
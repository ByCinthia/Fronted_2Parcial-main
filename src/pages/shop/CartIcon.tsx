import { useState } from "react";
import { useCart } from "../../context/CartContext";
import "./shop.css";

export default function CartIcon() {
  const { items, removeItem, total } = useCart();
  const [open, setOpen] = useState(false);
  const count = items.reduce((s, it) => s + (it.quantity ?? 0), 0);

  return (
    <>
      <button
        className="cart-icon"
        aria-label="Ver carrito"
        onClick={e => {
          e.stopPropagation();
          setOpen(true);
        }}
        style={{ background: "none", border: "none", cursor: "pointer" }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path d="M3 3h2l1.5 9h11l1.5-6H7" stroke="#5a1b2a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="10" cy="20" r="1.6" fill="#5a1b2a"/>
          <circle cx="18" cy="20" r="1.6" fill="#5a1b2a"/>
        </svg>
        {count > 0 && <span className="cart-badge" aria-hidden>{count}</span>}
      </button>
      {open && (
        <div className="cart-modal-backdrop" onClick={() => setOpen(false)}>
          <div className="cart-modal" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setOpen(false)}>×</button>
            <h3>Carrito</h3>
            {items.length === 0 ? (
              <p>Tu carrito está vacío.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0 }}>
                {items.map(it => (
                  <li key={it.variant_id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                    <img src={it.image_url || "https://via.placeholder.com/60"} alt={it.product_name} style={{ width: 48, height: 48, objectFit: "cover", borderRadius: 6 }} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>{it.product_name}</div>
                      <div>Cant: {it.quantity}</div>
                      <div>${(it.price * it.quantity).toFixed(2)}</div>
                    </div>
                    <button onClick={() => removeItem(it.variant_id)} style={{ background: "none", border: "none", color: "#a00", cursor: "pointer" }}>Eliminar</button>
                  </li>
                ))}
              </ul>
            )}
            <div style={{ marginTop: 12, fontWeight: 600 }}>
              Total: ${total.toFixed(2)}
            </div>
            <button
              className="btn-primary"
              style={{ marginTop: 16, width: "100%" }}
              onClick={() => {
                setOpen(false);
                // Aquí podrías navegar a la página de checkout si quieres
              }}
              disabled={items.length === 0}
            >
              Ir a pagar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
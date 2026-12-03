import { useEffect, useState } from "react";
import { useCart } from "../context/CartContext";
import { CONFIG } from "../config";
import { getSupabase, supabaseConfigured } from "../lib/supabase";
export default function CartDrawer({ open, onClose }) {
  const { cart, removeItem, setQty, total } = useCart();
  const [orderMessage, setOrderMessage] = useState("");
  const [ordering, setOrdering] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);
  if (!open) return null;
  const lines = cart
    .map((item) => `${item.name} — ${item.qty} даана`)
    .join("\n");
  const url = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(`Саламатсызбы! ${CONFIG.storeName} дүкөнүнөн заказ:\n${lines}\nЖалпы: ${total.toLocaleString("ky-KG")} сом`)}`;
  async function placeOrder() {
    const popup = window.open("about:blank", "_blank");
    setOrdering(true); setOrderMessage("");
    if (supabaseConfigured) {
      const { error } = await getSupabase().rpc("create_order", {
        order_items: cart.map(({ id, qty }) => ({ product_id: id, quantity: qty })),
      });
      if (error) {
        setOrderMessage("Supabase заказды каттай алган жок. WhatsApp заказ тексти ачылат.");
      }
    }
    if (popup) popup.location.href = url;
    else window.location.href = url;
    setOrdering(false);
  }
  return (
    <div
      className="drawer-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Себет"
      >
        <div className="drawer-heading">
          <div>
            <span className="eyebrow">Тандалган буюмдар</span>
            <h2>Себетиңиз</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Жабуу">
            ×
          </button>
        </div>
        <div className="drawer-items">
          {cart.length ? (
            cart.map((item) => (
              <div className="cart-item" key={item.id}>
                <img src={item.image} alt="" />
                <div className="cart-item-info">
                  <strong>{item.name}</strong>
                  <span>{item.price.toLocaleString("ky-KG")} сом</span>
                  <div className="quantity">
                    <button
                      onClick={() => setQty(item.id, item.qty - 1)}
                      aria-label="Санын азайтуу"
                    >
                      −
                    </button>
                    <span>{item.qty}</span>
                    <button
                      onClick={() => setQty(item.id, item.qty + 1)}
                      aria-label="Санын көбөйтүү"
                    >
                      +
                    </button>
                  </div>
                </div>
                <button
                  className="remove-item"
                  onClick={() => removeItem(item.id)}
                  aria-label={`${item.name} алып салуу`}
                >
                  Өчүрүү
                </button>
              </div>
            ))
          ) : (
            <p className="empty-cart">
              Себетиңиз азырынча бош. Каталогдон жаккан буюмду тандаңыз.
            </p>
          )}
        </div>
        <div className="drawer-footer">
          <div className="total-row">
            <span>Жалпы сумма</span>
            <strong>{total.toLocaleString("ky-KG")} сом</strong>
          </div>
          {cart.length > 0 && (
            <button className="button button-primary button-full" onClick={placeOrder} disabled={ordering}>
              {ordering ? "Заказ катталууда…" : "WhatsApp аркылуу заказ"}
            </button>
          )}
          {orderMessage && <p className="admin-message error" role="alert">{orderMessage}</p>}
        </div>
      </aside>
    </div>
  );
}

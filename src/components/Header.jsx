import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { CONFIG } from "../config";

const links = [
  ["/", "Башкы бет"],
  ["/catalog", "Каталог"],
  ["/about", "Биз жөнүндө"],
];
export default function Header({ cartCount, onToggleCart }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="logo">
          {CONFIG.storeName}
          <span>♡</span>
        </Link>
        <nav
          className={open ? "main-nav open" : "main-nav"}
          aria-label="Негизги меню"
        >
          {links.map(([to, label]) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setOpen(false)}
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="header-actions">
          <button
            className="cart-button"
            onClick={onToggleCart}
            aria-label={`Корзина, ${cartCount} товар`}
          >
            Себет <span>{cartCount}</span>
          </button>
          <button
            className="menu-button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-label="Менюну ачуу"
          >
            ☰
          </button>
        </div>
      </div>
    </header>
  );
}

import { Link } from "react-router-dom";
import { CONFIG } from "../config";
export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link to="/" className="logo">
            {CONFIG.storeName}
            <span>♡</span>
          </Link>
          <p>Бөбөктөр үчүн жылуу камкордук менен тандалган товарлар.</p>
        </div>
        <div>
          <h3>Бөлүмдөр</h3>
          <Link to="/catalog">Каталог</Link>
          <Link to="/about">Биз жөнүндө</Link>
        </div>
        <div>
          <h3>Байланыш</h3>
          <p>{CONFIG.address}</p>
          <a href={`tel:${CONFIG.phone.replaceAll(" ", "")}`}>{CONFIG.phone}</a>
          <a href={`https://wa.me/${CONFIG.whatsapp}`}>
            WhatsApp аркылуу жазыңыз
          </a>
        </div>
      </div>
      <div className="container footer-bottom">
        © {new Date().getFullYear()} {CONFIG.storeName}. Бардык укуктар
        корголгон.
      </div>
    </footer>
  );
}

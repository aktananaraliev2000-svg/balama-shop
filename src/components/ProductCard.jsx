import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { CURRENCY_SYMBOL } from "../config";
export default function ProductCard({ product }) {
  const { addItem } = useCart();
  return (
    <article className="product-card">
      <Link className="product-image" to={`/product/${product.id}`}>
        <span className="badge">
          {product.categoryName || "Балдар үчүн"}
        </span>
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          decoding="async"
        />
      </Link>
      <div className="product-card-body">
        <span className="eyebrow">
          {product.categoryName}
        </span>
        <Link className="product-title" to={`/product/${product.id}`}>
          {product.name}
        </Link>
        <div className="card-bottom">
          <strong>
            {product.old_price > 0 && <del className="old-price">{product.old_price.toLocaleString("ky-KG")} сом</del>}
            {product.price.toLocaleString("ky-KG")} {CURRENCY_SYMBOL}
          </strong>
          {product.in_stock === false ? (
            <span className="stock-status">Түгөндү</span>
          ) : (
            <button className="small-add" onClick={() => addItem(product)}>
              Кошуу +
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CONFIG, CURRENCY_SYMBOL } from "../config";
import { useCart } from "../context/CartContext";
import ProductGallery from "../components/ProductGallery";
import ProductCard from "../components/ProductCard";
import NotFound from "./NotFound";
import { useStoreData } from "../lib/useStoreData";
export default function ProductPage() {
  const { id } = useParams();
  const { products, loading, error } = useStoreData();
  const product = products.find((item) => item.id === id);
  const { addItem } = useCart();
  const [qty, setQty] = useState(1);
  useEffect(() => {
    if (product) document.title = `${product.name} | Балама дүкөнү`;
  }, [product]);
  if (loading) return <section className="container section"><p className="loading-message">Товар жүктөлүүдө…</p></section>;
  if (error) return <section className="container section"><p className="store-message" role="alert">{error}</p></section>;
  if (!product) return <NotFound />;
  const related = products.filter(
    (item) => item.category === product.category && item.id !== id,
  ).slice(0, 4);
  const order = `Саламатсызбы! ${product.name} товарынан ${qty} даана заказ кылгым келет. Баасы: ${product.price.toLocaleString("ky-KG")} сом.`;
  const whatsapp = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(order)}`;
  return (
    <>
      <section className="product-detail container">
        <div className="breadcrumbs">
          <Link to="/">Башкы бет</Link>
          <span>/</span>
          <Link to="/catalog">Каталог</Link>
          <span>/</span>
          <span>{product.name}</span>
        </div>
        <div className="detail-grid">
          <ProductGallery
            images={product.images.length ? product.images : [product.image]}
            name={product.name}
          />
          <div className="detail-info">
            <span className="eyebrow">
              {product.categoryName}
            </span>
            <h1>{product.name}</h1>
            <strong className="detail-price">
              {product.old_price > 0 && <del className="old-price">{product.old_price.toLocaleString("ky-KG")} сом</del>}
              {product.price.toLocaleString("ky-KG")}{" "}
              <small>{CURRENCY_SYMBOL}</small>
            </strong>
            {product.in_stock === false && <p className="stock-status detail-stock">Түгөндү</p>}
            <p className="detail-description">{product.desc}</p>
            <h2>Өзгөчөлүктөрү</h2>
            <ul className="feature-list">
              {product.features.map((feature) => (
                <li key={feature}>
                  <span>✓</span>
                  {feature}
                </li>
              ))}
            </ul>
            <h2>Мүнөздөмөлөрү</h2>
            <dl className="spec-list">
              {Object.entries({
                ...product.specs,
              }).map(([key, value]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{typeof value === "object" ? JSON.stringify(value) : value}</dd>
                </div>
              ))}
            </dl>
            {product.in_stock !== false && <div className="detail-actions">
              <div className="quantity">
                <button
                  onClick={() => setQty(Math.max(1, qty - 1))}
                  aria-label="Санын азайтуу"
                >
                  −
                </button>
                <span>{qty}</span>
                <button
                  onClick={() => setQty(qty + 1)}
                  aria-label="Санын көбөйтүү"
                >
                  +
                </button>
              </div>
              <button
                className="button button-primary"
                onClick={() => addItem(product, qty)}
              >
                Себетке кошуу
              </button>
            </div>}
            {product.in_stock !== false && <a
              className="button button-whatsapp"
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp аркылуу заказ берүү ↗
            </a>}
          </div>
        </div>
      </section>
      <section className="section container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Сизге дагы жагышы мүмкүн</span>
            <h2>Окшош товарлар</h2>
          </div>
        </div>
        <div className="product-grid">
          {related.map((item) => (
            <ProductCard key={item.id} product={item} />
          ))}
        </div>
      </section>
    </>
  );
}

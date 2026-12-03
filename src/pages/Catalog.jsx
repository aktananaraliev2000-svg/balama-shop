import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useStoreData } from "../lib/useStoreData";
export default function Catalog() {
  const [params] = useSearchParams();
  const [category, setCategory] = useState(params.get("cat") || "all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("");
  const { products: allProducts, categories, loading, error } = useStoreData();
  const products = useMemo(() => {
    let found = allProducts.filter(
      (p) =>
        (category === "all" || p.category === category) &&
        `${p.name} ${p.desc} ${p.categoryName}`
          .toLocaleLowerCase("ky")
          .includes(query.toLocaleLowerCase("ky")),
    );
    if (sort)
      found = [...found].sort((a, b) =>
        sort === "asc" ? a.price - b.price : b.price - a.price,
      );
    return found;
  }, [allProducts, category, query, sort]);
  return (
    <section className="catalog-page container section">
      <div className="page-heading">
        <span className="eyebrow">Биздин товарлар</span>
        <h1>Кичинекейлер үчүн каталог</h1>
        <p>Үй-бүлөңүзгө ылайыктуу буюмду тандаңыз.</p>
      </div>
      <div className="catalog-controls">
        <div className="filters" aria-label="Категория боюнча чыпкалоо">
          {[{ slug: "all", name: "Баары" }, ...categories].map(({ slug, name }) => (
            <button
              className={category === slug ? "filter active" : "filter"}
              key={slug}
              onClick={() => setCategory(slug)}
              aria-pressed={category === slug}
            >
              {name}
            </button>
          ))}
        </div>
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Товар издөө"
            aria-label="Товар издөө"
          />
        </label>
        <label className="sort-field">
          Иреттөө{" "}
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="">Баштапкы</option>
            <option value="asc">Баасы: арзандан</option>
            <option value="desc">Баасы: кымбаттан</option>
          </select>
        </label>
      </div>
      {error && <p className="store-message" role="alert">{error}</p>}
      {loading ? <p className="loading-message">Товарлар жүктөлүүдө…</p> : null}
      <p className="result-count">{products.length} товар</p>
      {loading ? null : products.length ? (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="no-results">
          Издөөңүзгө ылайык товар табылган жок. Башка сөз менен издеп көрүңүз.
        </div>
      )}
    </section>
  );
}

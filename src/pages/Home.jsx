import { Link } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { useStoreData } from "../lib/useStoreData";
export default function Home() {
  const { products, categories, loading, error } = useStoreData();
  const featuredProducts = products.filter((product) => product.featured);
  const homeProducts = [
    ...featuredProducts,
    ...products.filter((product) => !product.featured),
  ].slice(0, 6);
  return (
    <>
      <section className="hero container">
        <div className="hero-copy">
          <span className="eyebrow">Бөбөктөргө сүйүү менен</span>
          <h1>
            Кичинекей кадамдарга <em>чоң камкордук</em>
          </h1>
          <p>
            Үй-бүлөңүздүн күнүмдүк кубанычына жараша тандалган коляскалар жана
            балдар велосипеддери.
          </p>
          <Link className="button button-primary" to="/catalog">
            Каталогду көрүү <span>↗</span>
          </Link>
          <div className="hero-note">
            <span>✳</span> Ар бир үй-бүлөгө жылуу тандоо
          </div>
        </div>
        <div className="hero-art">
          <div className="hero-orbit"></div>
          <img
            className="hero-stroller"
            src="/images/product-03.jpeg"
            alt="Жумшак түстөгү балдар коляскасы"
          />
          <img
            className="hero-bike"
            src="/images/product-10.jpeg"
            alt="Балдар велосипеди"
          />
          <span className="hero-sparkle sparkle-one">✳</span>
          <span className="hero-sparkle sparkle-two">✳</span>
          <div className="art-caption">Биринчи сейилдериңизге</div>
        </div>
      </section>
      <section className="benefits container" aria-label="Биздин артыкчылыктар">
        <div>
          <span>♡</span>
          <div>
            <strong>Камкор тандоо</strong>
            <small>Ар бир куракка ылайык</small>
          </div>
        </div>
        <div>
          <span>✳</span>
          <div>
            <strong>Ишенимдүү сапат</strong>
            <small>Күн сайын колдонууга</small>
          </div>
        </div>
        <div>
          <span>⌂</span>
          <div>
            <strong>Ыңгайлуу жеткирүү</strong>
            <small>Бишкек боюнча</small>
          </div>
        </div>
      </section>
      <section className="section container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Үй-бүлөлөр тандаган</span>
            <h2>Сүйүктүү товарлар</h2>
          </div>
          <Link to="/catalog" className="text-link">
            Баарын көрүү ↗
          </Link>
        </div>
        <div className="product-grid">
          {error && (
            <p className="store-message" role="alert">
              {error}
            </p>
          )}
          {loading && <p className="loading-message">Товарлар жүктөлүүдө…</p>}
          {homeProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>
      <section className="category-section container">
        <div className="section-heading">
          <div>
            <span className="eyebrow">Кичинекей кубанычтар</span>
            <h2>Сейилге даярсызбы?</h2>
          </div>
        </div>
        {error && (
          <p className="store-message" role="alert">
            {error}
          </p>
        )}
        <div className="category-grid">
          {categories.map((category, index) => {
            const image = products.find(
              (product) => product.category_id === category.id,
            )?.image;
            return (
              <Link
                key={category.id}
                to={`/catalog?cat=${encodeURIComponent(category.slug)}`}
                className={`category-tile ${index % 2 ? "bike-tile" : "stroller-tile"}`}
              >
                <div>
                  <span className="eyebrow">Кичинекей кубанычтар</span>
                  <h3>{category.name}</h3>
                  <span className="tile-link">Тандоо ↗</span>
                </div>
                {image && (
                  <img src={image} alt={category.name} loading="lazy" />
                )}
              </Link>
            );
          })}
        </div>
      </section>
      <section className="why-section">
        <div className="container why-inner">
          <div>
            <span className="eyebrow">Биздин убада</span>
            <h2>Балаңыздын ар бир кадамына жанаша</h2>
            <p>
              Бөбөктөр үчүн буюм тандоо — ишенимге негизделген чечим. Биз ар бир
              үй-бүлөгө түшүнүктүү кеңеш, кылдат тейлөө жана жылуу мамиле
              сунуштайбыз.
            </p>
            <Link to="/about" className="text-link">
              Биз жөнүндө көбүрөөк ↗
            </Link>
          </div>
          <div className="why-points">
            <div>
              <b>01</b>
              <span>
                <strong>Үй-бүлөгө көңүл бурабыз</strong>
                <small>
                  Сиздин муктаждыкка жараша тандоого жардам беребиз.
                </small>
              </span>
            </div>
            <div>
              <b>02</b>
              <span>
                <strong>Ачык маалымат беребиз</strong>
                <small>Баалар жана товарлар тууралуу так айтып беребиз.</small>
              </span>
            </div>
            <div>
              <b>03</b>
              <span>
                <strong>Жакын байланыштабыз</strong>
                <small>Сурооңуз болсо, бизге WhatsAppтан жазыңыз.</small>
              </span>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

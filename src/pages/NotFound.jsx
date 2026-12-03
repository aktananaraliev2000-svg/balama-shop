import { Link } from "react-router-dom";
export default function NotFound() {
  return (
    <section className="not-found container">
      <span className="eyebrow">Барак табылган жок</span>
      <h1>404</h1>
      <p>Бул даректе барак жок окшойт.</p>
      <Link to="/" className="button button-primary">
        Башкы бетке кайтуу
      </Link>
    </section>
  );
}

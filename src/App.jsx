import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import { CartProvider, useCart } from './context/CartContext';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductPage from './pages/ProductPage';
import About from './pages/About';
import NotFound from './pages/NotFound';
import AdminApp from './pages/admin/AdminApp';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => window.scrollTo(0, 0), [pathname]);
  return null;
}

function StoreLayout() {
  const [cartOpen, setCartOpen] = useState(false);
  const { itemCount } = useCart();
  return <>
    <ScrollToTop />
    <Header cartCount={itemCount} onToggleCart={() => setCartOpen((open) => !open)} />
    <main><Routes>
      <Route path="/" element={<Home />} />
      <Route path="/catalog" element={<Catalog />} />
      <Route path="/product/:id" element={<ProductPage />} />
      <Route path="/about" element={<About />} />
      <Route path="*" element={<NotFound />} />
    </Routes></main>
    <Footer />
    <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
  </>;
}

function AdminMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const admin = pathname.startsWith("/admin");
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    if (admin) {
      robots.content = "noindex, nofollow";
      document.title = "Администратор | Балама дүкөнү";
    } else {
      robots.remove();
      document.title = "Балама дүкөнү — бөбөктөргө камкордук";
    }
  }, [pathname]);
  return null;
}

export default function App() {
  return <CartProvider><BrowserRouter>
    <AdminMeta />
    <Routes>
      <Route path="/admin/*" element={<AdminApp />} />
      <Route path="*" element={<StoreLayout />} />
    </Routes>
  </BrowserRouter></CartProvider>;
}

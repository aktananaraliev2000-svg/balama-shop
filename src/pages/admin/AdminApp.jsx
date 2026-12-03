import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { getSupabase, supabaseConfigured } from "../../lib/supabase";
import AdminDashboard from "./AdminDashboard";
import AdminLogin from "./AdminLogin";
import AdminPasswordReset from "./AdminPasswordReset";

function AdminGuard({ session, isAdmin, checking }) {
  if (checking) return <main className="admin-shell"><p>Текшерилүүдө…</p></main>;
  if (!session) return <Navigate to="/admin/login" replace />;
  if (!isAdmin) {
    return (
      <main className="admin-shell">
        <div className="admin-panel">
          <h1>Администраторго уруксат жок</h1>
          <p>Бул аккаунт администраторлордун тизмесинде жок.</p>
          <button className="button button-primary" onClick={() => getSupabase().auth.signOut()}>
            Чыгуу
          </button>
        </div>
      </main>
    );
  }
  return <AdminDashboard session={session} />;
}

export default function AdminApp() {
  const [session, setSession] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!supabaseConfigured) {
      setChecking(false);
      return undefined;
    }

    const client = getSupabase();
    let active = true;
    const verify = async (nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setIsAdmin(false);
        setChecking(false);
        return;
      }
      setChecking(true);
      const { data, error } = await client.rpc("is_admin");
      if (!active) return;
      setIsAdmin(!error && data === true);
      setChecking(false);
    };

    client.auth.getSession().then(({ data, error }) => {
      if (error) {
        setChecking(false);
        return;
      }
      verify(data.session);
    });
    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      verify(nextSession);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  if (!supabaseConfigured) {
    return (
      <main className="admin-shell">
        <div className="admin-panel">
          <h1>Supabase жөндөөлөрү керек</h1>
          <p>.env файлына VITE_SUPABASE_URL жана VITE_SUPABASE_ANON_KEY маанилерин кошуп, сайтты кайра иштетиңиз.</p>
        </div>
      </main>
    );
  }

  return (
    <Routes>
      <Route
        path="login"
        element={session && isAdmin ? <Navigate to="/admin" replace /> : <AdminLogin onLogin={() => navigate("/admin", { replace: true })} />}
      />
      <Route path="reset-password" element={<AdminPasswordReset />} />
      <Route index element={<AdminGuard session={session} isAdmin={isAdmin} checking={checking} />} />
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

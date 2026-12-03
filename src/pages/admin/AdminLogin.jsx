import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { getSupabase } from "../../lib/supabase";

export default function AdminLogin({ onLogin }) {
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");

  useEffect(() => {
    if (location.state?.passwordUpdated) {
      setMessage("Сырсөз жаңыртылды. Жаңы сырсөз менен кириңиз.");
      setMessageType("success");
    }
  }, [location.state]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setMessageType("error");
    const { data, error } = await getSupabase().auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      setMessage(`Кирүү ишке ашкан жок: ${error.message}`);
    } else {
      const { data: allowed, error: roleError } =
        await getSupabase().rpc("is_admin");
      if (roleError || allowed !== true) {
        await getSupabase().auth.signOut();
        setMessage("Бул аккаунт администраторлордун тизмесинде жок.");
      } else if (data.session) {
        onLogin();
      }
    }
    setBusy(false);
  }

  async function requestReset() {
    if (!email.trim()) {
      setMessage(
        "Сырсөздү калыбына келтирүү үчүн электрондук почтаңызды жазыңыз.",
      );
      setMessageType("error");
      return;
    }
    setBusy(true);
    setMessageType("error");
    setMessage("");
    const { error } = await getSupabase().auth.resetPasswordForEmail(
      email.trim(),
      {
        redirectTo: `${window.location.origin}/admin/reset-password`,
      },
    );
    setMessage(
      error
        ? `Калыбына келтирүү катын жөнөтүү мүмкүн болгон жок: ${error.message}`
        : "Эгер бул дарек катталган болсо, сырсөздү калыбына келтирүү шилтемеси почтаңызга жөнөтүлдү.",
    );
    setMessageType(error ? "error" : "success");
    setBusy(false);
  }

  return (
    <main className="admin-shell">
      <section className="admin-panel admin-login">
        <Link className="logo" to="/">
          Балама дүкөнү <span>♡</span>
        </Link>
        <span className="eyebrow">Дүкөн ээлери үчүн</span>
        <h1>Администраторго кирүү</h1>
        <form className="admin-form" onSubmit={submit}>
          <label>
            Электрондук почта
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Сырсөз
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {message && (
            <p
              className={`admin-message ${messageType}`}
              role={messageType === "error" ? "alert" : "status"}
            >
              {message}
            </p>
          )}
          <button className="button button-primary" disabled={busy}>
            {busy ? "Күтүңүз…" : "Кирүү"}
          </button>
          <button
            className="text-link password-reset-link"
            type="button"
            disabled={busy}
            onClick={requestReset}
          >
            Сырсөздү унуттуңузбу?
          </button>
        </form>
        <Link className="text-link" to="/">
          Дүкөнгө кайтуу
        </Link>
      </section>
    </main>
  );
}

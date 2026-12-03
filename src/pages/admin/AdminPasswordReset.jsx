import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getSupabase } from "../../lib/supabase";

export default function AdminPasswordReset() {
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    getSupabase().auth.getSession().then(({ data }) => {
      if (active) setReady(Boolean(data.session));
    });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (password.length < 8) return setMessage("Сырсөз кеминде 8 белгиден турушу керек.");
    if (password !== confirmPassword) return setMessage("Сырсөздөр дал келген жок.");
    setBusy(true);
    setMessage("");
    const { error } = await getSupabase().auth.updateUser({ password });
    if (error) {
      setMessage(`Сырсөз өзгөргөн жок: ${error.message}`);
      setBusy(false);
      return;
    }
    await getSupabase().auth.signOut();
    navigate("/admin/login", { replace: true, state: { passwordUpdated: true } });
  }

  return <main className="admin-shell"><section className="admin-panel admin-login">
    <Link className="logo" to="/">Балама дүкөнү <span>♡</span></Link>
    <span className="eyebrow">Аккаунтту калыбына келтирүү</span>
    <h1>Жаңы сырсөз коюу</h1>
    {!ready ? <p>Калыбына келтирүү шилтемесин почтаңыздан ачып, бул баракка кайра келиңиз.</p> : <form className="admin-form" onSubmit={submit}>
      <label>Жаңы сырсөз<input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
      <label>Сырсөздү кайталаңыз<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
      {message && <p className="admin-message error" role="alert">{message}</p>}
      <button className="button button-primary" disabled={busy}>{busy ? "Сакталууда…" : "Сырсөздү сактоо"}</button>
    </form>}
    <Link className="text-link" to="/admin/login">Кирүү барагына кайтуу</Link>
  </section></main>;
}

import { useState } from "react";
import { getSupabase } from "../../lib/supabase";

export default function AdminAccountSettings({ session, onClose }) {
  const [email, setEmail] = useState(session.user.email || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);

  async function updateEmail(event) {
    event.preventDefault();
    if (email.trim().toLowerCase() === session.user.email?.toLowerCase()) return;
    setEmailBusy(true);
    setEmailMessage("");
    const { error } = await getSupabase().auth.updateUser({ email: email.trim() });
    setEmailMessage(error
      ? `Email өзгөргөн жок: ${error.message}`
      : "Email өзгөртүү үчүн баталгаажуулах холбоосыг почтаңызга жөнөттүк. Жаңы даректи ырастагандан кийин админ укугуңуз сакталат.");
    setEmailBusy(false);
  }

  async function updatePassword(event) {
    event.preventDefault();
    if (newPassword.length < 12) {
      setPasswordMessage("Сырсөз кеминде 12 белгиден турушу керек.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMessage("Сырсөздөр дал келген жок.");
      return;
    }
    setPasswordBusy(true);
    setPasswordMessage("");
    const { error } = await getSupabase().auth.updateUser({ password: newPassword });
    setPasswordMessage(error ? `Сырсөз өзгөргөн жок: ${error.message}` : "Сырсөз жаңыртылды.");
    if (!error) { setNewPassword(""); setConfirmPassword(""); }
    setPasswordBusy(false);
  }

  return <div className="admin-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="admin-modal account-settings" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
      <div className="admin-modal-heading"><h2 id="account-settings-title">Админ аккаунту</h2><button className="icon-button" onClick={onClose} aria-label="Жабуу">×</button></div>
      <p>Кирген аккаунт: <strong>{session.user.email}</strong></p>
      <form className="admin-form" onSubmit={updateEmail}>
        <label>Жаңы email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        {emailMessage && <p className={`admin-message ${emailMessage.startsWith("Email өзгөргөн жок:") ? "error" : "success"}`} role="status">{emailMessage}</p>}
        <button className="button button-primary" disabled={emailBusy || email.trim().toLowerCase() === session.user.email?.toLowerCase()}>{emailBusy ? "Күтүңүз…" : "Email өзгөртүү"}</button>
      </form>
      <form className="admin-form account-password-form" onSubmit={updatePassword}>
        <label>Жаңы сырсөз<input type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required /></label>
        <label>Жаңы сырсөздү кайталаңыз<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required /></label>
        {passwordMessage && <p className={`admin-message ${passwordMessage === "Сырсөз жаңыртылды." ? "success" : "error"}`} role={passwordMessage === "Сырсөз жаңыртылды." ? "status" : "alert"}>{passwordMessage}</p>}
        <button className="button button-primary" disabled={passwordBusy}>{passwordBusy ? "Сакталууда…" : "Сырсөздү өзгөртүү"}</button>
      </form>
    </section>
  </div>;
}

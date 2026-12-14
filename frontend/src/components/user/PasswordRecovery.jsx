import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../utils/api";
import Message from "../Message";
export default function PasswordRecovery({ reset = false }) {
  const { token } = useParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError(""); setMessage("");
    if (reset && password !== confirm) { setError("Passwords do not match"); return; }
    setBusy(true);
    try {
      if (reset) {
        await api.patch("/v1/users/resetPassword/" + token, { password, passwordConfirm: confirm });
        setMessage("Password updated. You can now log in.");
      } else {
        const { data } = await api.post("/v1/users/forgetPassword", { email });
        setMessage(data.message);
      }
    } catch (error) { setError(error.response?.data?.message || "Unable to complete this request"); }
    finally { setBusy(false); }
  };
  return <section className="checkout-page my-5"><h1>{reset ? "Reset password" : "Forgot password"}</h1>
    {message && <Message variant="success">{message}</Message>}
    {error && <Message variant="danger">{error}</Message>}
    <form onSubmit={submit}>
      {reset ? <>
        <label htmlFor="new-password">New password</label><input id="new-password" className="form-control" type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
        <label htmlFor="confirm-password">Confirm password</label><input id="confirm-password" className="form-control" type="password" minLength={6} required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </> : <><label htmlFor="reset-email">Email</label><input id="reset-email" className="form-control" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></>}
      <button className="btn btn-primary my-3" disabled={busy}>{busy ? "Sending..." : reset ? "Reset password" : "Send reset link"}</button>
    </form><Link to="/users/login">Back to login</Link>
  </section>;
}

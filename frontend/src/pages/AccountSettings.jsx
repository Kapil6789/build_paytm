import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { API_URL } from "../api";

export const AccountSettings = () => {
  const [phoneNumber, setPhoneNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token) {
      navigate("/signin", { replace: true });
      return;
    }

    const controller = new AbortController();
    axios.get(`${API_URL}/user/me`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    }).then(({ data }) => setPhoneNumber(data.user.phoneNumber ?? ""))
      .catch((err) => {
        if (err.name === "CanceledError") return;
        if (err.response?.status === 401) {
          localStorage.removeItem("token");
          navigate("/signin", { replace: true });
        } else setLoadError("We couldn’t load your account settings.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [navigate, token]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const { data } = await axios.put(`${API_URL}/user/phone-number`, {
        phoneNumber: phoneNumber.trim(),
      }, { headers: { Authorization: `Bearer ${token}` } });
      setPhoneNumber(data.user.phoneNumber ?? "");
      setMessage(data.user.phoneNumber ? "Phone number saved." : "Phone number removed.");
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        navigate("/signin", { replace: true });
      } else setError(err.response?.data?.message || "We couldn’t update your phone number.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="wallet-app transfer-page">
      <header className="app-nav">
        <Link to="/dashboard" className="app-brand"><span className="app-brand-mark">p</span> pay<span>tm</span></Link>
        <Link to="/dashboard" className="transfer-back">← <span>Back to wallet</span></Link>
      </header>
      <main className="transfer-main">
        <div className="transfer-breadcrumb"><Link to="/dashboard">Wallet</Link><span>/</span><span>Account settings</span></div>
        <section className="transfer-card">
          <div className="transfer-card-top"><span className="transfer-icon" aria-hidden="true">◎</span><span className="transfer-step">ACCOUNT SETTINGS</span></div>
          <div className="transfer-heading"><h1>Phone number</h1><p>Add a number so people can find you when sending money.</p></div>
          <form onSubmit={handleSubmit}>
            <label className="transfer-amount-label" htmlFor="account-phone-number">Phone number</label>
            <input
              id="account-phone-number"
              className="transfer-settings-input"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+919876543210"
              value={phoneNumber}
              onChange={(event) => {
                setPhoneNumber(event.target.value);
                setMessage("");
                setError("");
              }}
              disabled={loading || saving}
            />
            <p className="phone-demo-warning">Demo only: phone numbers are not verified. Include the country code (for example, +91). Clear the field to remove your number.</p>
            {loadError && <p className="transfer-error" role="alert">{loadError}</p>}
            {error && <p className="transfer-error" role="alert">{error}</p>}
            {message && <p className="settings-success" role="status">{message}</p>}
            <button className="transfer-submit" type="submit" disabled={loading || saving || Boolean(loadError)}>
              {loading ? "Loading…" : saving ? "Saving…" : "Save phone number"}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};

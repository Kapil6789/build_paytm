import { useEffect, useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { API_URL } from "../api";
import { AuthField, AuthLayout, Brand } from "../components/AuthLayout";

export const ChangePassword = () => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  useEffect(() => {
    if (!token) navigate("/signin", { replace: true });
  }, [navigate, token]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      await axios.put(`${API_URL}/user/change-password`, {
        currentPassword,
        newPassword,
      }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setSuccess(true);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem("token");
        navigate("/signin", { replace: true });
      } else {
        setError(err.response?.data?.message || "We couldn’t change your password. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      mode="change-password"
      title="Keep your wallet secure"
      description="Change your password to help protect your account."
    >
      <div className="auth-mobile-brand"><Brand /></div>
      <div className="auth-heading">
        <span className="auth-kicker">ACCOUNT SECURITY</span>
        <h1>Change password</h1>
        <p>Enter your current password and choose a new one.</p>
      </div>
      {success ? (
        <div className="password-success" role="status">
          <strong>Password changed</strong>
          <p>Your new password is ready to use the next time you sign in.</p>
          <Link className="auth-submit password-success-link" to="/dashboard">Back to wallet <span aria-hidden="true">→</span></Link>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit}>
          <AuthField
            id="current-password"
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
          <AuthField
            id="new-password"
            label="New password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
          <AuthField
            id="confirm-password"
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
          <p className="auth-hint">Use at least 8 characters. Your current password is required to confirm the change.</p>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? "Updating password…" : "Update password"}<span aria-hidden="true">→</span>
          </button>
        </form>
      )}
      {!success && <p className="auth-switch">Changed your mind? <Link to="/dashboard">Back to wallet</Link></p>}
      <p className="auth-secure"><span aria-hidden="true">✦</span> Your password is stored securely.</p>
    </AuthLayout>
  );
};
